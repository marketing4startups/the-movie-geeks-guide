import crypto from 'node:crypto';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { createStore, RateLimitError } from './store.mjs';
import {
  normalizePicks,
  normalizeToken,
  publicReceipt,
  ValidationError,
} from './validation.mjs';

const MAX_BODY_BYTES = 4096;
const DEFAULT_PORT = 4174;
const DEFAULT_ORIGINS = ['http://localhost:4173', 'http://127.0.0.1:4173'];
const DEFAULT_RATE_LIMIT_MAX = 5;
const DEFAULT_RATE_WINDOW_HOURS = 24;

class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.headers = headers;
  }
}

const integerFromEnv = (name, fallback, minimum = 1) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= minimum ? value : fallback;
};

const parseOrigins = (value) =>
  String(value || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const clientIP = (request) => {
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return request.socket.remoteAddress || 'unknown';
};

const hashIP = (ip, salt) =>
  crypto.createHmac('sha256', salt).update(ip).digest('hex');

const readJSON = async (request) => {
  let size = 0;
  const chunks = [];

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpError(413, 'That ballot is too large.');
    }
    chunks.push(chunk);
  }

  if (!chunks.length) throw new HttpError(400, 'A JSON ballot is required.');

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'That ballot is not valid JSON.');
  }
};

const contentTypeIsJSON = (request) => {
  const header = request.headers['content-type'];
  return typeof header === 'string' && header.toLowerCase().includes('application/json');
};

export function createVoteServer({
  store,
  allowedOrigins = DEFAULT_ORIGINS,
  ipHashSalt = 'local-development-only',
  rateLimitMax = DEFAULT_RATE_LIMIT_MAX,
  rateWindowHours = DEFAULT_RATE_WINDOW_HOURS,
  logger = console,
} = {}) {
  if (!store) throw new Error('createVoteServer requires a vote store.');

  const origins = new Set(allowedOrigins.map((origin) => origin.replace(/\/+$/, '')));

  return http.createServer(async (request, response) => {
    const origin = request.headers.origin;
    const originAllowed = !origin || origins.has(origin);

    const baseHeaders = {
      'cache-control': 'no-store',
      'content-type': 'application/json; charset=utf-8',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      ...(origin ? { vary: 'Origin' } : {}),
      ...(originAllowed && origin
        ? {
            'access-control-allow-origin': origin,
            'access-control-allow-methods': 'GET, POST, OPTIONS',
            'access-control-allow-headers': 'content-type',
            'access-control-max-age': '86400',
          }
        : {}),
    };

    const send = (status, body, headers = {}) => {
      if (response.headersSent) return;
      response.writeHead(status, { ...baseHeaders, ...headers });
      response.end(JSON.stringify(body));
    };

    try {
      if (origin && !originAllowed) {
        throw new HttpError(403, 'This origin is not allowed to use the vote API.');
      }

      if (request.method === 'OPTIONS') {
        response.writeHead(204, baseHeaders);
        response.end();
        return;
      }

      const url = new URL(request.url || '/', 'http://vote-api.local');

      if (url.pathname === '/' && request.method === 'GET') {
        send(200, {
          ok: true,
          name: 'The Movie Geeks Guide vote API',
          routes: ['/api/health', '/api/results', '/api/vote'],
        });
        return;
      }

      if (url.pathname === '/api/health' && request.method === 'GET') {
        try {
          await store.health();
          send(200, { ok: true, storage: store.mode, time: new Date().toISOString() });
        } catch (error) {
          logger.error('[vote-api] Health check failed', error);
          send(503, { ok: false, error: 'The vote database is unavailable.' });
        }
        return;
      }

      if (url.pathname === '/api/results' && request.method === 'GET') {
        const requested = Number(url.searchParams.get('limit') || 20);
        const limit = Number.isFinite(requested)
          ? Math.min(Math.max(Math.trunc(requested), 1), 20)
          : 20;
        const results = await store.getResults(limit);
        send(200, { ok: true, ...results });
        return;
      }

      if (url.pathname === '/api/vote' && request.method === 'POST') {
        if (!contentTypeIsJSON(request)) {
          throw new HttpError(415, 'Send the ballot as application/json.');
        }

        const payload = await readJSON(request);
        if (payload && typeof payload === 'object' && payload.website) {
          throw new HttpError(400, 'That ballot could not be accepted.');
        }

        const token = normalizeToken(payload?.token);
        const picks = normalizePicks(payload?.picks);
        const ipHash = hashIP(clientIP(request), ipHashSalt);

        const receipt = await store.addVote({ token, ipHash, picks });
        send(
          receipt.duplicate ? 200 : 201,
          {
            ok: true,
            duplicate: receipt.duplicate,
            receipt: publicReceipt(receipt),
          },
          receipt.duplicate ? {} : { location: '/api/results' },
        );
        return;
      }

      throw new HttpError(404, 'That API route does not exist.');
    } catch (error) {
      if (error instanceof ValidationError) {
        send(400, { ok: false, error: error.message });
        return;
      }

      if (error instanceof RateLimitError) {
        send(
          429,
          { ok: false, error: error.message },
          { 'retry-after': String(error.retryAfterSeconds || 3600) },
        );
        return;
      }

      if (error instanceof HttpError) {
        send(error.status, { ok: false, error: error.message }, error.headers);
        return;
      }

      logger.error('[vote-api] Unhandled request error', error);
      send(500, { ok: false, error: 'The ballot could not be recorded. Try again.' });
    }
  });
}

export async function main() {
  const port = Number(process.env.PORT) || DEFAULT_PORT;
  const allowedOrigins = parseOrigins(process.env.SITE_ORIGIN).length
    ? parseOrigins(process.env.SITE_ORIGIN)
    : DEFAULT_ORIGINS;
  const ipHashSalt = process.env.IP_HASH_SALT || 'local-development-only';
  const rateLimitMax = integerFromEnv('RATE_LIMIT_MAX', DEFAULT_RATE_LIMIT_MAX);
  const rateWindowHours = integerFromEnv(
    'RATE_LIMIT_WINDOW_HOURS',
    DEFAULT_RATE_WINDOW_HOURS,
  );

  if (!process.env.IP_HASH_SALT) {
    console.warn('[vote-api] IP_HASH_SALT is not set; using the development salt.');
  }

  const store = await createStore({ rateLimitMax, rateWindowHours });
  await store.init();

  const server = createVoteServer({
    store,
    allowedOrigins,
    ipHashSalt,
    rateLimitMax,
    rateWindowHours,
  });

  server.listen(port, () => {
    console.log(`[vote-api] Listening on http://localhost:${port} (${store.mode} storage)`);
    console.log(`[vote-api] Allowed origins: ${allowedOrigins.join(', ')}`);
  });

  const shutdown = (signal) => {
    console.log(`[vote-api] ${signal} received; shutting down.`);
    server.close(() => {
      store
        .close()
        .catch((error) => console.error('[vote-api] Store close failed', error))
        .finally(() => process.exit(0));
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

const isEntryPoint =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isEntryPoint) {
  main().catch((error) => {
    console.error('[vote-api] Failed to start', error);
    process.exit(1);
  });
}

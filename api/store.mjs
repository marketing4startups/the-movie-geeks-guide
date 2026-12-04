import { POINTS_BY_POSITION } from './validation.mjs';

const DEFAULT_RATE_LIMIT_MAX = 5;
const DEFAULT_RATE_WINDOW_HOURS = 24;

export class RateLimitError extends Error {
  constructor(message, retryAfterSeconds) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const receipt = (vote, duplicate) => ({
  duplicate,
  id: String(vote.id),
  createdAt: new Date(vote.created_at ?? vote.createdAt),
  picks: Array.isArray(vote.picks) ? vote.picks : undefined,
});

const duplicateReceipt = (vote) => receipt(vote, true);

const newReceipt = (vote) => receipt(vote, false);

const sortResults = (a, b) =>
  b.points - a.points ||
  b.firstPlace - a.firstPlace ||
  b.appearances - a.appearances ||
  a.filmRank - b.filmRank;

const findVote = async (queryable, token) => {
  const existing = await queryable.query(
    'SELECT id, created_at FROM votes WHERE voter_token = $1',
    [token],
  );
  if (!existing.rowCount) return null;

  const vote = existing.rows[0];
  const picks = await queryable.query(
    'SELECT film_rank FROM vote_picks WHERE vote_id = $1 ORDER BY position',
    [vote.id],
  );
  return { ...vote, picks: picks.rows.map((row) => row.film_rank) };
};

export function createMemoryStore({
  rateLimitMax = DEFAULT_RATE_LIMIT_MAX,
  rateWindowHours = DEFAULT_RATE_WINDOW_HOURS,
} = {}) {
  const votes = new Map();
  const rateWindowMs = rateWindowHours * 60 * 60 * 1000;
  let nextID = 1;

  return {
    mode: 'memory',

    async init() {},

    async health() {
      return true;
    },

    async addVote({ token, ipHash, picks }) {
      if (votes.has(token)) return duplicateReceipt(votes.get(token));

      const since = Date.now() - rateWindowMs;
      let recentVotes = 0;
      for (const vote of votes.values()) {
        if (vote.ipHash === ipHash && vote.createdAt.getTime() > since) recentVotes += 1;
      }

      if (recentVotes >= rateLimitMax) {
        throw new RateLimitError(
          'Too many ballots from this connection. Try again later.',
          Math.round(rateWindowMs / 1000),
        );
      }

      const vote = {
        id: nextID,
        token,
        ipHash,
        picks: [...picks],
        createdAt: new Date(),
      };
      nextID += 1;
      votes.set(token, vote);
      return newReceipt(vote);
    },

    async getResults(limit = 20) {
      const films = new Map();

      for (const vote of votes.values()) {
        vote.picks.forEach((filmRank, index) => {
          const entry = films.get(filmRank) || {
            filmRank,
            points: 0,
            firstPlace: 0,
            appearances: 0,
          };
          entry.points += POINTS_BY_POSITION[index];
          entry.appearances += 1;
          if (index === 0) entry.firstPlace += 1;
          films.set(filmRank, entry);
        });
      }

      return {
        totalBallots: votes.size,
        results: [...films.values()].sort(sortResults).slice(0, limit),
        updatedAt: new Date().toISOString(),
      };
    },

    async close() {},
  };
}

export async function createPostgresStore({
  connectionString,
  rateLimitMax = DEFAULT_RATE_LIMIT_MAX,
  rateWindowHours = DEFAULT_RATE_WINDOW_HOURS,
  logger = console,
}) {
  const pg = await import('pg');
  const Pool = pg.Pool || pg.default?.Pool;
  if (!Pool) throw new Error('The pg package is installed but does not export a Pool.');

  const sslDisabled =
    process.env.DATABASE_SSL === 'disable' || connectionString.includes('sslmode=disable');
  const pool = new Pool({
    connectionString,
    max: 5,
    ssl: sslDisabled ? false : { rejectUnauthorized: false },
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on('error', (error) => {
    logger.error('[vote-api] Unexpected Postgres pool error', error);
  });

  return {
    mode: 'postgres',

    async init() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS votes (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          voter_token uuid NOT NULL UNIQUE,
          ip_hash text NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS vote_picks (
          vote_id bigint NOT NULL REFERENCES votes(id) ON DELETE CASCADE,
          position smallint NOT NULL CHECK (position BETWEEN 1 AND 5),
          film_rank smallint NOT NULL CHECK (film_rank BETWEEN 1 AND 100),
          points smallint NOT NULL CHECK (points BETWEEN 1 AND 5),
          PRIMARY KEY (vote_id, position),
          UNIQUE (vote_id, film_rank)
        );

        CREATE INDEX IF NOT EXISTS votes_ip_hash_created_at_idx
          ON votes (ip_hash, created_at DESC);

        CREATE INDEX IF NOT EXISTS vote_picks_film_rank_idx
          ON vote_picks (film_rank);
      `);
    },

    async health() {
      await pool.query('SELECT 1');
      return true;
    },

    async addVote({ token, ipHash, picks }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const existing = await findVote(client, token);
        if (existing) {
          await client.query('COMMIT');
          return duplicateReceipt(existing);
        }

        const recent = await client.query(
          `SELECT COUNT(*)::int AS count
             FROM votes
            WHERE ip_hash = $1
              AND created_at > now() - make_interval(hours => $2::int)`,
          [ipHash, rateWindowHours],
        );

        if (recent.rows[0].count >= rateLimitMax) {
          throw new RateLimitError(
            'Too many ballots from this connection. Try again later.',
            Math.round(rateWindowHours * 60 * 60),
          );
        }

        const inserted = await client.query(
          `INSERT INTO votes (voter_token, ip_hash)
           VALUES ($1, $2)
           RETURNING id, created_at`,
          [token, ipHash],
        );
        const vote = inserted.rows[0];

        await client.query(
          `INSERT INTO vote_picks (vote_id, position, film_rank, points)
           SELECT $1::bigint, position, film_rank, points
             FROM unnest($2::smallint[], $3::smallint[], $4::smallint[])
                  AS pick(position, film_rank, points)`,
          [
            vote.id,
            picks.map((_, index) => index + 1),
            picks,
            picks.map((_, index) => POINTS_BY_POSITION[index]),
          ],
        );

        await client.query('COMMIT');
        return newReceipt(vote);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        if (error?.code === '23505') {
          const existing = await findVote(pool, token);
          if (existing) return duplicateReceipt(existing);
        }
        throw error;
      } finally {
        client.release();
      }
    },

    async getResults(limit = 20) {
      const [total, rows] = await Promise.all([
        pool.query('SELECT COUNT(*)::int AS count FROM votes'),
        pool.query(
          `SELECT film_rank,
                  SUM(points)::int AS points,
                  COUNT(*) FILTER (WHERE position = 1)::int AS "firstPlace",
                  COUNT(*)::int AS appearances
             FROM vote_picks
            GROUP BY film_rank
            ORDER BY points DESC, "firstPlace" DESC, appearances DESC, film_rank ASC
            LIMIT $1`,
          [limit],
        ),
      ]);

      return {
        totalBallots: total.rows[0].count,
        results: rows.rows.map((row) => ({
          filmRank: row.film_rank,
          points: row.points,
          firstPlace: row.firstPlace,
          appearances: row.appearances,
        })),
        updatedAt: new Date().toISOString(),
      };
    },

    async close() {
      await pool.end();
    },
  };
}

export async function createStore({
  connectionString = process.env.DATABASE_URL,
  rateLimitMax = DEFAULT_RATE_LIMIT_MAX,
  rateWindowHours = DEFAULT_RATE_WINDOW_HOURS,
  logger = console,
} = {}) {
  if (!connectionString) {
    logger.warn('[vote-api] DATABASE_URL is not set; using an in-memory store for local development.');
    return createMemoryStore({ rateLimitMax, rateWindowHours });
  }

  return createPostgresStore({
    connectionString,
    rateLimitMax,
    rateWindowHours,
    logger,
  });
}

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createVoteServer } from './server.mjs';
import { createMemoryStore, RateLimitError } from './store.mjs';
import { normalizePicks, normalizeToken, ValidationError } from './validation.mjs';

const listen = (server) =>
  new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });

const close = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

test('ballot validation accepts five unique ranks and rejects bad input', () => {
  assert.deepEqual(normalizePicks([1, 2, 3, 4, 5]), [1, 2, 3, 4, 5]);
  assert.throws(() => normalizePicks([1, 2, 3, 4]), ValidationError);
  assert.throws(() => normalizePicks([1, 2, 3, 4, 4]), ValidationError);
  assert.throws(() => normalizePicks([1, 2, 3, 4, 101]), ValidationError);
  assert.throws(() => normalizePicks([1, 2, 3, 4, '5']), ValidationError);
  assert.throws(() => normalizeToken('not-a-token'), ValidationError);
  const token = randomUUID();
  assert.equal(normalizeToken(token), token.toLowerCase());
});

test('memory store scores a top-five ballot 5-4-3-2-1 and is idempotent', async () => {
  const store = createMemoryStore({ rateLimitMax: 10 });
  await store.init();

  const token = randomUUID();
  const first = await store.addVote({
    token,
    ipHash: 'ip-a',
    picks: [1, 2, 3, 4, 5],
  });
  assert.equal(first.duplicate, false);

  const duplicate = await store.addVote({
    token,
    ipHash: 'ip-a',
    picks: [5, 4, 3, 2, 1],
  });
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.id, first.id);

  await store.addVote({
    token: randomUUID(),
    ipHash: 'ip-b',
    picks: [2, 1, 3, 4, 5],
  });

  const results = await store.getResults(20);
  assert.equal(results.totalBallots, 2);
  assert.equal(results.results.length, 5);
  assert.deepEqual(results.results[0], {
    filmRank: 1,
    points: 9,
    firstPlace: 1,
    appearances: 2,
  });
  assert.deepEqual(results.results[1], {
    filmRank: 2,
    points: 9,
    firstPlace: 1,
    appearances: 2,
  });
  assert.equal(results.results[2].points, 6);
});

test('memory store rate-limits repeated ballots from one connection', async () => {
  const store = createMemoryStore({ rateLimitMax: 2 });
  await store.init();

  await store.addVote({ token: randomUUID(), ipHash: 'same-ip', picks: [1, 2, 3, 4, 5] });
  await store.addVote({ token: randomUUID(), ipHash: 'same-ip', picks: [5, 4, 3, 2, 1] });

  await assert.rejects(
    store.addVote({ token: randomUUID(), ipHash: 'same-ip', picks: [1, 3, 5, 7, 9] }),
    RateLimitError,
  );
});

test('API records a ballot, returns a receipt, blocks duplicates and serves results', async (t) => {
  const store = createMemoryStore({ rateLimitMax: 10 });
  await store.init();
  const server = createVoteServer({
    store,
    allowedOrigins: ['http://localhost:4173'],
    ipHashSalt: 'test-salt',
  });
  const port = await listen(server);
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await close(server);
    await store.close();
  });

  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual((await health.json()).storage, 'memory');

  const token = randomUUID();
  const ballot = await fetch(`${base}/api/vote`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:4173',
    },
    body: JSON.stringify({ token, picks: [1, 2, 3, 4, 5] }),
  });
  assert.equal(ballot.status, 201);
  assert.equal(ballot.headers.get('access-control-allow-origin'), 'http://localhost:4173');
  const ballotBody = await ballot.json();
  assert.equal(ballotBody.ok, true);
  assert.equal(ballotBody.duplicate, false);
  assert.match(ballotBody.receipt.code, /^MGG-/);

  const duplicate = await fetch(`${base}/api/vote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, picks: [5, 4, 3, 2, 1] }),
  });
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).duplicate, true);

  const results = await fetch(`${base}/api/results?limit=20`);
  assert.equal(results.status, 200);
  const resultBody = await results.json();
  assert.equal(resultBody.totalBallots, 1);
  assert.deepEqual(resultBody.results[0], {
    filmRank: 1,
    points: 5,
    firstPlace: 1,
    appearances: 1,
  });

  const invalid = await fetch(`${base}/api/vote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: randomUUID(), picks: [1, 2, 3, 4] }),
  });
  assert.equal(invalid.status, 400);

  const blocked = await fetch(`${base}/api/results`, {
    headers: { origin: 'https://example.com' },
  });
  assert.equal(blocked.status, 403);
});

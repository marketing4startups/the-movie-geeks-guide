import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MAX_BALLOT_SIZE, normalizeBallot, sortFilmsByBallot } from '../data/ballot.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const films = JSON.parse(await fs.readFile(path.join(root, 'data', 'films.json'), 'utf8'));
const validRanks = new Set(films.map((film) => film.rank));

assert.equal(MAX_BALLOT_SIZE, 10);
assert.deepEqual(normalizeBallot([10, 1, 10, 101, 2, '3', null, 4], validRanks), [10, 1, 2, 4]);
assert.deepEqual(normalizeBallot(Array.from({ length: 14 }, (_, index) => index + 1), validRanks), [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
]);
assert.deepEqual(normalizeBallot('not a ballot', validRanks), []);

const sample = [{ rank: 5 }, { rank: 2 }, { rank: 4 }, { rank: 1 }];
assert.deepEqual(
  sortFilmsByBallot(sample, [4, 2]).map((film) => film.rank),
  [4, 2, 1, 5],
);
assert.deepEqual(
  sortFilmsByBallot(sample, [4, 2], 'desc').map((film) => film.rank),
  [4, 2, 5, 1],
);
assert.deepEqual(sample.map((film) => film.rank), [5, 2, 4, 1], 'sorting must not mutate the source list');

const html = await fs.readFile(path.join(root, 'index.html'), 'utf8');
const app = await fs.readFile(path.join(root, 'app.js'), 'utf8');
assert.match(html, /id="ballotList"/);
assert.match(html, /id="ballotSave"/);
assert.match(html, /id="ballotAddForm"/);
assert.match(html, /list="ballotFilmOptions"/);
assert.match(html, /This is not a shared poll/);
assert.match(html, /type="module" src="app\.js"/);
assert.match(app, /moviegeeks\.ballot\.v1/);
assert.match(app, /sortFilmsByBallot\(filtered, savedBallot, state\.sort\)/);
assert.match(app, /function saveBallotOnDevice\(\)/);
assert.match(app, /function withdrawBallot\(\)/);
assert.match(app, /function addBallotFilm\(value\)/);
assert.match(app, /function removeBallotFilm\(rank\)/);

console.log('Voting checks passed: ballots are limited, unique, validated, reorderable, and clearly device-local.');

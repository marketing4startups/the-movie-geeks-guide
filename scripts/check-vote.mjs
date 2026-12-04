import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const votePage = path.join(root, 'vote/index.html');

const failures = [];
const fail = (message) => failures.push(message);
const check = (condition, message) => {
  if (!condition) fail(message);
};

const read = (file) => fs.readFile(path.join(root, file), 'utf8');
const stripUrl = (value) => value.split(/[?#]/)[0];
const isLocal = (value) => value && !value.startsWith('#') && !/^[a-z]+:/i.test(value);

const assertLocalFile = async (fromFile, url) => {
  if (!isLocal(url)) return;
  const target = path.resolve(path.dirname(fromFile), decodeURIComponent(stripUrl(url)));
  try {
    const stats = await fs.stat(target);
    check(stats.isFile(), `${path.relative(root, fromFile)}: not a file — ${url}`);
  } catch {
    fail(`${path.relative(root, fromFile)}: missing target — ${url}`);
  }
};

const films = JSON.parse(await read('data/films.json'));
check(films.length === 100, `Expected 100 films, found ${films.length}`);

const filmRanks = new Set(films.map((film) => film.rank));
check(filmRanks.size === 100, `Expected 100 unique film ranks, found ${filmRanks.size}`);
for (let rank = 1; rank <= 100; rank += 1) {
  check(filmRanks.has(rank), `Missing film for rank ${rank}`);
}

let html = '';
try {
  html = await fs.readFile(votePage, 'utf8');
} catch {
  fail('vote/index.html is missing');
}

if (html) {
  check(
    html.includes('<title>Vote: your top five films — The Movie Geeks Guide</title>'),
    'Vote page title is wrong',
  );
  check(html.includes('class="vote-hero"'), 'Vote page hero is missing');
  check(html.includes('id="ballot"'), 'Vote page ballot section is missing');
  check(html.includes('id="leaderboard"'), 'Vote page leaderboard section is missing');
  check(html.includes('id="voteSlots"'), 'Vote page ballot slots are missing');
  check(html.includes('id="voteFilmList"'), 'Vote page film picker is missing');
  check(html.includes('id="voteFilmSearch"'), 'Vote page film search is missing');
  check(html.includes('id="voteSubmit"'), 'Vote page submit button is missing');
  check(html.includes('id="voteReceipt"'), 'Vote page receipt panel is missing');
  check(html.includes('id="voteBoardList"'), 'Vote page leaderboard list is missing');
  check(
    /<a href="index.html" class="is-active" aria-current="page"><span>07<\/span> Vote<\/a>/.test(html),
    'Vote page nav does not mark Vote as the current item at position 07',
  );
  check(
    /<a href="\.\.\/index\.html#about">About<\/a>/.test(html),
    'Vote page footer does not keep the About link',
  );
  check(
    html.includes('<script src="config.js"></script>') &&
      html.includes('<script src="vote.js"></script>'),
    'Vote page does not load config.js and vote.js',
  );
  check(html.includes('href="vote.css"'), 'Vote page does not load vote.css');
  check(
    !/class="vote-board-row/.test(html),
    'Vote page contains pre-rendered leaderboard rows; the board must start empty',
  );
  check(
    html.includes('No ballots have been cast yet'),
    'Vote page is missing the empty leaderboard state',
  );

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!schemaMatch) {
    fail('Vote page: JSON-LD missing');
  } else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      check(schema['@type'] === 'WebPage', 'Vote page: JSON-LD type is not WebPage');
    } catch {
      fail('Vote page: JSON-LD is not valid JSON');
    }
  }

  const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  await Promise.all(urls.map((url) => assertLocalFile(votePage, url)));
}

const [css, js, config, apiServer, apiStore, apiValidation] = await Promise.all([
  read('vote/vote.css'),
  read('vote/vote.js'),
  read('vote/config.js'),
  read('api/server.mjs'),
  read('api/store.mjs'),
  read('api/validation.mjs'),
]);

check(css.length > 1000, 'vote/vote.css is missing or unexpectedly small');
for (const selector of [
  '.vote-hero',
  '.vote-ballot-card',
  '.vote-slot',
  '.vote-film-list',
  '.vote-receipt',
  '.vote-board',
  '.vote-rules',
]) {
  check(css.includes(selector), `vote/vote.css is missing ${selector}`);
}
check(
  css.includes('@media (max-width: 760px)'),
  'vote/vote.css is missing the mobile breakpoint',
);

check(js.includes("const MAX_PICKS = 5;"), 'vote/vote.js does not limit ballots to five picks');
check(js.includes('const POINTS = [5, 4, 3, 2, 1];'), 'vote/vote.js scoring is not 5-4-3-2-1');
check(js.includes("'/api/vote'"), 'vote/vote.js does not post to /api/vote');
check(js.includes("'/api/results?limit=20'"), 'vote/vote.js does not load the top 20 results');
check(js.includes('moviegeeks.vote.token.v1'), 'vote/vote.js has no stable voter token');
check(js.includes('moviegeeks.vote.receipt.v1'), 'vote/vote.js does not persist the receipt');
check(
  js.includes('showReceipt(storedReceipt)'),
  'vote/vote.js does not restore a stored receipt',
);
check(js.includes('validPicks'), 'vote/vote.js does not validate receipt picks');

check(
  config.includes('http://localhost:4174'),
  'vote/config.js does not point local development at the API on port 4174',
);
check(
  config.includes('https://mgg-vote-api.onrender.com'),
  'vote/config.js does not point production at the vote API',
);

for (const route of ['/api/health', '/api/results', '/api/vote']) {
  check(apiServer.includes(route), `api/server.mjs is missing the ${route} route`);
}
check(apiServer.includes('access-control-allow-origin'), 'api/server.mjs has no CORS headers');
check(apiServer.includes("createHmac('sha256'"), 'api/server.mjs does not HMAC-hash client IPs');
check(apiServer.includes('x-forwarded-for'), 'api/server.mjs does not read forwarded client IPs');
check(apiServer.includes('MAX_BODY_BYTES'), 'api/server.mjs has no request body limit');

check(apiStore.includes('CREATE TABLE IF NOT EXISTS votes'), 'api/store.mjs has no votes table');
check(
  apiStore.includes('CREATE TABLE IF NOT EXISTS vote_picks'),
  'api/store.mjs has no vote_picks table',
);
check(apiStore.includes('RateLimitError'), 'api/store.mjs has no rate limiting');
check(apiValidation.includes('POINTS_BY_POSITION'), 'api/validation.mjs has no scoring table');
check(
  apiValidation.includes('[5, 4, 3, 2, 1]'),
  'api/validation.mjs scoring is not 5-4-3-2-1',
);

const [mainHtml, reviewIndexHtml, tvHtml, gamesHtml, quizHtml] = await Promise.all([
  read('index.html'),
  read('reviews/index.html'),
  read('tv/index.html'),
  read('games/index.html'),
  read('tv/quiz/index.html'),
]);

check(
  /<a href="vote\/index\.html"><span>07<\/span> Vote<\/a>/.test(mainHtml),
  'Main page nav does not link to Vote at position 07',
);
check(mainHtml.includes('class="vote-callout"'), 'Main page vote callout is missing');
check(
  mainHtml.includes('href="vote/index.html"') &&
    mainHtml.includes('Cast your ballot'),
  'Main page vote callout does not link to the ballot',
);
check(
  /<a href="vote\/index\.html">Vote<\/a>/.test(mainHtml),
  'Main page footer does not link to Vote',
);
check(
  mainHtml.includes('08 / The small print'),
  'Main page About section is not numbered 08',
);

for (const [name, source] of [
  ['reviews index', reviewIndexHtml],
  ['TV page', tvHtml],
  ['games page', gamesHtml],
]) {
  check(
    source.includes('<a href="../vote/index.html"><span>07</span> Vote</a>'),
    `${name} nav does not link to Vote at position 07`,
  );
  check(
    source.includes('<a href="../vote/index.html">Vote</a>'),
    `${name} footer does not link to Vote`,
  );
}

check(
  quizHtml.includes('<a href="../../vote/index.html"><span>07</span> Vote</a>'),
  'TV quiz nav does not link to Vote at position 07',
);
check(
  quizHtml.includes('<a href="../../vote/index.html">Vote</a>'),
  'TV quiz footer does not link to Vote',
);

if (failures.length) {
  console.error(`Vote check failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    'Vote check passed: ballot, picker, receipt, leaderboard, API wiring, nav and local links valid.',
  );
}

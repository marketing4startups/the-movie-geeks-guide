import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const gamesPage = path.join(root, 'games/index.html');

const failures = [];

const fail = (message) => failures.push(message);
const check = (condition, message) => {
  if (!condition) fail(message);
};

const read = (file) => fs.readFile(path.join(root, file), 'utf8');
const stripUrl = (value) => value.split(/[?#]/)[0];
const isLocal = (value) => value && !value.startsWith('#') && !/^[a-z]+:/i.test(value);

const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character],
  );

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

const games = (await import('../data/games.js')).default;

check(games.length === 25, `Expected 25 games, found ${games.length}`);

const ranks = new Set(games.map((game) => game.rank));
check(ranks.size === 25, `Expected 25 unique game ranks, found ${ranks.size}`);
for (let rank = 1; rank <= 25; rank += 1) {
  check(ranks.has(rank), `Missing game for rank ${rank}`);
}

const titles = new Set();
for (const game of games) {
  for (const field of ['title', 'developer', 'platform', 'note']) {
    check(Boolean(game[field]), `Rank ${game.rank}: missing ${field}`);
  }
  check(!titles.has(game.title), `Duplicate game title — ${game.title}`);
  titles.add(game.title);
  check(Number.isInteger(game.year), `Rank ${game.rank}: year is not an integer`);
  check(Array.isArray(game.genres) && game.genres.length > 0, `Rank ${game.rank}: missing genres`);
  check(
    typeof game.note === 'string' && game.note.length >= 80,
    `Rank ${game.rank}: editorial note is too short`,
  );
  if (game.rank <= 10) {
    check(
      typeof game.verdict === 'string' && game.verdict.length >= 60,
      `Rank ${game.rank}: top-ten verdict is missing or too short`,
    );
  }
}

let html = '';
try {
  html = await fs.readFile(gamesPage, 'utf8');
} catch {
  fail('games/index.html is missing — run node scripts/build-games.mjs');
}

if (html) {
  check(
    html.includes('<title>The Movie Geeks 25: The Greatest Games of All Time</title>'),
    'Games page title is wrong',
  );
  check(
    html.includes('class="games-row') && html.includes('id="gamesList"'),
    'Games list markup is missing',
  );
  check(html.includes('id="gameSearch"'), 'Games search box is missing');
  check(html.includes('id="gameGenre"'), 'Games genre filter is missing');
  check(html.includes('id="gameDecades"'), 'Games decade filters are missing');
  check(html.includes('id="gameEmpty"'), 'Games empty state is missing');
  check(html.includes('data-decade="all"'), 'Games decade filter does not include an all option');
  check(html.includes('aria-current="page"'), 'Games page does not mark the current nav item');
  check(
    /<a href="index.html" class="is-active" aria-current="page"><span>05<\/span> Games 25<\/a>/.test(
      html,
    ),
    'Games page nav does not place Games 25 at position 05',
  );
  check(
    /<a href="\.\.\/index\.html#about"><span>07<\/span> About the list<\/a>/.test(html),
    'Games page nav does not end with About the list at position 07',
  );

  const boardRows = [...html.matchAll(/class="games-board-link"/g)].length;
  check(boardRows === 10, `Games page: expected 10 top-ten rows, found ${boardRows}`);
  check(
    [...html.matchAll(/class="games-board-verdict"/g)].length === 10,
    'Games page: expected a verdict in each top-ten row',
  );
  check(
    [...html.matchAll(/class="games-board-link" href="#game-\d{2}"/g)].length === 10,
    'Games page: top-ten rows do not link to their full entries',
  );

  const rowMatches = [...html.matchAll(/class="games-row(?: games-row--top)?"/g)].length;
  check(rowMatches === 25, `Games page: expected 25 list rows, found ${rowMatches}`);
  check(html.includes('class="games-facts"'), 'Games page: the canon-in-numbers section is missing');

  for (const game of games) {
    const rank = String(game.rank).padStart(2, '0');
    check(
      html.includes(`>${escapeHTML(game.title)}<a`),
      `Games page: missing list title for ${game.title}`,
    );
    check(html.includes(`id="game-${rank}"`), `Games page: missing row anchor for ${game.title}`);
    if (game.rank <= 10) {
      check(
        html.includes(`href="#game-${rank}"`),
        `Games page: missing deep link for ${game.title}`,
      );
    }
  }

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!schemaMatch) {
    fail('Games page: JSON-LD missing');
  } else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      check(schema['@type'] === 'ItemList', 'Games page: JSON-LD type is not ItemList');
      check(schema.numberOfItems === 25, 'Games page: JSON-LD numberOfItems is not 25');
      check(
        Array.isArray(schema.itemListElement) && schema.itemListElement.length === 25,
        'Games page: JSON-LD does not list 25 games',
      );
      check(
        schema.itemListElement?.[0]?.item?.name === 'The Legend of Zelda: Ocarina of Time',
        'Games page: JSON-LD first game is wrong',
      );
      check(
        schema.itemListElement?.[24]?.item?.name === 'Outer Wilds',
        'Games page: JSON-LD last game is wrong',
      );
    } catch {
      fail('Games page: JSON-LD is not valid JSON');
    }
  }

  const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  await Promise.all(urls.map((url) => assertLocalFile(gamesPage, url)));

  const [mainHtml, reviewIndexHtml, tvHtml] = await Promise.all([
    read('index.html'),
    read('reviews/index.html'),
    read('tv/index.html'),
  ]);
  check(
    /<a href="games\/index.html"><span>05<\/span> Games 25<\/a>/.test(mainHtml),
    'Main page nav does not link to Games 25 at position 05',
  );
  check(mainHtml.includes('class="games-callout"'), 'Main page games promo is missing');
  check(
    [...mainHtml.matchAll(/class="games-callout-item" href="games\/index\.html#game-\d{2}"/g)]
      .length === 3,
    'Main page games promo does not deep-link its three highlighted games',
  );
  check(
    /<a href="\.\.\/games\/index\.html"><span>05<\/span> Games 25<\/a>/.test(reviewIndexHtml),
    'Reviews index nav does not link to Games 25 at position 05',
  );
  check(
    /<a href="\.\.\/games\/index\.html"><span>05<\/span> Games 25<\/a>/.test(tvHtml),
    'TV page nav does not link to Games 25 at position 05',
  );
}

const css = await read('games/games.css');
const js = await read('games/games.js');
check(css.length > 1000, 'games/games.css is missing or unexpectedly small');
check(js.includes("addEventListener('input'"), 'games/games.js does not wire up live search');
check(js.includes('applyFilters'), 'games/games.js does not apply filters');
check(js.includes('replaceState'), 'games/games.js does not sync filters to the URL');
check(js.includes("addEventListener('hashchange'"), 'games/games.js does not handle deep-link hashes');
check(css.includes('.games-row:target'), 'games/games.css does not style deep-linked rows');
check(css.includes('.games-facts'), 'games/games.css is missing the canon-in-numbers styles');

if (failures.length) {
  console.error(`Games check failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    'Games check passed: 25 games, 10 top-ten rows, 25 list rows, filters, JSON-LD and local links valid.',
  );
}

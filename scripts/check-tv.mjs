import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const tvPage = path.join(root, 'tv/index.html');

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

const shows = (await import('../data/tv-shows.js')).default;

check(shows.length === 50, `Expected 50 TV shows, found ${shows.length}`);

const ranks = new Set(shows.map((show) => show.rank));
check(ranks.size === 50, `Expected 50 unique TV ranks, found ${ranks.size}`);
for (let rank = 1; rank <= 50; rank += 1) {
  check(ranks.has(rank), `Missing TV show for rank ${rank}`);
}

const titles = new Set();
for (const show of shows) {
  for (const field of ['title', 'years', 'network', 'creator', 'note']) {
    check(Boolean(show[field]), `Rank ${show.rank}: missing ${field}`);
  }
  check(!titles.has(show.title), `Duplicate TV title — ${show.title}`);
  titles.add(show.title);
  check(Array.isArray(show.genres) && show.genres.length > 0, `Rank ${show.rank}: missing genres`);
  check(
    typeof show.note === 'string' && show.note.length >= 80,
    `Rank ${show.rank}: editorial note is too short`,
  );
  if (show.rank <= 10) {
    check(
      typeof show.verdict === 'string' && show.verdict.length >= 60,
      `Rank ${show.rank}: top-ten verdict is missing or too short`,
    );
  }
}

let html = '';
try {
  html = await fs.readFile(tvPage, 'utf8');
} catch {
  fail('tv/index.html is missing — run node scripts/build-tv.mjs');
}

if (html) {
  check(html.includes('<title>The Movie Geeks 50: The Greatest TV Shows of All Time</title>'), 'TV page title is wrong');
  check(html.includes('class="tv-row') && html.includes('id="tvList"'), 'TV list markup is missing');
  check(html.includes('id="tvSearch"'), 'TV search box is missing');
  check(html.includes('id="tvGenre"'), 'TV genre filter is missing');
  check(html.includes('id="tvDecades"'), 'TV decade filters are missing');
  check(html.includes('id="tvEmpty"'), 'TV empty state is missing');
  check(html.includes('id="randomShow"'), 'TV random show control is missing');
  check(html.includes('data-decade="all"'), 'TV decade filter does not include an all option');
  check(html.includes('aria-current="page"'), 'TV page does not mark the current nav item');
  check(html.includes('class="tv-quiz"'), 'TV page is missing the mood quiz promo');
  check(
    [...html.matchAll(/href="quiz\/index\.html"/g)].length >= 2,
    'TV page does not link to the quiz from both the hero and the promo',
  );
  check(
    html.includes('<span class="brand-mark" aria-hidden="true">MGG</span>'),
    'TV page does not use the MGG brand mark',
  );
  check(!/\bEmpire\b/.test(html), 'TV page still contains an Empire reference');

  check(
    /<a href="index.html" class="is-active" aria-current="page"><span>04<\/span> TV 50<\/a>/.test(html),
    'TV page nav does not place TV 50 at position 04',
  );
  check(
    /<a href="\.\.\/games\/index\.html"><span>05<\/span> Games 25<\/a>/.test(html),
    'TV page nav does not link to Games 25 at position 05',
  );
  check(
    /<a href="\.\.\/index\.html#about"><span>07<\/span> About the list<\/a>/.test(html),
    'TV page nav does not end with About the list at position 07',
  );

  const primeCards = [...html.matchAll(/class="tv-prime-card/g)].length;
  check(primeCards === 10, `TV page: expected 10 top-ten cards, found ${primeCards}`);
  check(
    [...html.matchAll(/class="tv-prime-verdict"/g)].length === 10,
    'TV page: expected a verdict in each top-ten card',
  );
  check(
    [...html.matchAll(/class="tv-prime-link" href="#show-\d{2}"/g)].length === 10,
    'TV page: top-ten cards do not link to their full entries',
  );

  const rowMatches = [...html.matchAll(/class="tv-row(?: tv-row--top)?"/g)].length;
  check(rowMatches === 50, `TV page: expected 50 list rows, found ${rowMatches}`);
  check(html.includes('class="tv-facts"'), 'TV page: the canon-in-numbers section is missing');

  for (const show of shows) {
    const rank = String(show.rank).padStart(2, '0');
    check(html.includes(`>${show.title}<a`), `TV page: missing list title for ${show.title}`);
    check(html.includes(`id="show-${rank}"`), `TV page: missing row anchor for ${show.title}`);
    if (show.rank <= 10) {
      check(
        html.includes(`data-rank="${rank}"`),
        `TV page: missing top-ten rank ${show.rank}`,
      );
      check(
        html.includes(`href="#show-${rank}"`),
        `TV page: missing deep link for ${show.title}`,
      );
    }
  }

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!schemaMatch) {
    fail('TV page: JSON-LD missing');
  } else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      check(schema['@type'] === 'ItemList', 'TV page: JSON-LD type is not ItemList');
      check(schema.numberOfItems === 50, 'TV page: JSON-LD numberOfItems is not 50');
      check(
        Array.isArray(schema.itemListElement) && schema.itemListElement.length === 50,
        'TV page: JSON-LD does not list 50 shows',
      );
      check(schema.itemListElement?.[0]?.item?.name === 'The Sopranos', 'TV page: JSON-LD first show is wrong');
      check(schema.itemListElement?.[49]?.item?.name === 'The Prisoner', 'TV page: JSON-LD last show is wrong');
    } catch {
      fail('TV page: JSON-LD is not valid JSON');
    }
  }

  const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  await Promise.all(urls.map((url) => assertLocalFile(tvPage, url)));

  const [mainHtml, reviewIndexHtml] = await Promise.all([read('index.html'), read('reviews/index.html')]);
  check(
    /<a href="tv\/index.html"><span>04<\/span> TV 50<\/a>/.test(mainHtml),
    'Main page nav does not link to TV 50 at position 04',
  );
  check(mainHtml.includes('class="tv-callout"'), 'Main page TV promo is missing');
  check(
    [...mainHtml.matchAll(/class="tv-callout-item" href="tv\/index\.html#show-\d{2}"/g)].length === 3,
    'Main page TV promo does not deep-link its three highlighted shows',
  );
  check(
    /<a href="\.\.\/tv\/index\.html"><span>04<\/span> TV 50<\/a>/.test(reviewIndexHtml),
    'Reviews index nav does not link to TV 50 at position 04',
  );
}

const css = await read('tv/tv.css');
const js = await read('tv/tv.js');
check(css.length > 1000, 'tv/tv.css is missing or unexpectedly small');
check(js.includes("addEventListener('input'"), 'tv/tv.js does not wire up live search');
check(js.includes('applyFilters'), 'tv/tv.js does not apply filters');
check(js.includes('replaceState'), 'tv/tv.js does not sync filters to the URL');
check(js.includes("addEventListener('hashchange'"), 'tv/tv.js does not handle deep-link hashes');
check(css.includes('.tv-row:target'), 'tv/tv.css does not style deep-linked rows');
check(css.includes('.tv-facts'), 'tv/tv.css is missing the canon-in-numbers styles');

if (failures.length) {
  console.error(`TV check failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    'TV check passed: 50 shows, 10 top-ten cards, 50 list rows, filters, JSON-LD and local links valid.',
  );
}

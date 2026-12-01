import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const reviewsDir = path.join(root, 'reviews');

const failures = [];

const fail = (message) => failures.push(message);
const check = (condition, message) => {
  if (!condition) fail(message);
};

const read = (file) => fs.readFile(path.join(root, file), 'utf8');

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

const stripUrl = (value) => value.split(/[?#]/)[0];
const isLocal = (value) => value && !value.startsWith('#') && !/^[a-z]+:/i.test(value);

const assertLocalFile = (fromFile, url) => {
  if (!isLocal(url)) return;
  const target = path.resolve(path.dirname(fromFile), decodeURIComponent(stripUrl(url)));
  return fs
    .stat(target)
    .then((stats) => {
      if (!stats.isFile()) fail(`${path.relative(root, fromFile)}: not a file — ${url}`);
    })
    .catch(() => fail(`${path.relative(root, fromFile)}: missing target — ${url}`));
};

const films = JSON.parse(await read('data/films.json'));
const reviews = (await import('../data/reviews.js')).default;

check(films.length === 100, `Expected 100 films, found ${films.length}`);
check(reviews.length === 100, `Expected 100 reviews, found ${reviews.length}`);

const ranks = new Set(films.map((film) => film.rank));
check(ranks.size === 100, `Expected 100 unique film ranks, found ${ranks.size}`);
for (let rank = 1; rank <= 100; rank += 1) {
  check(ranks.has(rank), `Missing film for rank ${rank}`);
}

const reviewRanks = new Set(reviews.map((review) => review.rank));
check(reviewRanks.size === 100, `Expected 100 unique review ranks, found ${reviewRanks.size}`);
for (let rank = 1; rank <= 100; rank += 1) {
  check(reviewRanks.has(rank), `Missing review for rank ${rank}`);
}

const filmByRank = new Map(films.map((film) => [film.rank, film]));
const reviewFile = (film) => path.join(root, film.review);

const actualReviewFiles = (await fs.readdir(reviewsDir)).filter((name) => name.endsWith('.html'));
check(actualReviewFiles.length === 101, `Expected 101 HTML files in reviews/, found ${actualReviewFiles.length}`);

for (const film of films) {
  check(Boolean(film.review), `Rank ${film.rank}: missing review path`);
  if (!film.review) continue;

  let html = '';
  try {
    html = await fs.readFile(reviewFile(film), 'utf8');
  } catch {
    fail(`Rank ${film.rank}: review page missing — ${film.review}`);
    continue;
  }

  const title = escapeHTML(film.title);
  check(html.includes(`<h1 class="review-title">${title}</h1>`), `Rank ${film.rank}: title heading missing`);
  check(
    html.includes(`Ranked by readers in November 2026.`),
    `Rank ${film.rank}: attribution missing`,
  );

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!schemaMatch) {
    fail(`Rank ${film.rank}: JSON-LD missing`);
  } else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      check(schema['@type'] === 'Review', `Rank ${film.rank}: JSON-LD type is not Review`);
      check(schema.itemReviewed?.name === film.title, `Rank ${film.rank}: JSON-LD movie mismatch`);
      check(!('reviewRating' in schema), `Rank ${film.rank}: JSON-LD should not claim a star rating`);
    } catch {
      fail(`Rank ${film.rank}: JSON-LD is not valid JSON`);
    }
  }

  const pager = html.match(/<nav class="review-pager"[\s\S]*?<\/nav>/)?.[0] || '';
  const pagerHrefs = [...pager.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  const expected = [];
  if (filmByRank.has(film.rank - 1)) expected.push(`${path.basename(filmByRank.get(film.rank - 1).review, '.html')}.html`);
  if (filmByRank.has(film.rank + 1)) expected.push(`${path.basename(filmByRank.get(film.rank + 1).review, '.html')}.html`);
  check(
    pagerHrefs.length === expected.length && pagerHrefs.every((href, index) => href === expected[index]),
    `Rank ${film.rank}: expected pager ${JSON.stringify(expected)}, found ${JSON.stringify(pagerHrefs)}`,
  );

  const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  await Promise.all(urls.map((url) => assertLocalFile(reviewFile(film), url)));
}

const indexPath = path.join(reviewsDir, 'index.html');
const indexHtml = await fs.readFile(indexPath, 'utf8');
const indexLinks = [...indexHtml.matchAll(/<a\s+class="review-tile"[\s\S]*?href="([^"]+)"/g)].map(
  (match) => match[1],
);
check(indexLinks.length === 100, `Reviews index: expected 100 cards, found ${indexLinks.length}`);
check(new Set(indexLinks).size === 100, 'Reviews index: duplicate review links');
for (const href of indexLinks) {
  await assertLocalFile(indexPath, href);
}

for (const film of films) {
  check(indexLinks.includes(`${path.basename(film.review)}`), `Reviews index: missing link for rank ${film.rank}`);
}

const tvPromoLinks = [
  ...indexHtml.matchAll(/class="reviews-tv-list"[\s\S]*?<\/ol>/g),
].flatMap((match) => [...match[0].matchAll(/href="([^"]+)"/g)].map((link) => link[1]));
check(indexHtml.includes('class="reviews-tv"'), 'Reviews index: missing the TV 50 cross-promo');
check(
  tvPromoLinks.length === 3 &&
    tvPromoLinks.every((href) => /^\.\.\/tv\/index\.html#show-\d{2}$/.test(href)),
  'Reviews index: TV cross-promo does not deep-link three ranked shows',
);

const indexUrls = [...indexHtml.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
await Promise.all(indexUrls.map((url) => assertLocalFile(indexPath, url)));

if (failures.length) {
  console.error(`Reviews check failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Reviews check passed: ${films.length} films, ${reviews.length} reviews, 100 index cards, valid local links and pager chain.`,
  );
}

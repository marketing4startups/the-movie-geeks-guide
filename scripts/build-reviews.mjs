import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const reviewsDir = path.join(root, 'reviews');

const films = JSON.parse(await fs.readFile(path.join(root, 'data', 'films.json'), 'utf8'));
const reviews = (await import('../data/reviews.js')).default;

if (films.length !== 100) throw new Error(`Expected 100 films, found ${films.length}`);
if (reviews.length !== 100) throw new Error(`Expected 100 reviews, found ${reviews.length}`);

const filmByRank = new Map(films.map((film) => [film.rank, film]));
const reviewByRank = new Map(reviews.map((review) => [review.rank, review]));

for (const film of films) {
  if (!reviewByRank.has(film.rank)) throw new Error(`Missing review for rank ${film.rank}`);
  if (!film.review) throw new Error(`Missing review path for rank ${film.rank}`);
}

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

const normalize = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const pad = (value, length = 3) => String(value).padStart(length, '0');
const reviewId = (film) => path.basename(film.review, '.html');

const header = () => `
    <header class="site-header" id="siteHeader">
      <div class="header-inner container-wide">
        <a class="brand" href="../index.html" aria-label="The Movie Geeks Guide, home">
          <span class="brand-mark" aria-hidden="true">MGG</span>
          <span class="brand-type">The Movie Geeks <strong>Guide</strong></span>
        </a>

        <nav class="main-nav" id="mainNav" aria-label="Primary navigation">
          <a href="../index.html#top-ten"><span>01</span> The top ten</a>
          <a href="../index.html#the-list"><span>02</span> The full list</a>
          <a href="index.html" class="is-active" aria-current="page"><span>03</span> Reviews</a>
          <a href="../tv/index.html"><span>04</span> TV 50</a>
          <a href="../games/index.html"><span>05</span> Games 25</a>
          <a href="../index.html#numbers"><span>06</span> By the numbers</a>
          <a href="../vote/index.html"><span>07</span> Vote</a>
        </nav>

        <div class="header-tools">
          <a class="watchlist-shortcut review-header-back" href="../index.html#the-list" aria-label="Back to the full list">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6" /></svg>
            <span class="watchlist-shortcut-label">The 100</span>
          </a>
          <button class="menu-toggle" id="menuToggle" type="button" aria-expanded="false" aria-controls="mainNav">
            <span class="menu-label">Menu</span>
            <span class="menu-icon" aria-hidden="true"><i></i><i></i></span>
          </button>
        </div>
      </div>
    </header>`;

const footer = () => `
    <footer class="site-footer review-footer">
      <div class="container-wide footer-top">
        <a class="brand" href="../index.html" aria-label="The Movie Geeks Guide, home">
          <span class="brand-mark" aria-hidden="true">MGG</span>
          <span class="brand-type">The Movie Geeks <strong>Guide</strong></span>
        </a>
        <nav class="footer-nav" aria-label="Footer navigation">
          <a href="../index.html#the-list">Full list</a>
          <a href="../index.html#cinema">In cinemas</a>
          <a href="index.html">All reviews</a>
          <a href="../tv/index.html">TV 50</a>
          <a href="../games/index.html">Games 25</a>
          <a href="../vote/index.html">Vote</a>
          <a href="../index.html#numbers">Numbers</a>
          <a href="../index.html#about">About</a>
        </nav>
        <button class="back-to-top" type="button" data-back-to-top>
          Back to top
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </div>
      <div class="container-wide footer-bottom">
        <p>© 2026 The Movie Geeks Guide. Independent editorial project.</p>
        <p>Film ranking source: a reader-voted poll, November 2026. Reviews, The Movie Geeks 50 and The Movie Geeks 25 are original to this site.</p>
      </div>
    </footer>`;

const head = ({ title, description, image, type = 'article', extra = '' }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHTML(title)}</title>
    <meta name="description" content="${escapeHTML(description)}" />
    <meta name="theme-color" content="#0b0b0c" />
    <meta name="color-scheme" content="dark light" />
    <meta property="og:type" content="${type}" />
    <meta property="og:title" content="${escapeHTML(title)}" />
    <meta property="og:description" content="${escapeHTML(description)}" />
    <meta property="og:image" content="${escapeHTML(image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml" />
    <link rel="preload" href="../assets/fonts/anton-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="../assets/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="../styles.css" />
    <link rel="stylesheet" href="review.css" />
    <script>
      document.documentElement.classList.add('js');
    </script>
    ${extra}
  </head>`;

const reviewPage = (film) => {
  const review = reviewByRank.get(film.rank);
  const previous = filmByRank.get(film.rank - 1);
  const next = filmByRank.get(film.rank + 1);
  const reviewUrl = reviewId(film);
  const genres = film.genres.join(' / ');
  const cast = film.cast.join(', ');
  const description = `${review.dek} Read the full review of ${film.title} (${film.year}), ranked No. ${film.rank} in The Movie Geeks 100.`;

  const pager = [
    previous
      ? `<a class="review-pager-link" href="${reviewId(previous)}.html">
            <span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6" /></svg> Previous review</span>
            <strong>${escapeHTML(previous.title)}</strong>
          </a>`
      : '',
    next
      ? `<a class="review-pager-link review-pager-next" href="${reviewId(next)}.html">
            <span>Next review <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg></span>
            <strong>${escapeHTML(next.title)}</strong>
          </a>`
      : '',
  ].join('');

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Review',
    itemReviewed: {
      '@type': 'Movie',
      name: film.title,
      datePublished: String(film.year),
      director: film.director.split(', ').map((name) => ({ '@type': 'Person', name })),
    },
    author: { '@type': 'Organization', name: 'The Movie Geeks Guide' },
    reviewBody: [...review.body, review.moment, review.verdict].join(' '),
  });

  return `${head({
    title: `${film.title} review — The Movie Geeks Guide`,
    description,
    image: `../${film.image}`,
    extra: `<script type="application/ld+json">${schema}</script>`,
  })}
  <body class="review-page">
    <a class="skip-link" href="#main-content">Skip to the review</a>
    <div class="grain" aria-hidden="true"></div>
${header()}

    <main id="main-content">
      <article class="review-article">
        <header class="review-hero">
          <div class="review-hero-media" aria-hidden="true">
            <img src="../${escapeHTML(film.image)}" alt="" fetchpriority="high" />
          </div>
          <div class="review-hero-shade" aria-hidden="true"></div>

          <div class="container review-hero-inner">
            <nav class="review-crumb" aria-label="Breadcrumb">
              <a href="index.html">All reviews</a>
              <span aria-hidden="true">/</span>
              <span>No. ${pad(film.rank)}</span>
            </nav>

            <p class="review-kicker"><span>The Movie Geeks 100</span> · Film review</p>
            <h1 class="review-title">${escapeHTML(film.title)}</h1>
            <p class="review-hero-meta">
              <span>${film.year}</span>
              <span>Directed by ${escapeHTML(film.director)}</span>
              <span>${escapeHTML(genres)}</span>
            </p>
            <p class="review-dek">${escapeHTML(review.dek)}</p>
          </div>
        </header>

        <div class="review-body-wrap">
          <div class="container review-layout">
            <div class="review-main">
              <div class="review-prose">
                ${review.body.map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`).join('\n                ')}
              </div>

              <div class="review-moment">
                <p class="review-label">The moment</p>
                <p>${escapeHTML(review.moment)}</p>
              </div>

              <div class="review-verdict">
                <p class="review-label">The verdict</p>
                <p>${escapeHTML(review.verdict)}</p>
              </div>

              <div class="review-actions">
                <a class="button button-primary" href="../index.html#the-list">
                  Back to the 100
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
                </a>
                <a class="button review-button-outline" href="index.html">All 100 reviews</a>
              </div>
            </div>

            <aside class="review-aside">
              <div class="review-file">
                <p class="review-label">The file</p>
                <dl>
                  <div><dt>Rank</dt><dd>No. ${pad(film.rank)} of 100</dd></div>
                  <div><dt>Year</dt><dd>${film.year}</dd></div>
                  <div><dt>Director</dt><dd>${escapeHTML(film.director)}</dd></div>
                  <div><dt>Starring</dt><dd>${escapeHTML(cast)}</dd></div>
                  <div><dt>Genres</dt><dd>${escapeHTML(genres)}</dd></div>
                </dl>
              </div>

              <nav class="review-pager" aria-label="Previous and next review">
                ${pager}
              </nav>

              <a class="review-index-link" href="index.html">
                <span>Browse every review</span>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>

              <p class="review-aside-note">
                Ranked by readers in November 2026. This review is original editorial for The Movie Geeks 100.
              </p>
            </aside>
          </div>
        </div>
      </article>
    </main>

${footer()}

    <script src="reviews.js"></script>
  </body>
</html>
`;
};

const decades = [...new Set(films.map((film) => film.decade))].sort(
  (a, b) => parseInt(b) - parseInt(a),
);

const indexPage = () => {
  const tiles = [...films]
    .sort((a, b) => a.rank - b.rank)
    .map((film) => {
      const review = reviewByRank.get(film.rank);
      const search = normalize(
        [film.title, film.year, film.director, ...film.cast, ...film.genres].join(' '),
      );
      return `
        <a
          class="review-tile"
          href="${reviewId(film)}.html"
          data-search="${escapeHTML(search)}"
          data-decade="${escapeHTML(film.decade)}"
        >
          <div class="review-tile-media">
            <img src="../${escapeHTML(film.image)}" alt="" loading="lazy" decoding="async" />
            <span class="review-tile-rank">${pad(film.rank)}</span>
            <span class="review-tile-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
            </span>
          </div>
          <div class="review-tile-body">
            <p class="review-tile-meta">${film.year} · ${escapeHTML(film.director)}</p>
            <h2>${escapeHTML(film.title)}</h2>
            <p class="review-tile-dek">${escapeHTML(review.dek)}</p>
            <span class="review-tile-link">Read the review</span>
          </div>
        </a>`;
    })
    .join('\n');

  const chips = [
    `<button class="review-chip" type="button" data-decade="all" aria-pressed="true">All</button>`,
    ...decades.map(
      (decade) =>
        `<button class="review-chip" type="button" data-decade="${escapeHTML(decade)}" aria-pressed="false">${escapeHTML(decade)}</button>`,
    ),
  ].join('\n          ');

  return `${head({
    title: 'All 100 film reviews — The Movie Geeks Guide',
    description:
      'Read every review in The Movie Geeks 100: 100 original essays on the greatest movies of all time, ranked by readers.',
    image: '../assets/stills/001-jaws.jpg',
    type: 'website',
  })}
  <body class="reviews-index-page">
    <a class="skip-link" href="#main-content">Skip to the reviews</a>
    <div class="grain" aria-hidden="true"></div>
${header()}

    <main id="main-content">
      <section class="reviews-hero">
        <div class="reviews-hero-media" aria-hidden="true">
          <img src="../assets/stills/001-jaws.jpg" alt="" fetchpriority="high" />
        </div>
        <div class="reviews-hero-shade" aria-hidden="true"></div>
        <div class="container reviews-hero-inner">
          <p class="review-kicker"><span>The Movie Geeks 100</span> · The reviews</p>
          <h1>Every film.<br /><em>Argued.</em></h1>
          <p class="reviews-hero-lede">
            One hundred films, one hundred original reviews. The canon is only the beginning;
            the argument is the point.
          </p>
          <div class="reviews-hero-foot">
            <span>100 reviews</span>
            <span>9 decades</span>
            <span>No. 001—100</span>
          </div>
        </div>
      </section>

      <section class="reviews-catalogue" id="reviews" aria-labelledby="reviews-title">
        <div class="container-wide">
          <div class="reviews-catalogue-head">
            <div>
              <p class="section-label">The full critical index</p>
              <h2 class="reviews-catalogue-title" id="reviews-title">Read the canon.</h2>
            </div>
            <p class="reviews-catalogue-intro">
              Search by title, director, star or genre. Every review is written for this project
              and follows a reader-voted ranking.
            </p>
          </div>

          <div class="reviews-controls" id="reviewControls">
            <label class="reviews-search" for="reviewSearch">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              <input
                type="search"
                id="reviewSearch"
                aria-label="Search the reviews"
                placeholder="Search the reviews, directors, cast…"
                autocomplete="off"
                spellcheck="false"
              />
              <kbd aria-hidden="true">/</kbd>
            </label>

            <div class="reviews-controls-side">
              <button class="review-random" type="button" id="randomReview">
                Surprise me
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h3l3 5 3-5h3M4 17h3l3-5 3 5h3M14 7h6v6" /></svg>
              </button>
              <p class="reviews-count" id="reviewsCount" aria-live="polite">Showing all 100 reviews</p>
            </div>
          </div>

          <div class="reviews-filter-row">
            <div class="reviews-decades" id="reviewDecades" role="group" aria-label="Filter reviews by decade">
              ${chips}
            </div>
            <button class="reviews-reset" type="button" id="reviewReset" hidden>Reset filters</button>
          </div>

          <div class="reviews-grid" id="reviewsGrid">
            ${tiles}
          </div>

          <div class="reviews-empty" id="reviewsEmpty" hidden>
            <p class="section-label">No reviews found</p>
            <h2>Try a different angle.</h2>
            <p>No films match those filters. Reset the search or browse the whole canon.</p>
            <button class="button review-button-outline" type="button" id="reviewsEmptyReset">Show all reviews</button>
          </div>
        </div>
      </section>

      <section class="reviews-tv" aria-labelledby="reviews-tv-title">
        <span class="reviews-tv-scanlines" aria-hidden="true"></span>
        <div class="container-wide reviews-tv-inner">
          <div class="reviews-tv-heading">
            <p class="section-label">04 / The TV canon</p>
            <h2 id="reviews-tv-title">After the credits,<br /><em>keep watching.</em></h2>
            <p class="reviews-tv-lede">
              The film canon is only half the argument. Fifty shows, ranked separately — from
              <strong>The Sopranos</strong> to <strong>The Prisoner</strong>.
            </p>
            <a class="button reviews-tv-button" href="../tv/index.html">
              Explore the TV 50
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
            </a>
          </div>
          <ol class="reviews-tv-list" aria-label="Top three TV shows">
            <li>
              <a href="../tv/index.html#show-01">
                <span class="reviews-tv-rank">01</span>
                <span class="reviews-tv-copy">
                  <strong>The Sopranos</strong>
                  <small>HBO · 1999–2007</small>
                </span>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </li>
            <li>
              <a href="../tv/index.html#show-02">
                <span class="reviews-tv-rank">02</span>
                <span class="reviews-tv-copy">
                  <strong>The Wire</strong>
                  <small>HBO · 2002–2008</small>
                </span>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </li>
            <li>
              <a href="../tv/index.html#show-03">
                <span class="reviews-tv-rank">03</span>
                <span class="reviews-tv-copy">
                  <strong>Breaking Bad</strong>
                  <small>AMC · 2008–2013</small>
                </span>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </li>
          </ol>
        </div>
      </section>
    </main>

${footer()}

    <script src="reviews.js"></script>
  </body>
</html>
`;
};

await fs.mkdir(reviewsDir, { recursive: true });

for (const film of films) {
  await fs.writeFile(path.join(reviewsDir, `${reviewId(film)}.html`), reviewPage(film));
}

await fs.writeFile(path.join(reviewsDir, 'index.html'), indexPage());

console.log(`Built ${films.length} review pages plus reviews/index.html.`);

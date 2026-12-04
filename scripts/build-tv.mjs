import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const tvDir = path.join(root, 'tv');

const shows = (await import('../data/tv-shows.js')).default;

if (shows.length !== 50) throw new Error(`Expected 50 TV shows, found ${shows.length}`);

const ranks = new Set(shows.map((show) => show.rank));
if (ranks.size !== 50) throw new Error(`Expected 50 unique ranks, found ${ranks.size}`);
for (let rank = 1; rank <= 50; rank += 1) {
  if (!ranks.has(rank)) throw new Error(`Missing TV show for rank ${rank}`);
}
for (const show of shows) {
  for (const field of ['title', 'years', 'network', 'creator', 'note']) {
    if (!show[field]) throw new Error(`Rank ${show.rank}: missing ${field}`);
  }
  if (!Array.isArray(show.genres) || !show.genres.length) {
    throw new Error(`Rank ${show.rank}: missing genres`);
  }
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

const pad = (value) => String(value).padStart(2, '0');
const startYear = (show) => Number(show.years.match(/\d{4}/)[0]);
const decade = (show) => `${Math.floor(startYear(show) / 10) * 10}s`;
const networkTokens = new Set(
  shows.flatMap((show) =>
    show.network
      .split('/')
      .map((network) => network.trim())
      .filter(Boolean),
  ),
);
const decades = [...new Set(shows.map(decade))].sort((a, b) => parseInt(b) - parseInt(a));
const genres = [...new Set(shows.flatMap((show) => show.genres))].sort((a, b) => a.localeCompare(b));
const topTen = [...shows].sort((a, b) => a.rank - b.rank).slice(0, 10);
const ordered = [...shows].sort((a, b) => a.rank - b.rank);

const networkCounts = new Map();
const genreCounts = new Map();
for (const show of shows) {
  for (const network of show.network.split('/').map((value) => value.trim()).filter(Boolean)) {
    networkCounts.set(network, (networkCounts.get(network) ?? 0) + 1);
  }
  for (const genre of show.genres) {
    genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
  }
}
const [topNetwork, topNetworkCount] = [...networkCounts.entries()].sort(
  (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
)[0];
const [topGenre, topGenreCount] = [...genreCounts.entries()].sort(
  (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
)[0];
const byStartYear = [...ordered].sort((a, b) => startYear(a) - startYear(b));
const oldestShow = byStartYear[0];
const newestShow = byStartYear.at(-1);

for (const show of topTen) {
  if (!show.verdict) throw new Error(`Rank ${show.rank}: missing top-ten verdict`);
}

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
          <a href="../reviews/index.html"><span>03</span> Reviews</a>
          <a href="index.html" class="is-active" aria-current="page"><span>04</span> TV 50</a>
          <a href="../games/index.html"><span>05</span> Games 25</a>
          <a href="../index.html#numbers"><span>06</span> By the numbers</a>
          <a href="../vote/index.html"><span>07</span> Vote</a>
        </nav>

        <div class="header-tools">
          <a class="watchlist-shortcut tv-header-back" href="../index.html#the-list" aria-label="Back to the full list">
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
    <footer class="site-footer">
      <div class="container-wide footer-top">
        <a class="brand" href="../index.html" aria-label="The Movie Geeks Guide, home">
          <span class="brand-mark" aria-hidden="true">MGG</span>
          <span class="brand-type">The Movie Geeks <strong>Guide</strong></span>
        </a>
        <nav class="footer-nav" aria-label="Footer navigation">
          <a href="../index.html#top-ten">Top ten</a>
          <a href="../index.html#the-list">Full list</a>
          <a href="../index.html#cinema">In cinemas</a>
          <a href="../reviews/index.html">Reviews</a>
          <a href="index.html">TV 50</a>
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
        <p>The Movie Geeks 50 and The Movie Geeks 25 are original editorial rankings. Film ranking source: a reader-voted poll, November 2026.</p>
      </div>
    </footer>`;

const head = ({ title, description, extra = '' }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHTML(title)}</title>
    <meta name="description" content="${escapeHTML(description)}" />
    <meta name="theme-color" content="#0b0b0c" />
    <meta name="color-scheme" content="dark light" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHTML(title)}" />
    <meta property="og:description" content="${escapeHTML(description)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml" />
    <link rel="preload" href="../assets/fonts/anton-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="../assets/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="../styles.css" />
    <link rel="stylesheet" href="tv.css" />
    <script>
      document.documentElement.classList.add('js');
    </script>
    ${extra}
  </head>`;

const primeCard = (show) => `
            <li class="tv-prime-item">
              <article class="tv-prime-card${show.rank === 1 ? ' is-first' : ''}" data-rank="${pad(show.rank)}">
                <a class="tv-prime-link" href="#show-${pad(show.rank)}" aria-label="No. ${show.rank}, ${escapeHTML(show.title)} — jump to the full entry">
                  <span class="tv-prime-top">
                    <span class="tv-prime-rank">No. ${pad(show.rank)}</span>
                    <span class="tv-prime-network">${escapeHTML(show.network)}</span>
                  </span>
                  <h3>${escapeHTML(show.title)}</h3>
                  <p class="tv-prime-verdict">${escapeHTML(show.verdict)}</p>
                  <p class="tv-prime-years">${escapeHTML(show.years)}</p>
                  <ul class="tv-prime-genres">
                    ${show.genres.map((genre) => `<li>${escapeHTML(genre)}</li>`).join('')}
                  </ul>
                  <span class="tv-prime-creator">Created by ${escapeHTML(show.creator)}</span>
                  <span class="tv-prime-go" aria-hidden="true">
                    Full entry
                    <svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
                  </span>
                </a>
              </article>
            </li>`;

const listRow = (show) => {
  const search = normalize(
    [show.title, show.years, show.network, show.creator, ...show.genres].join(' '),
  );
  const genreData = show.genres.map((genre) => genre.toLowerCase()).join('|');
  return `
          <li
            class="tv-row${show.rank <= 10 ? ' tv-row--top' : ''}"
            id="show-${pad(show.rank)}"
            data-search="${escapeHTML(search)}"
            data-decade="${escapeHTML(decade(show))}"
            data-genres="${escapeHTML(genreData)}"
          >
            <div class="tv-row-rank" aria-hidden="true">${pad(show.rank)}</div>
            <div class="tv-row-main">
              <div class="tv-row-head">
                <h3 class="tv-row-title">
                  <span class="tv-sr">Rank ${show.rank}: </span>${escapeHTML(show.title)}<a
                    class="tv-row-anchor"
                    href="#show-${pad(show.rank)}"
                    aria-label="Link to rank ${show.rank}, ${escapeHTML(show.title)}"
                  ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" /><path d="M14 11a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" /></svg></a>
                </h3>
                <p class="tv-row-meta">
                  <span>${escapeHTML(show.years)}</span>
                  <span>${escapeHTML(show.network)}</span>
                </p>
              </div>
              <p class="tv-row-note">${escapeHTML(show.note)}</p>
            </div>
            <div class="tv-row-side">
              <p class="tv-row-creator">Created by ${escapeHTML(show.creator)}</p>
              <ul class="tv-row-genres">
                ${show.genres.map((genre) => `<li>${escapeHTML(genre)}</li>`).join('')}
              </ul>
            </div>
          </li>`;
};

const chips = [
  `<button class="tv-chip" type="button" data-decade="all" aria-pressed="true">All</button>`,
  ...decades.map(
    (value) =>
      `<button class="tv-chip" type="button" data-decade="${escapeHTML(value)}" aria-pressed="false">${escapeHTML(value)}</button>`,
  ),
].join('\n              ');

const genreOptions = [
  `<option value="all">All genres</option>`,
  ...genres.map((genre) => `<option value="${escapeHTML(genre.toLowerCase())}">${escapeHTML(genre)}</option>`),
].join('\n                ');

const schema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'The Movie Geeks 50: Television',
  description:
    'An original editorial ranking of the 50 greatest TV shows of all time, from The Sopranos to The Prisoner.',
  numberOfItems: 50,
  itemListElement: ordered.map((show) => ({
    '@type': 'ListItem',
    position: show.rank,
    item: {
      '@type': 'TVSeries',
      name: show.title,
      startDate: String(startYear(show)),
      creator: show.creator.split(', ').map((name) => ({ '@type': 'Person', name })),
      genre: show.genres,
    },
  })),
});

const page = `${head({
  title: 'The Movie Geeks 50: The Greatest TV Shows of All Time',
  description:
    'Fifty shows, one impossible argument. Explore The Movie Geeks 50: an original ranked canon of the greatest TV shows ever made, from The Sopranos to The Prisoner.',
  extra: `<script type="application/ld+json">${schema}</script>`,
})}
  <body class="tv-page">
    <a class="skip-link" href="#main-content">Skip to the TV canon</a>
    <div class="grain" aria-hidden="true"></div>
${header()}

    <main id="main-content">
      <section class="tv-hero" aria-labelledby="tv-hero-title">
        <div class="tv-hero-scanlines" aria-hidden="true"></div>
        <div class="container-wide tv-hero-inner">
          <div class="tv-hero-copy">
            <p class="tv-kicker"><span>The Movie Geeks 50</span> · Television</p>
            <h1 class="tv-hero-title" id="tv-hero-title">Small screen.<br /><em>Big canon.</em></h1>
            <p class="tv-hero-lede">
              Fifty shows, one impossible argument. An original companion canon to the film
              countdown — from the sitcoms that raised us to the dramas that rewired the box.
            </p>
            <div class="tv-hero-actions">
              <a class="button button-primary" href="#tv-list">
                Start the countdown
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
              <a class="button button-ghost" href="quiz/index.html">
                Find your next show
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </div>
            <div class="tv-hero-foot">
              <span>${shows.length} shows</span>
              <span>${decades.length} decades</span>
              <span>${networkTokens.size} networks</span>
            </div>
          </div>

          <div class="tv-hero-art" aria-hidden="true">
            <span class="tv-hero-onair"><i></i> On air</span>
            <span class="tv-hero-number">50</span>
            <span class="tv-hero-channel">CH. 04 / 9PM</span>
          </div>
        </div>
      </section>

      <section class="tv-prime" aria-labelledby="tv-prime-title">
        <div class="container-wide">
          <header class="tv-section-head">
            <div>
              <p class="section-label">01 / Prime time</p>
              <h2 class="tv-section-title tv-section-title-light" id="tv-prime-title">The top ten.</h2>
            </div>
            <p class="tv-section-aside">
              The shows that set the bar. Ten entries deep, the canon is already an argument about
              what television can do.
            </p>
          </header>

          <ol class="tv-prime-grid">
${topTen.map(primeCard).join('\n')}
          </ol>
        </div>
      </section>

      <section class="tv-facts" aria-label="The TV canon in numbers">
        <div class="container-wide">
          <div class="tv-facts-head">
            <p class="section-label">The canon in numbers</p>
            <p class="tv-facts-range">
              ${startYear(oldestShow)}–${startYear(newestShow)}
              <span aria-hidden="true">/</span> ${decades.length} decades
              <span aria-hidden="true">/</span> ${networkTokens.size} networks
            </p>
          </div>
          <dl class="tv-facts-grid">
            <div class="tv-fact">
              <dt>Most-represented network</dt>
              <dd>${escapeHTML(topNetwork)}<small>${topNetworkCount} of ${shows.length} shows</small></dd>
            </div>
            <div class="tv-fact">
              <dt>Most-represented genre</dt>
              <dd>${escapeHTML(topGenre)}<small>${topGenreCount} shows carry the tag</small></dd>
            </div>
            <div class="tv-fact">
              <dt>Oldest entry</dt>
              <dd>${escapeHTML(oldestShow.title)}<small>Premiered ${startYear(oldestShow)}</small></dd>
            </div>
            <div class="tv-fact">
              <dt>Newest entry</dt>
              <dd>${escapeHTML(newestShow.title)}<small>Premiered ${startYear(newestShow)}</small></dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="tv-quiz" aria-labelledby="tv-quiz-title">
        <div class="container-wide tv-quiz-inner">
          <div class="tv-quiz-copy">
            <p class="tv-quiz-kicker"><span>Mood matcher</span> · Six questions</p>
            <h2 class="tv-quiz-title" id="tv-quiz-title">Not sure what<br /><em>to watch tonight?</em></h2>
            <p class="tv-quiz-lede">
              Answer six questions about the evening you actually want. We will match your mood
              with three shows from the TV 50 — no algorithm, no averages.
            </p>
          </div>
          <div class="tv-quiz-action">
            <span class="tv-quiz-dial" aria-hidden="true">?</span>
            <a class="button tv-quiz-button" href="quiz/index.html">
              Find your next show
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
            </a>
            <p>Two minutes. Eight moods. Three picks.</p>
          </div>
        </div>
      </section>

      <section class="tv-catalogue" id="tv-list" aria-labelledby="tv-list-title">
        <div class="container-wide">
          <header class="tv-section-head tv-catalogue-head">
            <div>
              <p class="section-label">02 / The full fifty</p>
              <h2 class="tv-section-title" id="tv-list-title">Every show, ranked.</h2>
            </div>
            <p class="tv-section-aside tv-catalogue-intro">
              Search by title, creator, network or genre. The ranking is an editorial argument,
              not a broadcast schedule.
            </p>
          </header>

          <div class="tv-controls" id="tvControls">
            <label class="tv-search" for="tvSearch">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              <input
                type="search"
                id="tvSearch"
                aria-label="Search the TV canon"
                placeholder="Search titles, creators, networks…"
                autocomplete="off"
                spellcheck="false"
              />
              <kbd aria-hidden="true">/</kbd>
            </label>

            <div class="tv-controls-side">
              <label class="tv-select" for="tvGenre">
                <span>Genre</span>
                <select id="tvGenre">
                  ${genreOptions}
                </select>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5" /></svg>
              </label>
              <button class="tv-random" type="button" id="randomShow">
                Random show
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h3l3 5 3-5h3M4 17h3l3-5 3 5h3M14 7h6v6" /></svg>
              </button>
              <p class="tv-count" id="tvCount" aria-live="polite">Showing all ${shows.length} shows</p>
            </div>
          </div>

          <div class="tv-filter-row">
            <div class="tv-decades" id="tvDecades" role="group" aria-label="Filter shows by decade">
              ${chips}
            </div>
            <button class="tv-reset" type="button" id="tvReset" hidden>Reset filters</button>
          </div>

          <ol class="tv-list" id="tvList">
${ordered.map(listRow).join('\n')}
          </ol>

          <div class="tv-empty" id="tvEmpty" hidden>
            <p class="section-label">No shows found</p>
            <h2>Try another channel.</h2>
            <p>No shows match those filters. Reset the search or browse the whole fifty.</p>
            <button class="button tv-button-outline" type="button" id="tvEmptyReset">Show all 50 shows</button>
          </div>
        </div>
      </section>

      <section class="tv-return" aria-labelledby="tv-return-title">
        <div class="container-wide tv-return-inner">
          <div>
            <p class="section-label">Keep watching</p>
            <h2 id="tv-return-title">The other canon is this way.</h2>
          </div>
          <div>
            <p>One hundred films, one hundred reviews. The argument continues on the big screen — and in the Games 25.</p>
            <div class="tv-return-links">
              <a class="button button-primary" href="../index.html#the-list">
                Back to the 100
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
              <a class="button button-ghost" href="../games/index.html">
                Explore the Games 25
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>

${footer()}

    <script src="tv.js"></script>
  </body>
</html>
`;

await fs.mkdir(tvDir, { recursive: true });
await fs.writeFile(path.join(tvDir, 'index.html'), page);

console.log(
  `Built The Movie Geeks 50: ${shows.length} shows, ${decades.length} decades, ${networkTokens.size} networks.`,
);

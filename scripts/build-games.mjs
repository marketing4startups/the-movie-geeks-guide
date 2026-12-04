import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const gamesDir = path.join(root, 'games');

const games = (await import('../data/games.js')).default;

if (games.length !== 25) throw new Error(`Expected 25 games, found ${games.length}`);

const ranks = new Set(games.map((game) => game.rank));
if (ranks.size !== 25) throw new Error(`Expected 25 unique ranks, found ${ranks.size}`);
for (let rank = 1; rank <= 25; rank += 1) {
  if (!ranks.has(rank)) throw new Error(`Missing game for rank ${rank}`);
}
for (const game of games) {
  for (const field of ['title', 'developer', 'platform', 'note']) {
    if (!game[field]) throw new Error(`Rank ${game.rank}: missing ${field}`);
  }
  if (!Number.isInteger(game.year)) throw new Error(`Rank ${game.rank}: year must be an integer`);
  if (!Array.isArray(game.genres) || !game.genres.length) {
    throw new Error(`Rank ${game.rank}: missing genres`);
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
const decade = (game) => `${Math.floor(game.year / 10) * 10}s`;
const decades = [...new Set(games.map(decade))].sort((a, b) => parseInt(b) - parseInt(a));
const genres = [...new Set(games.flatMap((game) => game.genres))].sort((a, b) =>
  a.localeCompare(b),
);
const developers = [...new Set(games.map((game) => game.developer))];
const ordered = [...games].sort((a, b) => a.rank - b.rank);
const topTen = ordered.slice(0, 10);

const genreCounts = new Map();
const decadeCounts = new Map();
for (const game of games) {
  for (const genre of game.genres) {
    genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
  }
  decadeCounts.set(decade(game), (decadeCounts.get(decade(game)) ?? 0) + 1);
}
const [topGenre, topGenreCount] = [...genreCounts.entries()].sort(
  (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
)[0];
const [topDecade, topDecadeCount] = [...decadeCounts.entries()].sort(
  (a, b) => b[1] - a[1] || parseInt(b[0]) - parseInt(a[0]),
)[0];
const byYear = [...ordered].sort((a, b) => a.year - b.year);
const oldestGame = byYear[0];
const newestGame = byYear.at(-1);

for (const game of topTen) {
  if (!game.verdict) throw new Error(`Rank ${game.rank}: missing top-ten verdict`);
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
          <a href="../tv/index.html"><span>04</span> TV 50</a>
          <a href="index.html" class="is-active" aria-current="page"><span>05</span> Games 25</a>
          <a href="../index.html#numbers"><span>06</span> By the numbers</a>
          <a href="../vote/index.html"><span>07</span> Vote</a>
        </nav>

        <div class="header-tools">
          <a class="watchlist-shortcut games-header-back" href="../index.html#the-list" aria-label="Back to the full film list">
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
          <a href="../tv/index.html">TV 50</a>
          <a href="index.html">Games 25</a>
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
    <link rel="stylesheet" href="games.css" />
    <script>
      document.documentElement.classList.add('js');
    </script>
    ${extra}
  </head>`;

const boardRow = (game) => `
            <li class="games-board-item">
              <a class="games-board-link" href="#game-${pad(game.rank)}" aria-label="No. ${game.rank}, ${escapeHTML(game.title)} — jump to the full entry">
                <span class="games-board-rank" aria-hidden="true">${pad(game.rank)}</span>
                <span class="games-board-main">
                  <span class="games-board-title">${escapeHTML(game.title)}</span>
                  <span class="games-board-verdict">${escapeHTML(game.verdict)}</span>
                </span>
                <span class="games-board-meta">
                  <span>${game.year}</span>
                  <span>${escapeHTML(game.developer)}</span>
                  <span>${escapeHTML(game.platform)}</span>
                </span>
                <span class="games-board-go" aria-hidden="true">
                  Full entry
                  <svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
                </span>
              </a>
            </li>`;

const listRow = (game) => {
  const search = normalize(
    [game.title, game.year, game.developer, game.platform, ...game.genres].join(' '),
  );
  const genreData = game.genres.map((genre) => genre.toLowerCase()).join('|');
  return `
          <li
            class="games-row${game.rank <= 10 ? ' games-row--top' : ''}"
            id="game-${pad(game.rank)}"
            data-search="${escapeHTML(search)}"
            data-decade="${escapeHTML(decade(game))}"
            data-genres="${escapeHTML(genreData)}"
          >
            <div class="games-row-rank" aria-hidden="true">${pad(game.rank)}</div>
            <div class="games-row-main">
              <div class="games-row-head">
                <h3 class="games-row-title">
                  <span class="games-sr">Rank ${game.rank}: </span>${escapeHTML(game.title)}<a
                    class="games-row-anchor"
                    href="#game-${pad(game.rank)}"
                    aria-label="Link to rank ${game.rank}, ${escapeHTML(game.title)}"
                  ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" /><path d="M14 11a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" /></svg></a>
                </h3>
                <p class="games-row-meta">
                  <span>${game.year}</span>
                  <span>${escapeHTML(game.platform)}</span>
                </p>
              </div>
              <p class="games-row-note">${escapeHTML(game.note)}</p>
            </div>
            <div class="games-row-side">
              <p class="games-row-studio">Developed by ${escapeHTML(game.developer)}</p>
              <ul class="games-row-genres">
                ${game.genres.map((genre) => `<li>${escapeHTML(genre)}</li>`).join('')}
              </ul>
            </div>
          </li>`;
};

const chips = [
  `<button class="games-chip" type="button" data-decade="all" aria-pressed="true">All</button>`,
  ...decades.map(
    (value) =>
      `<button class="games-chip" type="button" data-decade="${escapeHTML(value)}" aria-pressed="false">${escapeHTML(value)}</button>`,
  ),
].join('\n              ');

const genreOptions = [
  `<option value="all">All genres</option>`,
  ...genres.map(
    (genre) =>
      `<option value="${escapeHTML(genre.toLowerCase())}">${escapeHTML(genre)}</option>`,
  ),
].join('\n                ');

const schema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'The Movie Geeks 25: Games',
  description:
    'An original editorial ranking of the 25 greatest games of all time, from Ocarina of Time to Outer Wilds.',
  numberOfItems: 25,
  itemListElement: ordered.map((game) => ({
    '@type': 'ListItem',
    position: game.rank,
    item: {
      '@type': 'VideoGame',
      name: game.title,
      datePublished: String(game.year),
      author: { '@type': 'Organization', name: game.developer },
      genre: game.genres,
      gamePlatform: game.platform.split(' / '),
    },
  })),
});

const page = `${head({
  title: 'The Movie Geeks 25: The Greatest Games of All Time',
  description:
    'Twenty-five games, one impossible argument. Explore The Movie Geeks 25: an original ranked canon of the greatest games ever made, from Ocarina of Time to Outer Wilds.',
  extra: `<script type="application/ld+json">${schema}</script>`,
})}
  <body class="games-page">
    <a class="skip-link" href="#main-content">Skip to the games canon</a>
    <div class="grain" aria-hidden="true"></div>
${header()}

    <main id="main-content">
      <section class="games-hero" aria-labelledby="games-hero-title">
        <div class="games-hero-grid" aria-hidden="true"></div>
        <div class="container-wide games-hero-inner">
          <div class="games-hero-copy">
            <p class="games-kicker"><span>The Movie Geeks 25</span> · Games</p>
            <h1 class="games-hero-title" id="games-hero-title">Press start.<br /><em>Argue forever.</em></h1>
            <p class="games-hero-lede">
              Twenty-five games, one more impossible argument. An original companion canon about
              the games that rewired how we play — from the blocks of <strong>Tetris</strong> to the
              dice rolls of <strong>Baldur's Gate 3</strong>.
            </p>
            <div class="games-hero-actions">
              <a class="button button-primary" href="#games-list">
                Start the countdown
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
              <button class="button button-ghost" type="button" data-random-game>
                Random game
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h3l3 5 3-5h3M4 17h3l3-5 3 5h3M14 7h6v6" /></svg>
              </button>
            </div>
            <div class="games-hero-foot">
              <span>${games.length} games</span>
              <span>${decades.length} decades</span>
              <span>${developers.length} studios</span>
            </div>
          </div>

          <div class="games-hero-art" aria-hidden="true">
            <div class="games-cabinet">
              <div class="games-cabinet-top">
                <span><i></i> High score</span>
                <span>No. 25</span>
              </div>
              <div class="games-cabinet-screen">
                <span class="games-cabinet-label">Movie Geeks</span>
                <span class="games-cabinet-number">25</span>
                <span class="games-cabinet-sub">games</span>
              </div>
              <div class="games-cabinet-bottom">
                <span>1 player</span>
                <span>Insert coin</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="games-prime" id="top-ten" aria-labelledby="games-prime-title">
        <div class="container-wide">
          <header class="games-section-head">
            <div>
              <p class="section-label">01 / The high-score table</p>
              <h2 class="games-section-title" id="games-prime-title">The top ten.</h2>
            </div>
            <p class="games-section-aside">
              Ten games in, the canon is already a fight about what games are for: reflex, story,
              systems, or the quiet thrill of a secret.
            </p>
          </header>

          <ol class="games-board">
${topTen.map(boardRow).join('\n')}
          </ol>
        </div>
      </section>

      <section class="games-facts" aria-label="The games canon in numbers">
        <div class="container-wide">
          <div class="games-facts-head">
            <p class="section-label">The canon in numbers</p>
            <p class="games-facts-range">
              ${oldestGame.year}–${newestGame.year}
              <span aria-hidden="true">/</span> ${decades.length} decades
              <span aria-hidden="true">/</span> ${developers.length} studios
            </p>
          </div>
          <dl class="games-facts-grid">
            <div class="games-fact">
              <dt>Most-represented decade</dt>
              <dd>${escapeHTML(topDecade)}<small>${topDecadeCount} of ${games.length} games</small></dd>
            </div>
            <div class="games-fact">
              <dt>Most-represented genre</dt>
              <dd>${escapeHTML(topGenre)}<small>${topGenreCount} games carry the tag</small></dd>
            </div>
            <div class="games-fact">
              <dt>Oldest entry</dt>
              <dd>${escapeHTML(oldestGame.title)}<small>Released ${oldestGame.year}</small></dd>
            </div>
            <div class="games-fact">
              <dt>Newest entry</dt>
              <dd>${escapeHTML(newestGame.title)}<small>Released ${newestGame.year}</small></dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="games-catalogue" id="games-list" aria-labelledby="games-list-title">
        <div class="container-wide">
          <header class="games-section-head games-catalogue-head">
            <div>
              <p class="section-label">02 / The full twenty-five</p>
              <h2 class="games-section-title" id="games-list-title">Every game, ranked.</h2>
            </div>
            <p class="games-section-aside games-catalogue-intro">
              Search by title, developer, platform or genre. This is an editorial argument, not a
              hardware specification.
            </p>
          </header>

          <div class="games-controls" id="gamesControls">
            <label class="games-search" for="gameSearch">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              <input
                type="search"
                id="gameSearch"
                aria-label="Search the games canon"
                placeholder="Search titles, developers, platforms…"
                autocomplete="off"
                spellcheck="false"
              />
              <kbd aria-hidden="true">/</kbd>
            </label>

            <div class="games-controls-side">
              <label class="games-select" for="gameGenre">
                <span>Genre</span>
                <select id="gameGenre">
                  ${genreOptions}
                </select>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5" /></svg>
              </label>
              <button class="games-random" type="button" data-random-game>
                Random game
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h3l3 5 3-5h3M4 17h3l3-5 3 5h3M14 7h6v6" /></svg>
              </button>
              <p class="games-count" id="gameCount" aria-live="polite">Showing all ${games.length} games</p>
            </div>
          </div>

          <div class="games-filter-row">
            <div class="games-decades" id="gameDecades" role="group" aria-label="Filter games by decade">
              ${chips}
            </div>
            <button class="games-reset" type="button" id="gameReset" hidden>Reset filters</button>
          </div>

          <ol class="games-list" id="gamesList">
${ordered.map(listRow).join('\n')}
          </ol>

          <div class="games-empty" id="gameEmpty" hidden>
            <p class="section-label">No games found</p>
            <h2>Try another cartridge.</h2>
            <p>No games match those filters. Reset the search or browse the whole twenty-five.</p>
            <button class="button games-button-outline" type="button" id="gameEmptyReset">Show all 25 games</button>
          </div>
        </div>
      </section>

      <section class="games-return" aria-labelledby="games-return-title">
        <div class="container-wide games-return-inner">
          <div>
            <p class="section-label">Keep playing</p>
            <h2 id="games-return-title">The canon is bigger than one screen.</h2>
          </div>
          <div>
            <p>Twenty-five games is only one argument. The film countdown and the television canon are still running.</p>
            <div class="games-return-links">
              <a class="button button-primary" href="../index.html#the-list">
                Back to the 100
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
              <a class="button button-ghost" href="../tv/index.html">
                Explore the TV 50
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>

${footer()}

    <script src="games.js"></script>
  </body>
</html>
`;

await fs.mkdir(gamesDir, { recursive: true });
await fs.writeFile(path.join(gamesDir, 'index.html'), page);

console.log(
  `Built The Movie Geeks 25: ${games.length} games, ${decades.length} decades, ${developers.length} studios.`,
);

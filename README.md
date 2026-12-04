# The Movie Geeks Guide

**Live site:** <https://the-movie-geeks-guide.onrender.com>

An interactive, static field guide to a reader-voted canon of the 100 greatest movies of all time — plus an original review for every film, companion rankings of the 50 greatest TV shows and 25 greatest games, a mood-based TV quiz and a weekly new-in-cinemas bulletin.

The site is dependency-free: plain HTML, CSS and JavaScript, with a small Node server for local preview and build scripts for the generated pages.

## What's inside

- **The countdown** — the complete 100-film ranking, a top-ten showcase and a stats section breaking down the canon by decade, director and genre.
- **Your Top 10 ballot** — choose and order up to ten films. Saving a ballot on this device puts those picks first in your personal archive listing; it does not change the published ranking or count votes from other visitors.
- **The archive** — searchable, filterable film cards with a saved watchlist, Top 10 ballot controls and film-detail dialogs.
- **The reviews** — 100 original review pages, one per film, each with an essay, "The moment", "The verdict", film credits and previous/next navigation.
- **The review index** — every review in one place, with search, decade filters, a random-review button and an empty state.
- **The TV 50** — an original companion canon of 50 television shows at `tv/index.html`, with a top-ten showcase, a searchable and filterable full ranking, decade chips, genre filtering, a random-show button and a broadcast-inspired design.
- **The TV mood matcher** — a six-question quiz at `tv/quiz/index.html` that recommends three shows from the TV 50 across eight mood profiles, with shareable result URLs.
- **The Games 25** — an original companion canon of 25 games at `games/index.html`, with an arcade high-score top ten, a searchable and filterable full ranking, decade chips, genre filtering, a random-game button and shareable deep links.
- **New in cinemas** — a weekly bulletin on the main page covering five current US theatrical releases, with a lead review, cast and credit details, and a ticket-stub layout.

## Run it locally

```bash
cd empire-100
node server.mjs
```

Open <http://localhost:4173>.

The server has no dependencies. Node 18 or newer is recommended.

> Serve the folder through the included server rather than opening the HTML files directly. Review, TV, quiz and games pages use relative asset paths and are designed to work at `reviews/<film>.html`, `tv/index.html`, `tv/quiz/index.html` and `games/index.html`.

## Build the content

The review, TV, quiz and games pages are generated from their respective datasets. After editing the data or generators, rebuild:

```bash
node scripts/build-films.mjs
node scripts/build-reviews.mjs
node scripts/build-tv.mjs
node scripts/build-tv-quiz.mjs
node scripts/build-games.mjs
node scripts/check-reviews.mjs
node scripts/check-tv.mjs
node scripts/check-quiz.mjs
node scripts/check-games.mjs
node scripts/check-cinema.mjs
```

The same commands are available as `npm run build:films`, `npm run build:reviews`, `npm run build:tv`, `npm run build:quiz`, `npm run build:games`, `npm run build`, `npm run check:reviews`, `npm run check:voting`, `npm run check:tv`, `npm run check:quiz`, `npm run check:games`, `npm run check:cinema` and `npm run check`.

| Command | What it does |
| --- | --- |
| `node scripts/build-films.mjs` | Rebuilds `data/films.js` and `data/films.json` from the source image dataset, editorial metadata and review paths. |
| `node scripts/build-reviews.mjs` | Rebuilds all 100 files in `reviews/` and `reviews/index.html`. |
| `node scripts/build-tv.mjs` | Rebuilds `tv/index.html` from `data/tv-shows.js`. |
| `node scripts/build-tv-quiz.mjs` | Rebuilds `tv/quiz/index.html` from `data/tv-quiz.js` and validates the scoring data. |
| `node scripts/build-games.mjs` | Rebuilds `games/index.html` from `data/games.js`. |
| `node scripts/check-reviews.mjs` | Verifies 100 films/reviews, unique ranks, index cards, local assets and links, and the previous/next chain. |
| `node scripts/check-voting.mjs` | Verifies ballot limits, validation, ordering, and the device-local UI contract. |
| `node scripts/check-tv.mjs` | Verifies 50 TV shows, the top-ten cards, the full list, filters, quiz links, JSON-LD, navigation and local links. |
| `node scripts/check-quiz.mjs` | Verifies the quiz data, balanced moods, curated picks, share URLs, generated markup, script syntax and deep links. |
| `node scripts/check-games.mjs` | Verifies 25 games, the top-ten high-score table, the full list, filters, JSON-LD, navigation and local links. |
| `node scripts/check-cinema.mjs` | Verifies the weekly cinema section has a lead plus four cards, one shared release date, a matching week label and a footer link. |

## Structure

```
empire-100/
├─ index.html               Main countdown page
├─ app.js                   Search, filters, watchlist and film dialog
├─ styles.css               Shared design system
├─ reviews/
│  ├─ index.html            Generated review index
│  ├─ review.css            Review layout and index styles
│  ├─ reviews.js            Review index filtering and shared header/menu behaviour
│  └─ 001-jaws.html         Generated review page (one per film)
├─ tv/
│  ├─ index.html            Generated TV 50 page
│  ├─ tv.css                TV page design and responsive layout
│  ├─ tv.js                 TV search, filters, random show and menu behaviour
│  └─ quiz/
│     ├─ index.html         Generated mood matcher page
│     ├─ quiz.css           Quiz design and responsive layout
│     └─ quiz.js            Quiz flow, scoring, results and sharing
├─ games/
│  ├─ index.html            Generated Games 25 page
│  ├─ games.css             Games page design and responsive layout
│  └─ games.js              Games search, filters, random game, URL sync and menu behaviour
├─ data/
│  ├─ ballot.js             Top 10 ballot validation and personal-list ordering
│  ├─ reviews.js            Original review copy, keyed by rank
│  ├─ films.json            Generated film dataset
│  ├─ films.js              Browser-ready film dataset
│  ├─ tv-shows.js           Original TV 50 data and editorial notes
│  ├─ tv-quiz.js            Quiz questions, mood profiles and curated picks
│  └─ games.js              Original Games 25 data and editorial notes
├─ scripts/
│  ├─ build-films.mjs
│  ├─ build-reviews.mjs
│  ├─ build-tv.mjs
│  ├─ build-tv-quiz.mjs
│  ├─ build-games.mjs
│  ├─ check-reviews.mjs
│  ├─ check-tv.mjs
│  ├─ check-quiz.mjs
│  ├─ check-games.mjs
│  ├─ check-cinema.mjs
│  └─ screenshot.mjs        Optional Edge screenshot helper used for QA
├─ assets/                  Fonts, stills and favicon
└─ server.mjs               Dependency-free local static server
```

## Voting and shared results

The Top 10 ballot is deliberately stored in the visitor's browser (`localStorage`). Visitors can
choose up to ten of the existing films, reorder their picks, save or update their ballot, and have
those picks promoted in their own archive. They can also withdraw it. The published reader-poll
ranking stays unchanged, and the site does not display a cross-visitor vote count or claim that a
local ballot was received by the site.

The current Render deployment is configured as a static site, with no voting API or shared
database. A genuine community-wide poll therefore needs a separately configured backend and
durable vote store before submissions can safely affect everyone's ranking. The local ballot is a
usable personal preview, not a substitute or simulated tally for that service.

## Writing and editing reviews

Reviews live in `data/reviews.js` as an array keyed by film rank. Each entry looks like this:

```js
{
  rank: 1,
  dek: 'One-sentence summary shown on the review page and index card.',
  body: ['First paragraph.', 'Second paragraph.'],
  moment: 'The scene that seals the film.',
  verdict: 'The one-line judgement.',
}
```

Keep one entry per rank (1–100), then run `npm run build:reviews` (or `npm run build`). The generator escapes copy for HTML, creates the metadata and structured data, and wires the previous/next links from the ranking.

## The TV 50

The TV canon lives at `tv/index.html`. It is an **original editorial ranking** and uses a broadcast-inspired typographic design rather than show stills.

Shows live in `data/tv-shows.js`:

```js
{
  rank: 1,
  title: 'The Sopranos',
  years: '1999–2007',
  network: 'HBO',
  creator: 'David Chase',
  genres: ['Crime', 'Drama'],
  note: 'One-sentence editorial case for the show.',
  verdict: 'One-line verdict shown on the top-ten card (ranks 1–10 only).',
}
```

Keep exactly 50 entries with unique ranks from 1 to 50, then run `node scripts/build-tv.mjs` (or `npm run build:tv`). The generated page supports search across titles, creators, networks and genres, decade chips, a genre filter, reset and random-show controls, and accepts filter URLs such as `tv/index.html?q=comedy&decade=2010s`. Active filters are written back to the URL, so any view can be shared or reloaded.

Every full-list row has an anchor (`#show-01` through `#show-50`). The top-ten cards link down to their row, the TV hero and a promo band link to the mood matcher, and the main-page TV callout and reviews index highlight three ranked shows with deep links. Keep these links in sync if ranks change.

## The TV mood matcher

The quiz lives at `tv/quiz/index.html`. It asks six questions with four answers each, scores every answer `+2` for its primary mood and `+1` for its secondary mood, and resolves ties with the final answer's primary mood. Eight mood profiles each recommend three shows from the TV 50; no show is used by more than one profile.

Questions and profiles live in `data/tv-quiz.js`:

```js
{
  id: 'comfort',
  name: 'Comfort watch',
  line: 'Warmth, familiar faces, low stakes.',
  description: 'Longer result-page copy.',
  picks: [
    { rank: 28, why: 'Why Parks and Recreation fits this mood.' },
    // exactly three unique ranks per profile
  ],
}
```

Every question answer references a `primary` and `secondary` mood ID. The build validates 6 questions, 4 answers per question, 8 unique profiles, 3 picks per profile and 24 unique show ranks, then embeds the data into the generated page.

Results can be shared as `tv/quiz/index.html?mood=comfort`. Each pick links to its full TV entry at `../index.html#show-NN`. After editing the data, run:

```bash
node scripts/build-tv-quiz.mjs
node scripts/check-quiz.mjs
```

## The Games 25

The games canon lives at `games/index.html`. It is an **original editorial ranking** and uses an arcade/CRT-inspired design rather than game art.

Games live in `data/games.js`:

```js
{
  rank: 1,
  title: 'The Legend of Zelda: Ocarina of Time',
  year: 1998,
  developer: 'Nintendo EAD',
  platform: 'Nintendo 64',
  genres: ['Action', 'Adventure'],
  note: 'One-sentence editorial case for the game.',
  verdict: 'One-line verdict shown in the high-score table (ranks 1–10 only).',
}
```

Keep exactly 25 entries with unique ranks from 1 to 25, then run `node scripts/build-games.mjs` (or `npm run build:games`). The generated page supports search across titles, developers, platforms and genres, decade chips, a genre filter, reset and random-game controls, and accepts filter URLs such as `games/index.html?q=zelda&decade=1990s&genre=adventure`. Active filters are written back to the URL, so any view can be shared or reloaded.

Every full-list row has an anchor (`#game-01` through `#game-25`). The high-score top ten links down to those rows, and the main-page games callout highlights the top three with deep links. Keep these links in sync if ranks change.

## The weekly cinema list

The "New in cinemas this week" bulletin lives in `index.html` under `#cinema`. It is hand-curated rather than generated: one lead release plus four supporting cards, all opening in US cinemas on the same Friday.

Each week, update:

- the week label in the section kicker and the `.cinema-marquee`;
- the lead card's title, director, distributor, runtime, cast and note;
- the four supporting cards' titles, credits, notes, cast and genre lines;
- the intro sentence and the "Updated" stamp;
- the release-date footnote.

Keep every `<time>` release value on the same date, then run `node scripts/check-cinema.mjs` (or `npm run check:cinema`). The check verifies the heading, week label, five titles, one shared release date and the footer link. Use verified US theatrical release dates; do not invent a release to fill the layout.

## Deploy to Render

The site is a static site with a generated build. Render can build and publish it directly from GitHub.

1. Push this folder to a GitHub repository.
2. In Render, choose **New → Blueprint** and point it at the repository. The included `render.yaml` creates a static site with:
   - build command: `npm run build`
   - publish path: `.`
3. Alternatively, create a **Static Site** manually with the same build command and publish path.
4. No runtime environment variables are required.

`npm run build` regenerates the film data, all 100 review pages, the TV page, the quiz page and the games page. The site needs no Node runtime once published.

## Source and attribution

- Film ranking: a reader-voted poll of the 100 best movies of all time, updated November 2026.
- TV ranking: an original editorial ranking created for this project.
- Games ranking: an original editorial ranking created for this project.
- Cinema release dates and credits are checked against Box Office Mojo's release calendar and distributor listings.
- Film stills are used for illustrative/editorial purposes.
- All reviews, TV notes, quiz copy, games notes and site copy in this project are original editorial work.
- This is an independent fan/editorial project.

# The Movie Geeks Guide

**Live site:** <https://the-movie-geeks-guide.onrender.com>

An interactive, static field guide to a reader-voted canon of the 100 greatest movies of all time — plus an original review for every film, companion rankings of the 50 greatest TV shows and 25 greatest games, a mood-based TV quiz, a weekly new-in-cinemas bulletin and a separate readers' vote.

The public pages are dependency-free: plain HTML, CSS and JavaScript, with a small Node server for local preview and build scripts for the generated pages. The readers' vote adds a small Node API with one runtime dependency, `pg`, for Render Postgres.

## What's inside

- **The countdown** — the complete 100-film ranking, a top-ten showcase and a stats section breaking down the canon by decade, director and genre.
- **Your Top 10 ballot** — search for any of the 100 films, choose and order up to ten, and edit your picks with keyboard-accessible controls. Saving a ballot on this device puts those picks first in your personal archive listing; it does not change the published ranking or count votes from other visitors.
- **The archive** — searchable, filterable film cards with a saved watchlist, Top 10 ballot controls and film-detail dialogs.
- **The reviews** — 100 original review pages, one per film, each with an essay, "The moment", "The verdict", film credits and previous/next navigation.
- **The review index** — every review in one place, with search, decade filters, a random-review button and an empty state.
- **The TV 50** — an original companion canon of 50 television shows at `tv/index.html`, with a top-ten showcase, a searchable and filterable full ranking, decade chips, genre filtering, a random-show button and a broadcast-inspired design.
- **The TV mood matcher** — a six-question quiz at `tv/quiz/index.html` that recommends three shows from the TV 50 across eight mood profiles, with shareable result URLs.
- **The Games 25** — an original companion canon of 25 games at `games/index.html`, with an arcade high-score top ten, a searchable and filterable full ranking, decade chips, genre filtering, a random-game button and shareable deep links.
- **The readers' vote** — a separate public ballot at `vote/` where readers rank five films from the 100. First place earns five points, fifth earns one, and the readers' leaderboard is kept apart from the editorial canon.
- **New in cinemas** — a weekly bulletin on the main page covering five current US theatrical releases, with a lead review, cast and credit details, and a ticket-stub layout.

## Run it locally

```bash
cd empire-100
node server.mjs
```

Open <http://localhost:4173>.

The server has no dependencies. Node 20 or newer is recommended for the vote API; the static server itself works on Node 18 or newer.

To run the readers' vote locally, start the API in a second terminal:

```bash
cd empire-100
npm run start:api
```

The API listens on <http://localhost:4174> and uses an in-memory store when `DATABASE_URL` is not set. The vote page is at <http://localhost:4173/vote/>. Restarting the API clears local ballots; production uses Render Postgres.

> Serve the folder through the included server rather than opening the HTML files directly. Review, TV, quiz, games and vote pages use relative asset paths and are designed to work at `reviews/<film>.html`, `tv/index.html`, `tv/quiz/index.html`, `games/index.html` and `vote/index.html`.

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
node scripts/check-vote.mjs
node --test api/test.mjs
```

The same commands are available as `npm run build:films`, `npm run build:reviews`, `npm run build:tv`, `npm run build:quiz`, `npm run build:games`, `npm run build`, `npm run check:reviews`, `npm run check:voting`, `npm run check:tv`, `npm run check:quiz`, `npm run check:games`, `npm run check:cinema`, `npm run check:vote`, `npm run check:api` and `npm run check`.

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
| `node scripts/check-vote.mjs` | Verifies the vote page, five-slot ballot, searchable picker, receipt, empty leaderboard, API wiring, navigation and local links. |
| `node --test api/test.mjs` | Runs the vote API tests: validation, 5-4-3-2-1 scoring, duplicate receipts, rate limiting, CORS and results. |

## Structure

```
empire-100/
├─ index.html               Main countdown page
├─ app.js                   Search, filters, watchlist, Top 10 ballot and film dialog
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
├─ vote/
│  ├─ index.html            Readers' vote page and five-slot ballot
│  ├─ vote.css              Vote page design and responsive layout
│  ├─ vote.js               Ballot, receipt and leaderboard client logic
│  └─ config.js             Local/production vote API base URL
├─ api/
│  ├─ server.mjs            HTTP API, CORS, routing and rate limiting
│  ├─ store.mjs             Memory and Postgres stores, schema and scoring queries
│  ├─ validation.mjs        Ballot/token validation and receipt formatting
│  ├─ test.mjs              API and store tests
│  └─ package.json          API dependencies and scripts
├─ data/
│  ├─ ballot.js             Top 10 ballot validation and personal-list ordering
│  ├─ reviews.js            Original review copy, keyed by rank
│  ├─ films.json            Generated film dataset, also used by the vote picker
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
│  ├─ check-voting.mjs
│  ├─ check-tv.mjs
│  ├─ check-quiz.mjs
│  ├─ check-games.mjs
│  ├─ check-cinema.mjs
│  ├─ check-vote.mjs
│  └─ screenshot.mjs        Optional Edge screenshot helper used for QA
├─ assets/                  Fonts, stills and favicon
├─ render.yaml              Static site, vote API and Postgres blueprint
└─ server.mjs               Dependency-free local static server
```

## Your Top 10 ballot

The Top 10 ballot is deliberately stored in the visitor's browser (`localStorage`). Visitors can
choose up to ten of the existing films, reorder their picks, save or update their ballot, and have
those picks promoted in their own archive. They can also withdraw it. This personal ballot does not
change the published 100 and does not count toward the shared readers' leaderboard.

The separate public vote at `vote/index.html` is the community-wide poll: it accepts five ranked
films, stores each ballot in Render Postgres and builds the readers' leaderboard described below.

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

## The readers' vote

The vote lives at `vote/index.html` and is deliberately separate from the editorial 100. Readers pick exactly five films from the canon, in order. First place scores five points, second four, third three, fourth two and fifth one. The leaderboard shows the top 20; ties are settled by first-place votes, then by the number of ballots a film appears on, then by its editorial rank. The board starts empty and is never seeded with invented ballots.

A browser keeps an anonymous UUID in `localStorage`, so a second submission from the same browser returns the original receipt and picks instead of creating a duplicate. The API also HMAC-hashes the client IP with `IP_HASH_SALT` and limits each IP to five ballots per 24 hours. There are no accounts, names or email addresses.

### API

The vote API is a small Node service in `api/`. It uses an in-memory store when `DATABASE_URL` is absent and Render Postgres otherwise.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Reports API and storage health. |
| `GET` | `/api/results?limit=20` | Returns total ballots and the top 20 scored films. |
| `POST` | `/api/vote` | Accepts `{ "token": "<uuid>", "picks": [rank1, rank2, rank3, rank4, rank5] }`. |

`POST /api/vote` returns `201` with a receipt for a new ballot, `200` with the original receipt for a duplicate token, `400` for invalid input, `415` for a non-JSON body, `429` when the IP limit is reached and `403` for a disallowed browser origin. The receipt code is derived from the ballot ID; it is not a secret.

The client reads its API base URL from `vote/config.js`. Local development uses `http://localhost:4174`; production uses `https://mgg-vote-api.onrender.com`. If Render assigns a different API hostname, update `vote/config.js` and redeploy the static site.

Run the API tests with `npm run check:api` (or `cd api && npm test`). The tests cover validation, 5-4-3-2-1 scoring, duplicate receipts, rate limiting, CORS, results and health.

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

The site is a static site with a generated build, plus a small Node API and Render Postgres for the readers' vote. `render.yaml` defines all three resources:

- `the-movie-geeks-guide` — static site, build command `npm run build`, publish path `.`
- `mgg-vote-api` — Node web service in `api/`, build command `npm ci`, start command `npm start`, health check `/api/health`
- `mgg-votes` — free Render Postgres, connected to the API through `DATABASE_URL`

1. Push this folder to the GitHub repository.
2. In Render, choose **New → Blueprint** and point it at the repository.
3. Apply the Blueprint. Render creates the static site, API and database, generates `IP_HASH_SALT`, and wires `DATABASE_URL` automatically.
4. Confirm the API URL in the Render dashboard. The checked-in production value is `https://mgg-vote-api.onrender.com`; if Render assigned a different hostname, update `vote/config.js` and redeploy the static site.
5. Open `/vote/` on the live site and cast a test ballot. Then check `/api/health` and `/api/results?limit=20` on the API hostname.

The API's `SITE_ORIGIN` is set to `https://the-movie-geeks-guide.onrender.com`. Add a comma-separated entry if the site gets another origin, such as a custom domain. The API rejects browser requests from origins that are not listed.

### Free-plan caveats

- **Free Postgres expires 30 days after creation.** Upgrade the `mgg-votes` database to a paid plan before the expiry date or the ballots will be lost. The Blueprint comment repeats this warning.
- Render allows one active free Postgres database per workspace. If Blueprint creation reports that the limit is reached, remove the old free database or switch `mgg-votes` to a paid plan.
- Free web services spin down after 15 minutes idle and take about a minute to wake. The vote client waits up to 90 seconds for the API, so the first request after a quiet period can be slow.
- The API's in-memory fallback is for local development only. Production ballots are stored in Postgres.

`npm run build` regenerates the film data, all 100 review pages, the TV page, the quiz page and the games page. The static site needs no Node runtime once published; the API runs separately.

## Source and attribution

- Film ranking: a reader-voted poll of the 100 best movies of all time, updated November 2026.
- TV ranking: an original editorial ranking created for this project.
- Games ranking: an original editorial ranking created for this project.
- Readers' vote: anonymous public ballots with a separate leaderboard; the editorial 100 is unchanged.
- Cinema release dates and credits are checked against Box Office Mojo's release calendar and distributor listings.
- Film stills are used for illustrative/editorial purposes.
- All reviews, TV notes, quiz copy, games notes and site copy in this project are original editorial work.
- This is an independent fan/editorial project.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const quizDir = path.join(root, 'tv', 'quiz');

const shows = (await import('../data/tv-shows.js')).default;
const { moodProfiles, quizQuestions } = await import('../data/tv-quiz.js');

if (shows.length !== 50) throw new Error(`Expected 50 TV shows, found ${shows.length}`);
if (moodProfiles.length !== 8) throw new Error(`Expected 8 mood profiles, found ${moodProfiles.length}`);
if (quizQuestions.length !== 6) throw new Error(`Expected 6 quiz questions, found ${quizQuestions.length}`);

const showByRank = new Map(shows.map((show) => [show.rank, show]));
const profileIds = new Set(moodProfiles.map((profile) => profile.id));

if (profileIds.size !== moodProfiles.length) throw new Error('Mood profile IDs must be unique');

const pickedRanks = new Set();
for (const profile of moodProfiles) {
  for (const field of ['name', 'line', 'description']) {
    if (!profile[field]) throw new Error(`Mood profile ${profile.id}: missing ${field}`);
  }
  if (!Array.isArray(profile.picks) || profile.picks.length !== 3) {
    throw new Error(`Mood profile ${profile.id}: expected exactly 3 picks`);
  }
  for (const pick of profile.picks) {
    if (!showByRank.has(pick.rank)) {
      throw new Error(`Mood profile ${profile.id}: pick rank ${pick.rank} is not in the TV 50`);
    }
    if (!pick.why) throw new Error(`Mood profile ${profile.id}: pick ${pick.rank} is missing a reason`);
    if (pickedRanks.has(pick.rank)) {
      throw new Error(`TV show rank ${pick.rank} is used by more than one mood profile`);
    }
    pickedRanks.add(pick.rank);
  }
}

const primaryCounts = new Map([...profileIds].map((id) => [id, 0]));
const secondaryCounts = new Map([...profileIds].map((id) => [id, 0]));

for (const question of quizQuestions) {
  if (!question.prompt) throw new Error('Every quiz question needs a prompt');
  if (!Array.isArray(question.answers) || question.answers.length !== 4) {
    throw new Error(`Question "${question.prompt}" must have exactly 4 answers`);
  }
  for (const answer of question.answers) {
    if (!answer.text) throw new Error(`Question "${question.prompt}" has an answer without text`);
    if (!profileIds.has(answer.primary) || !profileIds.has(answer.secondary)) {
      throw new Error(`Question "${question.prompt}" references an unknown mood profile`);
    }
    if (answer.primary === answer.secondary) {
      throw new Error(`Question "${question.prompt}" has an answer with duplicate profiles`);
    }
    primaryCounts.set(answer.primary, primaryCounts.get(answer.primary) + 1);
    secondaryCounts.set(answer.secondary, secondaryCounts.get(answer.secondary) + 1);
  }
}

for (const [id, count] of primaryCounts) {
  if (count !== 3) throw new Error(`Mood profile ${id}: expected 3 primary answers, found ${count}`);
}
for (const [id, count] of secondaryCounts) {
  if (count !== 3) throw new Error(`Mood profile ${id}: expected 3 secondary answers, found ${count}`);
}

const finalPrimaries = new Set(quizQuestions.at(-1).answers.map((answer) => answer.primary));
if (finalPrimaries.size !== 4) throw new Error('The final question must offer four different primary moods');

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

const clientData = {
  profiles: moodProfiles.map((profile, index) => ({
    id: profile.id,
    number: String(index + 1).padStart(2, '0'),
    name: profile.name,
    line: profile.line,
    description: profile.description,
    picks: profile.picks.map((pick) => {
      const show = showByRank.get(pick.rank);
      return {
        rank: pick.rank,
        title: show.title,
        years: show.years,
        network: show.network,
        why: pick.why,
      };
    }),
  })),
  questions: quizQuestions.map((question) => ({
    prompt: question.prompt,
    answers: question.answers.map((answer) => ({
      text: answer.text,
      primary: answer.primary,
      secondary: answer.secondary,
    })),
  })),
};

const quizJSON = JSON.stringify(clientData).replace(/</g, '\\u003c');

const header = () => `
    <header class="site-header" id="siteHeader">
      <div class="header-inner container-wide">
        <a class="brand" href="../../index.html" aria-label="The Movie Geeks Guide, home">
          <span class="brand-mark" aria-hidden="true">MGG</span>
          <span class="brand-type">The Movie Geeks <strong>Guide</strong></span>
        </a>

        <nav class="main-nav" id="mainNav" aria-label="Primary navigation">
          <a href="../../index.html#top-ten"><span>01</span> The top ten</a>
          <a href="../../index.html#the-list"><span>02</span> The full list</a>
          <a href="../../reviews/index.html"><span>03</span> Reviews</a>
          <a href="../index.html" class="is-active" aria-current="true"><span>04</span> TV 50</a>
          <a href="../../games/index.html"><span>05</span> Games 25</a>
          <a href="../../index.html#numbers"><span>06</span> By the numbers</a>
          <a href="../../vote/index.html"><span>07</span> Vote</a>
        </nav>

        <div class="header-tools">
          <a class="watchlist-shortcut quiz-header-back" href="../index.html" aria-label="Back to the TV 50">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6" /></svg>
            <span class="watchlist-shortcut-label">TV 50</span>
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
        <a class="brand" href="../../index.html" aria-label="The Movie Geeks Guide, home">
          <span class="brand-mark" aria-hidden="true">MGG</span>
          <span class="brand-type">The Movie Geeks <strong>Guide</strong></span>
        </a>
        <nav class="footer-nav" aria-label="Footer navigation">
          <a href="../../index.html#top-ten">Top ten</a>
          <a href="../../index.html#the-list">Full list</a>
          <a href="../../index.html#cinema">In cinemas</a>
          <a href="../../reviews/index.html">Reviews</a>
          <a href="../index.html">TV 50</a>
          <a href="../../games/index.html">Games 25</a>
          <a href="../../vote/index.html">Vote</a>
          <a href="../../index.html#numbers">Numbers</a>
          <a href="../../index.html#about">About</a>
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

const schema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Find your next TV show — The Movie Geeks Guide',
  description:
    'A six-question mood quiz that recommends three shows from The Movie Geeks 50.',
  isPartOf: {
    '@type': 'WebSite',
    name: 'The Movie Geeks Guide',
  },
  about: {
    '@type': 'TVSeries',
    name: 'The Movie Geeks 50',
  },
});

const stepList = quizQuestions
  .map(
    (_, index) =>
      `<li class="quiz-step" data-step="${index}"><span>${String(index + 1).padStart(2, '0')}</span></li>`,
  )
  .join('\n            ');

const profileList = moodProfiles
  .map(
    (profile, index) =>
      `<li><span>${String(index + 1).padStart(2, '0')}</span>${escapeHTML(profile.name)}</li>`,
  )
  .join('\n            ');

const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Find your next TV show — The Movie Geeks Guide</title>
    <meta
      name="description"
      content="Six questions, eight moods and three hand-picked shows from The Movie Geeks 50. Take the TV mood matcher and find your next obsession."
    />
    <meta name="theme-color" content="#0b0b0c" />
    <meta name="color-scheme" content="dark light" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="Find your next TV show — The Movie Geeks Guide" />
    <meta
      property="og:description"
      content="Six questions, eight moods and three hand-picked shows from The Movie Geeks 50."
    />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml" />
    <link rel="preload" href="../../assets/fonts/anton-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="../../assets/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="../../styles.css" />
    <link rel="stylesheet" href="quiz.css" />
    <script>
      document.documentElement.classList.add('js');
    </script>
    <script type="application/ld+json">${schema}</script>
  </head>
  <body class="quiz-page">
    <a class="skip-link" href="#quiz">Skip to the quiz</a>
    <div class="grain" aria-hidden="true"></div>
${header()}

    <main id="main-content">
      <section class="quiz-hero" aria-labelledby="quiz-hero-title">
        <div class="quiz-hero-scanlines" aria-hidden="true"></div>
        <div class="container-wide quiz-hero-inner">
          <div class="quiz-hero-copy">
            <p class="quiz-kicker"><span>The Movie Geeks 50</span> · Mood matcher</p>
            <h1 class="quiz-hero-title" id="quiz-hero-title">Find your<br /><em>next obsession.</em></h1>
            <p class="quiz-hero-lede">
              Six questions. Eight moods. Three hand-picked shows from the TV 50 for wherever
              your head is tonight. No algorithm, no averages — just a mood and a canon.
            </p>
            <div class="quiz-hero-actions">
              <a class="button button-primary" href="#quiz">
                Start the quiz
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
              </a>
              <a class="button button-ghost" href="../index.html">Browse the TV 50</a>
            </div>
            <div class="quiz-hero-foot">
              <span>6 questions</span>
              <span>8 moods</span>
              <span>3 picks each</span>
            </div>
          </div>

          <div class="quiz-hero-art" aria-hidden="true">
            <span class="quiz-hero-onair"><i></i> Signal ready</span>
            <div class="quiz-hero-dial">
              <span>Mood</span>
              <strong>8</strong>
              <span>channels</span>
            </div>
            <ul class="quiz-hero-moods">
            ${profileList}
            </ul>
          </div>
        </div>
      </section>

      <section class="quiz-stage" id="quiz" aria-labelledby="quiz-stage-title">
        <div class="container-wide">
          <header class="quiz-stage-head">
            <div>
              <p class="section-label">01 / The mood matcher</p>
              <h2 class="quiz-stage-title" id="quiz-stage-title">Six questions.<br /><em>One good recommendation.</em></h2>
            </div>
            <p class="quiz-stage-aside">
              Answer honestly. Every choice nudges you toward one of eight moods, and every
              result lands on three shows worth your evening.
            </p>
          </header>

          <div class="quiz-shell">
            <aside class="quiz-rail" aria-label="Quiz progress">
              <p class="quiz-rail-label">Question <span id="quizProgressLabel">01 / 06</span></p>
              <div
                class="quiz-meter"
                id="quizMeter"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="6"
                aria-valuenow="1"
                aria-valuetext="Question 1 of 6"
              >
                <span id="quizProgressBar"></span>
              </div>
              <ol class="quiz-step-list" aria-hidden="true">
            ${stepList}
              </ol>
              <p class="quiz-rail-note">No wrong answers. Except the ones you do not pick.</p>
            </aside>

            <div class="quiz-panel" id="quizPanel">
              <div class="quiz-view quiz-question-view" id="quizQuestionView">
                <p class="quiz-view-label" id="quizQuestionKicker">Question 01</p>
                <h2 class="quiz-question" id="quizQuestionText" tabindex="-1"></h2>
                <div class="quiz-answers" id="quizAnswers"></div>
                <div class="quiz-controls">
                  <button class="quiz-control" type="button" id="quizBack" disabled>
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6" /></svg>
                    Back
                  </button>
                  <button class="quiz-control" type="button" id="quizRestart">Start over</button>
                </div>
              </div>

              <div class="quiz-view quiz-result" id="quizResult" hidden></div>
              <p class="quiz-sr" id="quizStatus" role="status" aria-live="polite"></p>
            </div>
          </div>
        </div>
      </section>

      <section class="quiz-note" aria-labelledby="quiz-note-title">
        <div class="container-wide">
          <div class="quiz-note-head">
            <p class="section-label">02 / How it works</p>
            <h2 id="quiz-note-title">No wrong answers.<br /><em>Just the right next episode.</em></h2>
          </div>
          <div class="quiz-note-grid">
            <article>
              <span>01</span>
              <h3>Answer for tonight</h3>
              <p>Pick the answer that sounds like the evening you actually want, not the one you think you should want.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Meet your mood</h3>
              <p>Each answer nudges you toward one of eight profiles. The strongest signal wins; the final answer settles a tie.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Press play</h3>
              <p>Every result recommends three shows from the TV 50, each linked straight to its full entry in the canon.</p>
            </article>
          </div>
        </div>
      </section>
    </main>

${footer()}

    <script type="application/json" id="quizData">${quizJSON}</script>
    <script src="quiz.js"></script>
  </body>
</html>
`;

await fs.mkdir(quizDir, { recursive: true });
await fs.writeFile(path.join(quizDir, 'index.html'), page);

console.log(
  `Built the TV mood quiz: ${quizQuestions.length} questions, ${moodProfiles.length} profiles, ${pickedRanks.size} unique shows.`,
);

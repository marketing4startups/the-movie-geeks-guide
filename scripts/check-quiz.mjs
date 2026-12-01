import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const quizPage = path.join(root, 'tv/quiz/index.html');
const quizScript = path.join(root, 'tv/quiz/quiz.js');
const quizStyles = path.join(root, 'tv/quiz/quiz.css');

const failures = [];
const fail = (message) => failures.push(message);
const check = (condition, message) => {
  if (!condition) fail(message);
};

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
const { moodProfiles, quizQuestions } = await import('../data/tv-quiz.js');
const showByRank = new Map(shows.map((show) => [show.rank, show]));
const profileIDs = new Set(moodProfiles.map((profile) => profile.id));

check(shows.length === 50, `Expected 50 TV shows, found ${shows.length}`);
check(moodProfiles.length === 8, `Expected 8 mood profiles, found ${moodProfiles.length}`);
check(quizQuestions.length === 6, `Expected 6 quiz questions, found ${quizQuestions.length}`);
check(profileIDs.size === 8, 'Mood profile IDs are not unique');

const pickedRanks = new Set();
for (const profile of moodProfiles) {
  check(Boolean(profile.name && profile.line && profile.description), `Profile ${profile.id}: incomplete copy`);
  check(profile.picks?.length === 3, `Profile ${profile.id}: expected 3 curated picks`);
  for (const pick of profile.picks || []) {
    check(showByRank.has(pick.rank), `Profile ${profile.id}: rank ${pick.rank} is not in the TV 50`);
    check(Boolean(pick.why), `Profile ${profile.id}: rank ${pick.rank} has no explanation`);
    check(!pickedRanks.has(pick.rank), `TV rank ${pick.rank} is picked by more than one mood`);
    pickedRanks.add(pick.rank);
  }
}

for (const question of quizQuestions) {
  check(Boolean(question.prompt), 'A quiz question has no prompt');
  check(question.answers?.length === 4, `Question "${question.prompt}" does not have 4 answers`);
  for (const answer of question.answers || []) {
    check(Boolean(answer.text), `Question "${question.prompt}" has an empty answer`);
    check(profileIDs.has(answer.primary), `Question "${question.prompt}" has an unknown primary mood`);
    check(profileIDs.has(answer.secondary), `Question "${question.prompt}" has an unknown secondary mood`);
    check(answer.primary !== answer.secondary, `Question "${question.prompt}" uses the same mood twice`);
  }
}

check(pickedRanks.size === 24, `Expected 24 unique curated picks, found ${pickedRanks.size}`);

let html = '';
try {
  html = await fs.readFile(quizPage, 'utf8');
} catch {
  fail('tv/quiz/index.html is missing — run node scripts/build-tv-quiz.mjs');
}

let clientData = null;
if (html) {
  check(
    html.includes('<title>Find your next TV show — The Movie Geeks Guide</title>'),
    'Quiz page title is wrong',
  );
  check(html.includes('content="Six questions, eight moods'), 'Quiz meta description is missing');
  check(html.includes('class="quiz-page"'), 'Quiz page body class is missing');
  check(html.includes('id="quizData"'), 'Quiz data block is missing');
  check(html.includes('id="quizPanel"'), 'Quiz panel is missing');
  check(html.includes('id="quizAnswers"'), 'Quiz answer container is missing');
  check(html.includes('id="quizResult"'), 'Quiz result container is missing');
  check(html.includes('id="quizMeter"'), 'Quiz progress meter is missing');
  check(html.includes('id="quizBack"'), 'Quiz back control is missing');
  check(html.includes('id="quizRestart"'), 'Quiz restart control is missing');
  check(html.includes('href="quiz.css"'), 'Quiz page does not load quiz.css');
  check(html.includes('src="quiz.js"'), 'Quiz page does not load quiz.js');
  check(
    /<a href="\.\.\/index.html" class="is-active" aria-current="true"><span>04<\/span> TV 50<\/a>/.test(html),
    'Quiz nav does not keep TV 50 active at position 04',
  );
  check(
    html.includes('<span class="brand-mark" aria-hidden="true">MGG</span>'),
    'Quiz header does not use the MGG brand mark',
  );
  check(html.includes('The Movie Geeks <strong>Guide</strong>'), 'Quiz branding is not The Movie Geeks Guide');
  check(!/Empire/i.test(html), 'Quiz page still contains an Empire reference');
  check(html.includes('application/ld+json'), 'Quiz page JSON-LD is missing');
  check(html.includes('href="../index.html#show-') === false, 'Quiz page should not hard-code show links in the shell');
  check(html.includes('class="quiz-hero-moods"'), 'Quiz hero mood list is missing');
  check(html.includes('class="quiz-note-grid"'), 'Quiz how-it-works section is missing');

  const dataMatch = html.match(
    /<script type="application\/json" id="quizData">([\s\S]*?)<\/script>/,
  );
  if (!dataMatch) {
    fail('Quiz data block is empty');
  } else {
    try {
      clientData = JSON.parse(dataMatch[1]);
      check(clientData.profiles?.length === 8, 'Quiz data does not contain 8 profiles');
      check(clientData.questions?.length === 6, 'Quiz data does not contain 6 questions');
      check(
        clientData.profiles.every((profile) => profile.picks?.length === 3),
        'Quiz data profiles do not all contain 3 picks',
      );
      check(
        clientData.questions.every((question) => question.answers?.length === 4),
        'Quiz data questions do not all contain 4 answers',
      );

      for (const profile of clientData.profiles || []) {
        const source = moodProfiles.find((entry) => entry.id === profile.id);
        check(Boolean(source), `Quiz data contains an unknown profile: ${profile.id}`);
        for (const pick of profile.picks || []) {
          const show = showByRank.get(pick.rank);
          check(Boolean(show), `Quiz data pick ${pick.rank} is not in the TV 50`);
          check(pick.title === show?.title, `Quiz data pick ${pick.rank} has the wrong title`);
          check(pick.years === show?.years, `Quiz data pick ${pick.rank} has the wrong years`);
        }
      }
    } catch {
      fail('Quiz data block is not valid JSON');
    }
  }

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!schemaMatch) {
    fail('Quiz JSON-LD is missing');
  } else {
    try {
      const schema = JSON.parse(schemaMatch[1]);
      check(schema['@type'] === 'WebPage', 'Quiz JSON-LD type is not WebPage');
      check(schema.isPartOf?.name === 'The Movie Geeks Guide', 'Quiz JSON-LD site name is wrong');
    } catch {
      fail('Quiz JSON-LD is not valid JSON');
    }
  }

  const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  await Promise.all(urls.map((url) => assertLocalFile(quizPage, url)));
}

let css = '';
let js = '';
try {
  css = await fs.readFile(quizStyles, 'utf8');
} catch {
  fail('tv/quiz/quiz.css is missing');
}
try {
  js = await fs.readFile(quizScript, 'utf8');
} catch {
  fail('tv/quiz/quiz.js is missing');
}

if (css) {
  check(css.length > 4000, 'tv/quiz/quiz.css is unexpectedly small');
  check(css.includes('.quiz-answer'), 'Quiz CSS does not style the answers');
  check(css.includes('.quiz-result'), 'Quiz CSS does not style the result');
  check(css.includes('.quiz-step.is-current'), 'Quiz CSS does not style progress steps');
  check(css.includes('@media (max-width: 700px)'), 'Quiz CSS is missing the mobile breakpoint');
  check(!/Empire/i.test(css), 'Quiz CSS still contains an Empire reference');
}

if (js) {
  check(js.includes('scoreAnswers'), 'Quiz JS does not score answers');
  check(js.includes('primary') && js.includes('secondary'), 'Quiz JS does not use primary/secondary weights');
  check(js.includes('URLSearchParams'), 'Quiz JS does not read shared mood URLs');
  check(js.includes("searchParams.set('mood'"), 'Quiz JS does not write shareable mood URLs');
  check(js.includes('#show-'), 'Quiz JS does not deep-link picks into the TV 50');
  check(js.includes('navigator.clipboard') || js.includes('execCommand'), 'Quiz JS has no share/copy support');
  check(js.includes('escapeHTML'), 'Quiz JS does not escape injected copy');
  check(!/Empire/i.test(js), 'Quiz JS still contains an Empire reference');

  try {
    execFileSync(process.execPath, ['--check', quizScript], { stdio: 'pipe' });
  } catch (error) {
    fail(`tv/quiz/quiz.js has a syntax error — ${error.message}`);
  }
}

const tvHtml = await fs.readFile(path.join(root, 'tv/index.html'), 'utf8').catch(() => '');
for (const profile of clientData?.profiles || []) {
  for (const pick of profile.picks || []) {
    const rank = String(pick.rank).padStart(2, '0');
    if (!tvHtml.includes(`id="show-${rank}"`)) {
      fail(`TV page is missing the deep-link target for ${pick.title} (#show-${rank})`);
    }
  }
}

if (failures.length) {
  console.error(`Quiz check failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    'Quiz check passed: 6 questions, 8 moods, 24 curated picks, shared URLs and local links valid.',
  );
}

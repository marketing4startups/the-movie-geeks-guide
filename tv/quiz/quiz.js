/* The Movie Geeks Guide: TV mood matcher. */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mainNav = $('#mainNav');

  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 20);
  };

  updateHeader();
  window.addEventListener(
    'scroll',
    () => {
      window.requestAnimationFrame(updateHeader);
    },
    { passive: true },
  );

  function closeMenu() {
    document.body.classList.remove('menu-open');
    if (!menuToggle) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    const label = $('.menu-label', menuToggle);
    if (label) label.textContent = 'Menu';
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const open = !document.body.classList.contains('menu-open');
      document.body.classList.toggle('menu-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      const label = $('.menu-label', menuToggle);
      if (label) label.textContent = open ? 'Close' : 'Menu';
      if (open) {
        const firstLink = mainNav.querySelector('a');
        window.setTimeout(() => firstLink?.focus({ preventScroll: true }), 200);
      }
    });

    $$('a', mainNav).forEach((link) => link.addEventListener('click', closeMenu));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
        closeMenu();
        menuToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  $$('[data-back-to-top]').forEach((button) => {
    button.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  const dataElement = $('#quizData');
  if (!dataElement) return;

  let data;
  try {
    data = JSON.parse(dataElement.textContent || '{}');
  } catch {
    data = null;
  }

  const questions = Array.isArray(data?.questions) ? data.questions : [];
  const profiles = Array.isArray(data?.profiles) ? data.profiles : [];
  const profileByID = new Map(profiles.map((profile) => [profile.id, profile]));
  const profileOrder = new Map(profiles.map((profile, index) => [profile.id, index]));

  const questionView = $('#quizQuestionView');
  const resultView = $('#quizResult');
  const questionText = $('#quizQuestionText');
  const questionKicker = $('#quizQuestionKicker');
  const answers = $('#quizAnswers');
  const backButton = $('#quizBack');
  const restartButton = $('#quizRestart');
  const helper = $('#quizHelp');
  const status = $('#quizStatus');
  const progressLabel = $('#quizProgressLabel');
  const progressMeter = $('#quizMeter');
  const progressBar = $('#quizProgressBar');
  const steps = $$('.quiz-step');
  const stage = $('#quiz');

  if (!questions.length || !profiles.length || !questionView || !resultView) return;

  const state = {
    index: 0,
    answers: [],
    locked: false,
    timer: 0,
    mode: 'quiz',
  };

  const pad = (value) => String(value).padStart(2, '0');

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

  const answerMark =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>';
  const shareMark =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" /><path d="M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4" /></svg>';

  function setProgress(current, total, phase) {
    const ratio = Math.max(0, Math.min(1, current / total));
    if (progressBar) progressBar.style.width = `${ratio * 100}%`;
    if (progressMeter) {
      progressMeter.setAttribute('aria-valuenow', String(current));
      progressMeter.setAttribute('aria-valuetext', phase);
    }
    if (progressLabel) {
      progressLabel.textContent =
        current === total && phase.toLowerCase().includes('result')
          ? 'Complete'
          : `${pad(current)} / ${pad(total)}`;
    }
    steps.forEach((step, index) => {
      step.classList.toggle('is-current', phase === 'question' && index === state.index);
      step.classList.toggle('is-done', index < current);
    });
  }

  function renderQuestion() {
    state.locked = false;
    window.clearTimeout(state.timer);

    const question = questions[state.index];
    if (!question) return;

    questionKicker.textContent = `Question ${pad(state.index + 1)}`;
    questionText.textContent = question.prompt;
    backButton.disabled = state.index === 0;

    answers.innerHTML = question.answers
      .map(
        (answer, index) => `
          <button class="quiz-answer" type="button" data-answer="${index}">
            <span class="quiz-answer-number" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
            <span class="quiz-answer-text">${escapeHTML(answer.text)}</span>
            <span class="quiz-answer-arrow" aria-hidden="true">${answerMark}</span>
          </button>`,
      )
      .join('');

    setProgress(state.index, questions.length, 'question');
    if (status) status.textContent = `Question ${state.index + 1} of ${questions.length}. ${question.prompt}`;

    questionText.focus({ preventScroll: true });
  }

  function chooseAnswer(answerIndex) {
    if (state.locked || state.mode === 'result') return;

    const question = questions[state.index];
    const answer = question?.answers[answerIndex];
    if (!answer) return;

    state.locked = true;
    state.answers = state.answers.slice(0, state.index);
    state.answers[state.index] = answer;

    const button = answers.querySelector(`[data-answer="${answerIndex}"]`);
    button?.classList.add('is-picked');

    setProgress(state.index + 1, questions.length, 'question');
    if (status) status.textContent = `Answer ${answerIndex + 1} selected.`;

    state.timer = window.setTimeout(
      () => {
        state.locked = false;
        if (state.index >= questions.length - 1) {
          showResult(scoreAnswers(), false);
          return;
        }
        state.index += 1;
        renderQuestion();
      },
      reduceMotion ? 80 : 260,
    );
  }

  function scoreAnswers() {
    const scores = new Map(profiles.map((profile) => [profile.id, 0]));

    for (const answer of state.answers) {
      if (!answer) continue;
      scores.set(answer.primary, (scores.get(answer.primary) || 0) + 2);
      scores.set(answer.secondary, (scores.get(answer.secondary) || 0) + 1);
    }

    const finalAnswer = state.answers.at(-1);
    const best = [...scores.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (finalAnswer?.primary === a[0]) return -1;
      if (finalAnswer?.primary === b[0]) return 1;
      return (profileOrder.get(a[0]) ?? 99) - (profileOrder.get(b[0]) ?? 99);
    })[0];

    return profileByID.get(best?.[0]) || profiles[0];
  }

  function resultMarkup(profile, shared) {
    const picks = profile.picks
      .map(
        (pick) => `
          <li class="quiz-pick">
            <span class="quiz-pick-rank">No. ${pad(pick.rank)}</span>
            <div class="quiz-pick-main">
              <h3 class="quiz-pick-title">
                <a href="../index.html#show-${pad(pick.rank)}">${escapeHTML(pick.title)}</a>
              </h3>
              <p class="quiz-pick-meta">${escapeHTML(pick.years)} <span aria-hidden="true">/</span> ${escapeHTML(pick.network)}</p>
              <p class="quiz-pick-why">${escapeHTML(pick.why)}</p>
            </div>
            <a
              class="quiz-pick-link"
              href="../index.html#show-${pad(pick.rank)}"
              aria-label="Read the entry for ${escapeHTML(pick.title)} in the TV 50"
            >
              ${answerMark}
            </a>
          </li>`,
      )
      .join('');

    return `
      <header class="quiz-result-head">
        <div>
          <p class="quiz-view-label">${shared ? 'Shared result' : 'Your mood'} / ${escapeHTML(profile.number)}</p>
          <p class="quiz-result-number" aria-hidden="true">${escapeHTML(profile.number)}</p>
          <h2 class="quiz-result-title" id="quizResultTitle" tabindex="-1">${escapeHTML(profile.name)}</h2>
          <p class="quiz-result-line">${escapeHTML(profile.line)}</p>
        </div>
        <p class="quiz-result-description">${escapeHTML(profile.description)}</p>
      </header>
      <div class="quiz-result-picks">
        <p class="section-label">Three shows for this mood</p>
        <ol class="quiz-pick-list">${picks}</ol>
      </div>
      <div class="quiz-result-actions">
        <button class="quiz-share" type="button" data-share-result>
          ${shareMark}
          Copy result link
        </button>
        <button class="quiz-restart-result" type="button" data-restart-result>Start over</button>
        <a class="button quiz-result-browse" href="../index.html">
          All 50 shows
          ${answerMark}
        </a>
        <p class="quiz-share-status" id="quizShareStatus" role="status" aria-live="polite"></p>
      </div>`;
  }

  function updateURL(profile) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    if (profile) url.searchParams.set('mood', profile.id);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }

  function setResultStatus(profile, shared) {
    if (!status) return;
    status.textContent = shared
      ? `Shared result: ${profile.name}. Three recommendations from the TV 50.`
      : `Your mood is ${profile.name}. Three recommendations from the TV 50.`;
  }

  function showResult(profile, shared) {
    state.mode = 'result';
    resultView.innerHTML = resultMarkup(profile, shared);
    resultView.hidden = false;
    questionView.hidden = true;
    profile.number = profile.number || pad(profiles.indexOf(profile) + 1);

    setProgress(questions.length, questions.length, 'result');
    steps.forEach((step) => step.classList.add('is-done'));
    steps.forEach((step) => step.classList.remove('is-current'));
    updateURL(profile);
    setResultStatus(profile, shared);

    const title = $('#quizResultTitle', resultView);
    title?.focus({ preventScroll: true });

    if (!shared) {
      window.setTimeout(() => {
        resultView.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }, 60);
    }
  }

  function restart() {
    state.index = 0;
    state.answers = [];
    state.locked = false;
    state.mode = 'quiz';
    window.clearTimeout(state.timer);
    resultView.hidden = true;
    resultView.innerHTML = '';
    questionView.hidden = false;
    updateURL(null);
    if (status) status.textContent = 'Quiz restarted.';
    renderQuestion();
    questionText.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      /* Fall back to a temporary selection. */
    }

    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '-1000px';
    document.body.append(field);
    field.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    field.remove();
    return copied;
  }

  answers.addEventListener('click', (event) => {
    const button = event.target.closest('[data-answer]');
    if (!button) return;
    chooseAnswer(Number(button.dataset.answer));
  });

  backButton?.addEventListener('click', () => {
    if (state.index === 0 || state.locked) return;
    state.index -= 1;
    state.answers = state.answers.slice(0, state.index);
    renderQuestion();
  });

  restartButton?.addEventListener('click', restart);

  resultView.addEventListener('click', async (event) => {
    const shareButton = event.target.closest('[data-share-result]');
    if (shareButton) {
      const copied = await copyText(window.location.href);
      const shareStatus = $('#quizShareStatus', resultView);
      if (shareStatus) {
        shareStatus.textContent = copied
          ? 'Link copied. Send it to someone with better taste.'
          : 'Copy failed. Use the address bar to share this result.';
      }
      return;
    }

    if (event.target.closest('[data-restart-result]')) restart();
  });

  const params = new URLSearchParams(window.location.search);
  const sharedMood = params.get('mood');
  const sharedProfile = sharedMood ? profileByID.get(sharedMood) : null;

  if (sharedProfile) {
    showResult(sharedProfile, true);
  } else {
    renderQuestion();
  }

  window.addEventListener('popstate', () => {
    const nextMood = new URLSearchParams(window.location.search).get('mood');
    const nextProfile = nextMood ? profileByID.get(nextMood) : null;
    if (nextProfile) {
      showResult(nextProfile, true);
    } else if (state.mode === 'result') {
      restart();
    }
  });
})();

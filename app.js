/* global MGG_FILMS */
import { MAX_BALLOT_SIZE, normalizeBallot, sortFilmsByBallot } from './data/ballot.js';

(() => {
  'use strict';

  const films = Array.isArray(window.MGG_FILMS) ? window.MGG_FILMS : [];
  const filmByRank = new Map(films.map((film) => [film.rank, film]));
  const WATCHLIST_KEY = 'moviegeeks.watchlist.v1';
  const VIEW_KEY = 'moviegeeks.view.v1';
  const BALLOT_KEY = 'moviegeeks.ballot.v1';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const state = {
    query: '',
    decade: 'all',
    genre: 'all',
    sort: 'asc',
    watchlistOnly: false,
    view: 'grid',
    activeFilm: null,
  };

  let watchlist = loadWatchlist();
  let ballotLoadFailed = false;
  let savedBallot = loadBallot();
  let ballotDraft = [...savedBallot];
  let ballotNotice = '';
  let toastTimer = 0;
  let lastFocus = null;

  const el = {
    header: $('#siteHeader'),
    menuToggle: $('#menuToggle'),
    mainNav: $('#mainNav'),
    ticker: $('#tickerTrack'),
    topTen: $('#topTenTrack'),
    topPrev: $('#topPrev'),
    topNext: $('#topNext'),
    filmGrid: $('#filmGrid'),
    search: $('#filmSearch'),
    searchClear: $('#searchClear'),
    decadeFilters: $('#decadeFilters'),
    genreFilter: $('#genreFilter'),
    sortToggle: $('#sortToggle'),
    resultsCount: $('#resultsCount'),
    resetFilters: $('#resetFilters'),
    emptyState: $('#emptyState'),
    chart: $('#decadeChart'),
    dialog: $('#filmDialog'),
    dialogClose: $('#dialogClose'),
    dialogImage: $('#dialogImage'),
    dialogRank: $('#dialogRank'),
    dialogTitle: $('#dialogTitle'),
    dialogYear: $('#dialogYear'),
    dialogDirector: $('#dialogDirector'),
    dialogNote: $('#dialogNote'),
    dialogGenres: $('#dialogGenres'),
    dialogDirectorDetail: $('#dialogDirectorDetail'),
    dialogCast: $('#dialogCast'),
    dialogSource: $('#dialogSource'),
    dialogReview: $('#dialogReview'),
    dialogSave: $('#dialogSave'),
    dialogPrev: $('#dialogPrev'),
    dialogNext: $('#dialogNext'),
    dialogPosition: $('#dialogPosition'),
    dialogScroll: $('.dialog-scroll'),
    prevTitle: $('#prevTitle'),
    nextTitle: $('#nextTitle'),
    toast: $('#toast'),
    footerYear: $('#footerYear'),
    ballotCount: $('#ballotCount'),
    ballotList: $('#ballotList'),
    ballotEmpty: $('#ballotEmpty'),
    ballotSave: $('#ballotSave'),
    ballotWithdraw: $('#ballotWithdraw'),
    ballotStatus: $('#ballotStatus'),
    ballotAddForm: $('#ballotAddForm'),
    ballotFilmSearch: $('#ballotFilmSearch'),
    ballotFilmOptions: $('#ballotFilmOptions'),
    ballotAddButton: $('#ballotAddButton'),
    ballotAddHint: $('#ballotAddHint'),
  };

  const pad = (number, length = 3) => String(number).padStart(length, '0');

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

  const iconArrow =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>';
  const iconBookmark =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6.5 4.5h11v15L12 16l-5.5 3.5v-15Z" /></svg>';

  const ballotFilmByLabel = new Map();
  const ballotFilmTitleCounts = new Map();
  films.forEach((film) => {
    const label = `${film.title} (${film.year})`;
    ballotFilmByLabel.set(normalize(label), film);
    const title = normalize(film.title);
    ballotFilmTitleCounts.set(title, (ballotFilmTitleCounts.get(title) || 0) + 1);
    if (ballotFilmTitleCounts.get(title) === 1) ballotFilmByLabel.set(title, film);
    else ballotFilmByLabel.delete(title);
  });

  function loadWatchlist() {
    try {
      const saved = JSON.parse(localStorage.getItem(WATCHLIST_KEY) || '[]');
      return new Set(
        Array.isArray(saved)
          ? saved.map(Number).filter((rank) => Number.isFinite(rank) && filmByRank.has(rank))
          : [],
      );
    } catch {
      return new Set();
    }
  }

  function saveWatchlist() {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify([...watchlist].sort((a, b) => a - b)));
    } catch {
      /* Storage may be unavailable; the session still works. */
    }
  }

  function loadBallot() {
    try {
      const saved = JSON.parse(localStorage.getItem(BALLOT_KEY) || '[]');
      return normalizeBallot(saved, new Set(filmByRank.keys()));
    } catch {
      ballotLoadFailed = true;
      return [];
    }
  }

  function loadView() {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  }

  function saveView() {
    try {
      localStorage.setItem(VIEW_KEY, state.view);
    } catch {
      /* noop */
    }
  }

  function buildTicker() {
    const group = document.createElement('div');
    group.className = 'ticker-group';
    group.innerHTML = films
      .slice(0, 12)
      .map(
        (film) => `
          <span class="ticker-item">
            <small>${pad(film.rank)}</small>
            ${escapeHTML(film.title)}
            <span class="ticker-star" aria-hidden="true">✦</span>
          </span>`,
      )
      .join('');

    const fragment = document.createDocumentFragment();
    fragment.append(group.cloneNode(true), group);
    el.ticker.replaceChildren(fragment);
  }

  function buildBallotFilmOptions() {
    el.ballotFilmOptions.innerHTML = films
      .map((film) => `<option value="${escapeHTML(film.title)} (${film.year})"></option>`)
      .join('');
  }

  function buildTopTen() {
    const markup = films
      .slice(0, 10)
      .map(
        (film, index) => `
          <article class="top-card" data-rank="${film.rank}">
            <div class="top-card-media">
              <img
                src="${escapeHTML(film.image)}"
                alt="Still from ${escapeHTML(film.title)} (${film.year})"
                loading="${index < 3 ? 'eager' : 'lazy'}"
                decoding="async"
              />
              <span class="top-card-rank" aria-hidden="true">${pad(film.rank, 2)}</span>
              <span class="top-card-badge">No. ${pad(film.rank, 2)}</span>
              <button
                class="top-card-save"
                type="button"
                data-save="${film.rank}"
                aria-pressed="false"
                aria-label="Save ${escapeHTML(film.title)} to my watchlist"
              >
                ${iconBookmark}
              </button>
            </div>
            <div class="top-card-body">
              <p class="top-card-meta">
                <span>${film.year}</span>
                <span>${film.genres.map(escapeHTML).join(' / ')}</span>
              </p>
              <h3 class="top-card-title">${escapeHTML(film.title)}</h3>
              <p class="top-card-note">${escapeHTML(film.note)}</p>
              <div class="top-card-foot">
                <span class="top-card-director">Directed by<br />${escapeHTML(film.director)}</span>
                <button
                  class="top-card-ballot"
                  type="button"
                  data-ballot-toggle="${film.rank}"
                  aria-pressed="false"
                  aria-label="Add ${escapeHTML(film.title)} to your Top 10 ballot"
                >Add to my Top 10</button>
                <span class="top-card-direction" aria-hidden="true">${iconArrow}</span>
              </div>
            </div>
            <button
              class="top-card-hit"
              type="button"
              data-open-film="${film.rank}"
              aria-label="Open details for ${escapeHTML(film.title)} (${film.year})"
            ></button>
          </article>`,
      )
      .join('');

    el.topTen.innerHTML = markup;
    updateTopButtons();
  }

  function ballotButtonMarkup(film) {
    return `<button class="film-card-ballot" type="button" data-ballot-toggle="${film.rank}" aria-pressed="false" aria-label="Add ${escapeHTML(film.title)} to your Top 10 ballot">Add to my Top 10</button>`;
  }

  function buildDecadeFilters() {
    const decades = [...new Set(films.map((film) => film.decade))].sort((a, b) => parseInt(b) - parseInt(a));
    const markup = [
      `<button class="filter-chip" type="button" data-decade="all" aria-pressed="true">All</button>`,
      ...decades.map(
        (decade) =>
          `<button class="filter-chip" type="button" data-decade="${decade}" aria-pressed="false">${decade}</button>`,
      ),
      `<button class="filter-chip" type="button" data-decade="saved" data-saved-filter aria-pressed="false">My list <span data-saved-count>0</span></button>`,
    ].join('');

    el.decadeFilters.innerHTML = markup;

    el.decadeFilters.addEventListener('click', (event) => {
      const button = event.target.closest('[data-decade]');
      if (!button) return;
      const value = button.dataset.decade;

      if (value === 'saved') {
        state.watchlistOnly = !state.watchlistOnly;
        if (state.watchlistOnly) {
          state.query = '';
          state.decade = 'all';
          state.genre = 'all';
          el.search.value = '';
          el.genreFilter.value = 'all';
        }
      } else {
        state.watchlistOnly = false;
        state.decade = value;
      }

      syncFilterControls();
      renderFilms();
    });
  }

  function buildGenreFilter() {
    const genres = [...new Set(films.flatMap((film) => film.genres))].sort((a, b) =>
      a.localeCompare(b, 'en'),
    );

    for (const genre of genres) {
      const option = document.createElement('option');
      option.value = genre;
      option.textContent = genre;
      el.genreFilter.append(option);
    }
  }

  function syncFilterControls() {
    $$('[data-decade]', el.decadeFilters).forEach((button) => {
      const value = button.dataset.decade;
      const pressed = value === 'saved' ? state.watchlistOnly : state.decade === value && !state.watchlistOnly;
      button.setAttribute('aria-pressed', String(pressed));
    });

    el.genreFilter.value = state.genre;
    el.sortToggle.classList.toggle('is-desc', state.sort === 'desc');
    el.sortToggle.setAttribute(
      'aria-label',
      state.sort === 'asc' ? 'Sort by rank, descending' : 'Sort by rank, ascending',
    );
    el.searchClear.hidden = !state.query;
  }

  function getFilteredFilms() {
    const query = normalize(state.query.trim());
    const terms = query.split(/\s+/).filter(Boolean);

    const filtered = films.filter((film) => {
      if (state.watchlistOnly && !watchlist.has(film.rank)) return false;
      if (state.decade !== 'all' && film.decade !== state.decade) return false;
      if (state.genre !== 'all' && !film.genres.includes(state.genre)) return false;
      if (!terms.length) return true;

      const haystack = normalize(
        [film.title, film.year, film.director, ...film.cast, ...film.genres].join(' '),
      );
      return terms.every((term) => haystack.includes(term));
    });

    return sortFilmsByBallot(filtered, savedBallot, state.sort);
  }

  function filmCardMarkup(film, index) {
    const saved = watchlist.has(film.rank);
    const ballotPosition = savedBallot.indexOf(film.rank);

    return `
      <article class="film-card is-new" data-rank="${film.rank}" style="--card-index: ${Math.min(index, 12)}">
        <div class="film-card-visual">
          <img
            src="${escapeHTML(film.image)}"
            alt="Still from ${escapeHTML(film.title)} (${film.year})"
            loading="lazy"
            decoding="async"
          />
          <span class="film-card-rank" aria-hidden="true">${pad(film.rank)}</span>
          ${ballotPosition >= 0 ? `<span class="film-card-ballot-rank">Your #${pad(ballotPosition + 1, 2)}</span>` : ''}
          <span class="film-card-view" aria-hidden="true">View film ${iconArrow}</span>
          <button
            class="film-card-save"
            type="button"
            data-save="${film.rank}"
            aria-pressed="${saved}"
            aria-label="${saved ? 'Remove' : 'Save'} ${escapeHTML(film.title)} ${saved ? 'from' : 'to'} my watchlist"
          >
            ${iconBookmark}
          </button>
        </div>
        <div class="film-card-body">
          <div class="film-card-header">
            <h3 class="film-card-title">${escapeHTML(film.title)}</h3>
            <span class="film-card-year">${film.year}</span>
          </div>
          <p class="film-card-meta">
            <span>Dir. ${escapeHTML(film.director)}</span>
          </p>
          <div class="film-card-genres">
            ${film.genres.map((genre) => `<span class="genre-tag">${escapeHTML(genre)}</span>`).join('')}
          </div>
        </div>
        <button
          class="film-card-list-save"
          type="button"
          data-save="${film.rank}"
          aria-pressed="${saved}"
          aria-label="${saved ? 'Remove' : 'Save'} ${escapeHTML(film.title)} ${saved ? 'from' : 'to'} my watchlist"
        >
          ${iconBookmark}
          <span>${saved ? 'Saved' : 'Save'}</span>
        </button>
        ${ballotButtonMarkup(film)}
        <button
          class="film-card-hit"
          type="button"
          data-open-film="${film.rank}"
          aria-label="Open details for ${escapeHTML(film.title)} (${film.year})"
        ></button>
      </article>`;
  }

  function renderFilms({ announce = false } = {}) {
    const filtered = getFilteredFilms();
    const fragment = document.createDocumentFragment();
    const holder = document.createElement('div');
    holder.innerHTML = filtered.map((film, index) => filmCardMarkup(film, index)).join('');
    fragment.append(...holder.children);
    el.filmGrid.replaceChildren(fragment);

    const activeFilters = Boolean(
      state.query || state.decade !== 'all' || state.genre !== 'all' || state.watchlistOnly,
    );
    el.resetFilters.hidden = !activeFilters;
    el.emptyState.hidden = filtered.length > 0;
    el.filmGrid.hidden = filtered.length === 0;

    if (filtered.length) {
      const label =
        filtered.length === films.length
          ? `Showing all ${films.length} films`
          : `Showing ${filtered.length} of ${films.length} films`;
      const listLabel = state.watchlistOnly ? `${label} · My watchlist` : label;
      el.resultsCount.textContent = savedBallot.length ? `${listLabel} · Your Top 10 first (this device)` : listLabel;
    } else {
      el.resultsCount.textContent = 'No films found';
    }

    if (!filtered.length) {
      const emptyKicker = $('.empty-kicker', el.emptyState);
      const emptyTitle = $('h3', el.emptyState);
      const emptyCopy = $('p:not(.empty-kicker)', el.emptyState);
      if (state.watchlistOnly && watchlist.size === 0) {
        emptyKicker.textContent = 'Your watchlist is empty';
        emptyTitle.textContent = 'Start with a classic.';
        emptyCopy.textContent =
          'Tap the bookmark on any film to build a list of the ones you need to see next.';
      } else {
        emptyKicker.textContent = 'No films found';
        emptyTitle.textContent = 'Try a different angle.';
        emptyCopy.textContent =
          'No titles match those filters. Reset the search or explore the whole list.';
      }
    }

    updateWatchlistUI();
    updateBallotUI();
    el.filmGrid.classList.toggle('is-list', state.view === 'list');
    if (announce) {
      el.resultsCount.setAttribute('aria-live', 'polite');
    }
  }

  function updateWatchlistUI() {
    $$('[data-watch-count]').forEach((badge) => {
      badge.textContent = String(watchlist.size);
      badge.dataset.empty = String(watchlist.size === 0);
    });

    const savedCount = $('[data-saved-count]', el.decadeFilters);
    if (savedCount) savedCount.textContent = String(watchlist.size);

    $$('[data-save]').forEach((button) => {
      const rank = Number(button.dataset.save);
      const film = filmByRank.get(rank);
      const saved = watchlist.has(rank);
      button.setAttribute('aria-pressed', String(saved));
      if (film) {
        button.setAttribute(
          'aria-label',
          `${saved ? 'Remove' : 'Save'} ${film.title} ${saved ? 'from' : 'to'} my watchlist`,
        );
      }
      const listLabel = button.querySelector('span');
      if (listLabel) listLabel.textContent = saved ? 'Saved' : 'Save';
    });

    if (state.activeFilm) {
      const saved = watchlist.has(state.activeFilm.rank);
      el.dialogSave.classList.toggle('is-saved', saved);
      el.dialogSave.setAttribute('aria-pressed', String(saved));
      $('span', el.dialogSave).textContent = saved ? 'Saved to my list' : 'Save to my list';
    }
  }

  function toggleWatchlist(rank) {
    const film = filmByRank.get(rank);
    if (!film) return;

    if (watchlist.has(rank)) {
      watchlist.delete(rank);
      showToast(`Removed ${film.title} from your watchlist`);
    } else {
      watchlist.add(rank);
      showToast(`${film.title} saved to your watchlist`);
    }

    saveWatchlist();
    updateWatchlistUI();
    if (state.watchlistOnly) renderFilms();
  }

  function renderBallot() {
    const markup = ballotDraft
      .map((rank, index) => {
        const film = filmByRank.get(rank);
        if (!film) return '';
        return `
          <li class="ballot-item">
            <span class="ballot-position">${pad(index + 1, 2)}</span>
            <span class="ballot-film-title" data-ballot-title="${rank}" tabindex="-1">${escapeHTML(film.title)} <small>${film.year}</small></span>
            <div class="ballot-item-actions">
              <button type="button" data-ballot-move="-1" data-ballot-rank="${rank}" aria-label="Move ${escapeHTML(film.title)} up" ${index === 0 ? 'disabled' : ''}>Move up</button>
              <button type="button" data-ballot-move="1" data-ballot-rank="${rank}" aria-label="Move ${escapeHTML(film.title)} down" ${index === ballotDraft.length - 1 ? 'disabled' : ''}>Move down</button>
              <button type="button" data-ballot-remove="${rank}" aria-label="Remove ${escapeHTML(film.title)} from your ballot">Remove</button>
            </div>
          </li>`;
      })
      .join('');

    el.ballotList.innerHTML = markup;
    el.ballotList.hidden = ballotDraft.length === 0;
    el.ballotEmpty.hidden = ballotDraft.length > 0;
    updateBallotUI();
  }

  function hasBallotChanges() {
    return ballotDraft.length !== savedBallot.length || ballotDraft.some((rank, index) => rank !== savedBallot[index]);
  }

  function updateBallotUI() {
    const hasChanges = hasBallotChanges();
    const selected = new Set(ballotDraft);

    el.ballotCount.textContent = `${ballotDraft.length} / ${MAX_BALLOT_SIZE} selected`;
    el.ballotSave.textContent = savedBallot.length
      ? 'Update my ballot on this device'
      : 'Save my ballot on this device';
    el.ballotSave.disabled = ballotDraft.length === 0 || !hasChanges;
    el.ballotWithdraw.hidden = savedBallot.length === 0;
    el.ballotAddButton.disabled = ballotDraft.length >= MAX_BALLOT_SIZE;
    el.ballotFilmSearch.disabled = ballotDraft.length >= MAX_BALLOT_SIZE;
    el.ballotAddHint.textContent =
      ballotDraft.length >= MAX_BALLOT_SIZE
        ? 'Your Top 10 is full. Remove a pick to add another.'
        : 'Choose a title, then add it to your ballot.';

    if (ballotNotice) {
      el.ballotStatus.textContent = ballotNotice;
    } else if (ballotLoadFailed) {
      el.ballotStatus.textContent = 'Your saved ballot could not be read from this browser.';
    } else if (hasChanges) {
      el.ballotStatus.textContent =
        'You have unsaved changes. Save your ballot on this device to apply the order to your personal list.';
    } else if (savedBallot.length) {
      el.ballotStatus.textContent =
        'Ballot saved on this device. Your picks appear first in your personal list; they are not added to a shared poll.';
    } else {
      el.ballotStatus.textContent = 'Your ballot has not been submitted.';
    }

    $$('[data-ballot-toggle]').forEach((button) => {
      const rank = Number(button.dataset.ballotToggle);
      const film = filmByRank.get(rank);
      if (!film) return;
      const isSelected = selected.has(rank);
      button.setAttribute('aria-pressed', String(isSelected));
      button.setAttribute(
        'aria-label',
        `${isSelected ? 'Remove' : 'Add'} ${film.title} ${isSelected ? 'from' : 'to'} your Top 10 ballot`,
      );
      if (button.classList.contains('film-card-ballot') || button.classList.contains('top-card-ballot')) {
        button.textContent = isSelected ? 'In my Top 10' : 'Add to my Top 10';
      }
      button.disabled = !isSelected && ballotDraft.length >= MAX_BALLOT_SIZE;
    });
  }

  function toggleBallot(rank) {
    if (!filmByRank.has(rank)) return;
    if (ballotDraft.includes(rank)) {
      ballotDraft = ballotDraft.filter((item) => item !== rank);
      ballotNotice = `Removed ${filmByRank.get(rank).title} from your draft Top 10.`;
      if (savedBallot.includes(rank)) ballotNotice += ' Save the update to change your personal ranking.';
    } else if (ballotDraft.length < MAX_BALLOT_SIZE) {
      ballotDraft = [...ballotDraft, rank];
      ballotNotice = `Added ${filmByRank.get(rank).title} as pick ${ballotDraft.length} of ${MAX_BALLOT_SIZE}.`;
    } else {
      showToast(`Your ballot is limited to ${MAX_BALLOT_SIZE} films`);
      return;
    }
    renderBallot();
  }

  function moveBallotFilm(rank, direction) {
    const index = ballotDraft.indexOf(rank);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= ballotDraft.length) return;
    const next = [...ballotDraft];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    ballotDraft = next;
    ballotNotice = `${filmByRank.get(rank).title} moved to pick ${nextIndex + 1}.`;
    renderBallot();
    $(`[data-ballot-title="${rank}"]`, el.ballotList)?.focus();
  }

  function addBallotFilm(value) {
    const film = ballotFilmByLabel.get(normalize(value));
    if (!film) {
      ballotNotice = 'Choose a film from the suggestions so we can identify the right title.';
      el.ballotStatus.textContent = ballotNotice;
      el.ballotFilmSearch.focus();
      return;
    }

    const existingIndex = ballotDraft.indexOf(film.rank);
    if (existingIndex >= 0) {
      ballotNotice = `${film.title} is already pick ${existingIndex + 1} in your ballot.`;
      el.ballotFilmSearch.value = '';
      renderBallot();
      el.ballotFilmSearch.focus();
      return;
    }

    if (ballotDraft.length >= MAX_BALLOT_SIZE) {
      ballotNotice = `Your Top 10 is full. Remove a pick before adding ${film.title}.`;
      updateBallotUI();
      return;
    }

    ballotDraft = [...ballotDraft, film.rank];
    ballotNotice = `Added ${film.title} as pick ${ballotDraft.length} of ${MAX_BALLOT_SIZE}.`;
    el.ballotFilmSearch.value = '';
    renderBallot();
    el.ballotFilmSearch.focus();
  }

  function removeBallotFilm(rank) {
    const index = ballotDraft.indexOf(rank);
    if (index < 0) return;
    const [filmRank] = ballotDraft.splice(index, 1);
    const film = filmByRank.get(filmRank);
    ballotNotice = `Removed ${film.title} from your draft Top 10.`;
    if (savedBallot.includes(filmRank)) ballotNotice += ' Save the update to change your personal ranking.';
    renderBallot();
    const nextRank = ballotDraft[Math.min(index, ballotDraft.length - 1)];
    if (nextRank) $(`[data-ballot-title="${nextRank}"]`, el.ballotList)?.focus();
    else el.ballotFilmSearch.focus();
  }

  function saveBallotOnDevice() {
    if (!ballotDraft.length) return;
    try {
      const ballot = normalizeBallot(ballotDraft, new Set(filmByRank.keys()));
      localStorage.setItem(BALLOT_KEY, JSON.stringify(ballot));
      ballotLoadFailed = false;
      ballotNotice = '';
      savedBallot = ballot;
      ballotDraft = [...ballot];
      renderBallot();
      renderFilms();
      showToast('Your ballot is saved on this device');
    } catch {
      el.ballotStatus.textContent =
        'Your ballot could not be saved in this browser. Check its storage settings and try again.';
    }
  }

  function withdrawBallot() {
    try {
      localStorage.removeItem(BALLOT_KEY);
      ballotLoadFailed = false;
      ballotNotice = '';
      savedBallot = [];
      ballotDraft = [];
      renderBallot();
      renderFilms();
      showToast('Your saved ballot was withdrawn from this device');
    } catch {
      el.ballotStatus.textContent =
        'Your ballot could not be withdrawn from this browser. Check its storage settings and try again.';
    }
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      el.toast.classList.remove('is-visible');
    }, 2800);
  }

  function clearFilters({ keepSaved = false } = {}) {
    state.query = '';
    state.decade = 'all';
    state.genre = 'all';
    state.watchlistOnly = keepSaved ? state.watchlistOnly : false;
    el.search.value = '';
    el.genreFilter.value = 'all';
    syncFilterControls();
    renderFilms();
  }

  function showWatchlist() {
    closeMenu();
    state.watchlistOnly = true;
    state.query = '';
    state.decade = 'all';
    state.genre = 'all';
    el.search.value = '';
    el.genreFilter.value = 'all';
    syncFilterControls();
    renderFilms();
    const target = $('#the-list');
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => el.search.focus({ preventScroll: true }), reduceMotion ? 0 : 650);
  }

  function getCardStep() {
    const firstCard = el.topTen.querySelector('.top-card');
    if (!firstCard) return 400;
    const styles = getComputedStyle(el.topTen);
    const gap = parseFloat(styles.columnGap || styles.gap) || 0;
    return firstCard.getBoundingClientRect().width + gap;
  }

  function updateTopButtons() {
    if (!el.topPrev || !el.topNext) return;
    const maxScroll = el.topTen.scrollWidth - el.topTen.clientWidth;
    el.topPrev.disabled = el.topTen.scrollLeft <= 2;
    el.topNext.disabled = el.topTen.scrollLeft >= maxScroll - 2;
  }

  function buildDecadeChart() {
    if (!el.chart) return;
    const counts = films.reduce((accumulator, film) => {
      accumulator[film.decade] = (accumulator[film.decade] || 0) + 1;
      return accumulator;
    }, {});
    const decades = Object.keys(counts).sort((a, b) => parseInt(a) - parseInt(b));
    const max = Math.max(...Object.values(counts));

    el.chart.style.setProperty('--max-count', max);
    el.chart.innerHTML = decades
      .map(
        (decade) => `
          <div class="chart-row" data-decade-row>
            <span class="chart-label">${decade}</span>
            <div class="chart-track" aria-hidden="true">
              <div class="chart-fill" style="--bar-width: ${(counts[decade] / max) * 100}%"></div>
            </div>
            <span class="chart-value">${String(counts[decade]).padStart(2, '0')}</span>
          </div>`,
      )
      .join('');

    el.chart.setAttribute(
      'aria-label',
      `Films by decade: ${decades.map((decade) => `${decade}, ${counts[decade]}`).join('; ')}.`,
    );

    const rows = $$('.chart-row', el.chart);
    if ('IntersectionObserver' in window && !reduceMotion) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.35 },
      );
      rows.forEach((row) => observer.observe(row));
    } else {
      rows.forEach((row) => row.classList.add('is-visible'));
    }
  }

  function openFilm(rank, opener = null) {
    const film = filmByRank.get(Number(rank));
    if (!film) return;

    state.activeFilm = film;
    lastFocus = opener || document.activeElement;

    el.dialogImage.src = film.image;
    el.dialogImage.alt = `Still from ${film.title} (${film.year})`;
    el.dialogRank.textContent = pad(film.rank);
    el.dialogTitle.textContent = film.title;
    el.dialogYear.textContent = String(film.year);
    el.dialogDirector.textContent = film.director;
    el.dialogNote.textContent = film.note;
    el.dialogGenres.innerHTML = film.genres
      .map((genre) => `<span class="genre-tag">${escapeHTML(genre)}</span>`)
      .join('');
    el.dialogDirectorDetail.textContent = film.director;
    el.dialogCast.textContent = film.cast.join(', ');
    el.dialogSource.href = film.href;
    el.dialogReview.href = film.review || 'reviews/index.html';
    el.dialogPosition.textContent = `No. ${pad(film.rank)} / 100`;
    const dialogBallot = $('[data-ballot-toggle]', el.dialog);
    dialogBallot.dataset.ballotToggle = String(film.rank);

    const previous = filmByRank.get(film.rank - 1);
    const next = filmByRank.get(film.rank + 1);
    el.dialogPrev.disabled = !previous;
    el.dialogNext.disabled = !next;
    el.prevTitle.textContent = previous ? previous.title : '—';
    el.nextTitle.textContent = next ? next.title : '—';

    el.dialogScroll.scrollTop = 0;
    updateWatchlistUI();
    updateBallotUI();

    if (!el.dialog.open) {
      el.dialog.showModal();
      document.body.classList.add('dialog-open');
      window.setTimeout(() => el.dialogClose.focus({ preventScroll: true }), 30);
    }
  }

  function closeDialog() {
    if (!el.dialog.open) return;
    el.dialog.close();
  }

  function moveDialog(direction) {
    if (!state.activeFilm) return;
    const nextRank = state.activeFilm.rank + direction;
    const nextFilm = filmByRank.get(nextRank);
    if (!nextFilm) return;
    openFilm(nextRank, lastFocus);
  }

  function pickRandom() {
    let pool = getFilteredFilms();
    if (!pool.length) pool = films;
    if (state.activeFilm && pool.length > 1) {
      pool = pool.filter((film) => film.rank !== state.activeFilm.rank);
    }
    const film = pool[Math.floor(Math.random() * pool.length)];
    if (film) openFilm(film.rank);
  }

  function closeMenu() {
    document.body.classList.remove('menu-open');
    el.menuToggle.setAttribute('aria-expanded', 'false');
    const label = $('.menu-label', el.menuToggle);
    if (label) label.textContent = 'Menu';
  }

  function initNavigation() {
    const toggleMenu = () => {
      const open = !document.body.classList.contains('menu-open');
      document.body.classList.toggle('menu-open', open);
      el.menuToggle.setAttribute('aria-expanded', String(open));
      const label = $('.menu-label', el.menuToggle);
      if (label) label.textContent = open ? 'Close' : 'Menu';
      if (open) {
        const firstLink = el.mainNav.querySelector('a');
        window.setTimeout(() => firstLink?.focus({ preventScroll: true }), 200);
      }
    };

    el.menuToggle.addEventListener('click', toggleMenu);

    $$('a', el.mainNav).forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    $$('[data-show-watchlist]').forEach((button) => {
      button.addEventListener('click', showWatchlist);
    });

    $$('[data-back-to-top]').forEach((button) => {
      button.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
        closeMenu();
        el.menuToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMenu();
      updateTopButtons();
    });

    const sections = ['top-ten', 'the-list', 'numbers', 'about']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if ('IntersectionObserver' in window) {
      const sectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (!visible.length) return;
          const id = visible[0].target.id;
          $$('.main-nav > a', el.mainNav).forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
          });
        },
        { rootMargin: '-25% 0px -55% 0px', threshold: [0.01, 0.3, 0.6] },
      );
      sections.forEach((section) => sectionObserver.observe(section));
    }
  }

  function initHeader() {
    let ticking = false;
    const updateHeader = () => {
      el.header.classList.toggle('is-scrolled', window.scrollY > 20);
      ticking = false;
    };
    updateHeader();
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(updateHeader);
      },
      { passive: true },
    );
  }

  function initReveal() {
    const revealElements = $$('[data-reveal]');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      revealElements.forEach((element) => element.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    revealElements.forEach((element) => observer.observe(element));
  }

  function initTopTen() {
    el.topPrev.addEventListener('click', () => {
      el.topTen.scrollBy({ left: -getCardStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    el.topNext.addEventListener('click', () => {
      el.topTen.scrollBy({ left: getCardStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    el.topTen.addEventListener('scroll', updateTopButtons, { passive: true });

    el.topTen.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      el.topTen.scrollBy({ left: direction * getCardStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  function initFilters() {
    let searchFrame = 0;
    el.search.addEventListener('input', () => {
      state.query = el.search.value;
      el.searchClear.hidden = !state.query;
      window.cancelAnimationFrame(searchFrame);
      searchFrame = window.requestAnimationFrame(() => renderFilms());
    });

    el.search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && el.search.value) {
        el.search.value = '';
        state.query = '';
        el.searchClear.hidden = true;
        renderFilms();
      }
    });

    el.searchClear.addEventListener('click', () => {
      el.search.value = '';
      state.query = '';
      el.searchClear.hidden = true;
      el.search.focus();
      renderFilms();
    });

    el.genreFilter.addEventListener('change', () => {
      state.genre = el.genreFilter.value;
      renderFilms();
    });

    el.sortToggle.addEventListener('click', () => {
      state.sort = state.sort === 'asc' ? 'desc' : 'asc';
      syncFilterControls();
      renderFilms();
    });

    el.resetFilters.addEventListener('click', () => clearFilters());
    $$('[data-reset-all]').forEach((button) => {
      button.addEventListener('click', () => clearFilters());
    });

    $$('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        state.view = button.dataset.view;
        saveView();
        $$('[data-view]').forEach((control) => {
          const active = control === button;
          control.classList.toggle('is-active', active);
          control.setAttribute('aria-pressed', String(active));
        });
        el.filmGrid.classList.toggle('is-list', state.view === 'list');
      });
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.matches('input, textarea, select') || target.isContentEditable);

      if (
        event.key === '/' &&
        !isTyping &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !el.dialog.open &&
        !document.body.classList.contains('menu-open')
      ) {
        event.preventDefault();
        el.search.focus({ preventScroll: false });
        el.search.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
    });
  }

  function initDelegatedActions() {
    document.addEventListener('click', (event) => {
      const ballotButton = event.target.closest('[data-ballot-toggle]');
      if (ballotButton) {
        event.preventDefault();
        toggleBallot(Number(ballotButton.dataset.ballotToggle));
        return;
      }

      const moveButton = event.target.closest('[data-ballot-move]');
      if (moveButton) {
        event.preventDefault();
        moveBallotFilm(Number(moveButton.dataset.ballotRank), Number(moveButton.dataset.ballotMove));
        return;
      }

      const removeButton = event.target.closest('[data-ballot-remove]');
      if (removeButton) {
        event.preventDefault();
        removeBallotFilm(Number(removeButton.dataset.ballotRemove));
        return;
      }

      if (event.target.closest('#ballotSave')) {
        saveBallotOnDevice();
        return;
      }

      if (event.target.closest('#ballotWithdraw')) {
        withdrawBallot();
        return;
      }

      const saveButton = event.target.closest('[data-save]');
      if (saveButton) {
        event.preventDefault();
        toggleWatchlist(Number(saveButton.dataset.save));
        return;
      }

      const openButton = event.target.closest('[data-open-film], [data-film-rank]');
      if (openButton) {
        event.preventDefault();
        const rank = openButton.dataset.openFilm || openButton.dataset.filmRank;
        openFilm(Number(rank), openButton);
        return;
      }

      const randomButton = event.target.closest('[data-random-film]');
      if (randomButton) {
        event.preventDefault();
        pickRandom();
      }
    });

    el.ballotAddForm.addEventListener('submit', (event) => {
      event.preventDefault();
      addBallotFilm(el.ballotFilmSearch.value);
    });
  }

  function initDialog() {
    el.dialogClose.addEventListener('click', closeDialog);
    el.dialogPrev.addEventListener('click', () => moveDialog(-1));
    el.dialogNext.addEventListener('click', () => moveDialog(1));
    el.dialogSave.addEventListener('click', () => {
      if (state.activeFilm) toggleWatchlist(state.activeFilm.rank);
    });

    el.dialog.addEventListener('click', (event) => {
      if (event.target === el.dialog) closeDialog();
    });

    el.dialog.addEventListener('close', () => {
      document.body.classList.remove('dialog-open');
      state.activeFilm = null;
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus({ preventScroll: true });
      }
      lastFocus = null;
    });

    document.addEventListener('keydown', (event) => {
      if (!el.dialog.open) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        moveDialog(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        moveDialog(-1);
      }
    });
  }

  function initStaticUI() {
    const initialView = loadView();
    state.view = initialView;
    const viewButton = $(`[data-view="${initialView}"]`);
    if (viewButton) {
      $$('[data-view]').forEach((button) => {
        const active = button === viewButton;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }

    el.footerYear.textContent = String(new Date().getFullYear());
    syncFilterControls();
    renderBallot();
    renderFilms();
    el.filmGrid.classList.toggle('is-list', state.view === 'list');
  }

  function init() {
    if (!films.length) {
      el.resultsCount.textContent = 'The film list could not be loaded.';
      return;
    }

    buildTicker();
    buildBallotFilmOptions();
    buildTopTen();
    buildDecadeFilters();
    buildGenreFilter();
    buildDecadeChart();
    initStaticUI();
    initNavigation();
    initHeader();
    initReveal();
    initTopTen();
    initFilters();
    initDelegatedActions();
    initDialog();
    updateWatchlistUI();
    updateTopButtons();
  }

  init();
})();

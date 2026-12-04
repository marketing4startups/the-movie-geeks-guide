/* The Movie Geeks Guide: readers' vote. */
(() => {
  'use strict';

  const API_BASE = String(window.MGG_VOTE_API_BASE || '').replace(/\/+$/, '');
  const TOKEN_KEY = 'moviegeeks.vote.token.v1';
  const RECEIPT_KEY = 'moviegeeks.vote.receipt.v1';
  const MAX_PICKS = 5;
  const POINTS = [5, 4, 3, 2, 1];
  const PLACES = ['1st', '2nd', '3rd', '4th', '5th'];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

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
      .replace(/[.'’]/g, '');

  const pad = (value, length = 2) => String(value).padStart(length, '0');

  const formatDate = (value, withTime = false) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: withTime ? undefined : 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(date);
  };

  const state = {
    films: [],
    filmByRank: new Map(),
    picks: [],
    query: '',
    busy: false,
    receipt: null,
  };

  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mainNav = $('#mainNav');

  const el = {
    voteLayout: $('#voteLayout'),
    voteSlots: $('#voteSlots'),
    voteCount: $('#voteCount'),
    voteClear: $('#voteClear'),
    voteSubmit: $('#voteSubmit'),
    voteStatus: $('#voteStatus'),
    voteFilmSearch: $('#voteFilmSearch'),
    voteSearchClear: $('#voteSearchClear'),
    votePickerCount: $('#votePickerCount'),
    voteFilmList: $('#voteFilmList'),
    voteEmpty: $('#voteEmpty'),
    voteResetSearch: $('#voteResetSearch'),
    voteLoadError: $('#voteLoadError'),
    voteReceipt: $('#voteReceipt'),
    voteReceiptCode: $('#voteReceiptCode'),
    voteReceiptDate: $('#voteReceiptDate'),
    voteReceiptPicks: $('#voteReceiptPicks'),
    voteBoardTotal: $('#voteBoardTotal'),
    voteBoardUpdated: $('#voteBoardUpdated'),
    voteBoardList: $('#voteBoardList'),
    voteBoardEmpty: $('#voteBoardEmpty'),
    voteBoardError: $('#voteBoardError'),
    voteBoardRetry: $('#voteBoardRetry'),
  };

  if (!el.voteLayout || !el.voteSlots || !el.voteFilmList || !el.voteReceipt) return;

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

  const closeMenu = () => {
    document.body.classList.remove('menu-open');
    if (!menuToggle) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    const label = $('.menu-label', menuToggle);
    if (label) label.textContent = 'Menu';
  };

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

  const safeStorage = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* Local storage can be blocked; the ballot still works for this page view. */
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* Ignore blocked storage. */
      }
    },
  };

  const fallbackToken = () => {
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };

  const getToken = () => {
    let token = safeStorage.get(TOKEN_KEY);
    if (!/^[0-9a-f-]{36}$/i.test(token || '')) {
      token = window.crypto?.randomUUID ? window.crypto.randomUUID() : fallbackToken();
      safeStorage.set(TOKEN_KEY, token);
    }
    return token;
  };

  const validPicks = (picks) =>
    Array.isArray(picks) &&
    picks.length === MAX_PICKS &&
    new Set(picks).size === MAX_PICKS &&
    picks.every((rank) => Number.isInteger(rank) && rank >= 1 && rank <= 100);

  const loadStoredReceipt = () => {
    const raw = safeStorage.get(RECEIPT_KEY);
    if (!raw) return null;
    try {
      const receipt = JSON.parse(raw);
      if (
        receipt &&
        typeof receipt.code === 'string' &&
        validPicks(receipt.picks)
      ) {
        return receipt;
      }
    } catch {
      /* A malformed receipt is discarded below. */
    }
    safeStorage.remove(RECEIPT_KEY);
    return null;
  };

  const announce = (message, isError = false) => {
    if (!el.voteStatus) return;
    el.voteStatus.textContent = message || '';
    el.voteStatus.classList.toggle('is-error', Boolean(isError));
  };

  const apiRequest = async (path, options = {}) => {
    if (!API_BASE) throw new Error('The vote service is not configured.');

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90_000);

    try {
      const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          accept: 'application/json',
          ...(options.headers || {}),
        },
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || `The vote service returned ${response.status}.`);
        error.status = response.status;
        throw error;
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('The vote service is taking too long to wake up. Try again in a minute.');
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const loadFilms = async () => {
    try {
      const response = await fetch('../data/films.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Film list unavailable.');
      const films = await response.json();
      if (!Array.isArray(films) || films.length !== 100) throw new Error('Film list incomplete.');

      state.films = [...films].sort((a, b) => a.rank - b.rank);
      state.filmByRank = new Map(state.films.map((film) => [film.rank, film]));
      renderPicker();
    } catch {
      el.voteLoadError.hidden = false;
      el.votePickerCount.textContent = 'Film list unavailable';
      el.voteSubmit.disabled = true;
    }
  };

  const renderSlots = () => {
    el.voteSlots.innerHTML = Array.from({ length: MAX_PICKS }, (_, index) => {
      const rank = state.picks[index];
      const film = state.filmByRank.get(rank);
      const points = POINTS[index];
      const pointLabel = points === 1 ? 'pt' : 'pts';

      if (!film) {
        return `
          <li class="vote-slot is-empty">
            <span class="vote-slot-points"><strong>${points}</strong><small>${pointLabel}</small></span>
            <span class="vote-slot-place">${PLACES[index]}</span>
            <span class="vote-slot-empty">Choose a film</span>
            <span class="vote-slot-actions" aria-hidden="true"></span>
          </li>`;
      }

      const title = escapeHTML(film.title);
      return `
        <li class="vote-slot is-filled">
          <span class="vote-slot-points"><strong>${points}</strong><small>${pointLabel}</small></span>
          <span class="vote-slot-place">${PLACES[index]}</span>
          <span class="vote-slot-film">
            <strong>${title}</strong>
            <small>${escapeHTML(film.year)} <span aria-hidden="true">/</span> ${escapeHTML(film.director)}</small>
          </span>
          <span class="vote-slot-actions">
            <button class="vote-slot-action" type="button" data-slot-action="up" data-index="${index}" aria-label="Move ${title} up" ${index === 0 ? 'disabled' : ''}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            </button>
            <button class="vote-slot-action" type="button" data-slot-action="down" data-index="${index}" aria-label="Move ${title} down" ${index === MAX_PICKS - 1 ? 'disabled' : ''}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
            </button>
            <button class="vote-slot-action is-remove" type="button" data-slot-action="remove" data-index="${index}" aria-label="Remove ${title} from your ballot">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </span>
        </li>`;
    }).join('');

    el.voteCount.textContent = `${state.picks.length} / ${MAX_PICKS}`;
    el.voteClear.hidden = state.picks.length === 0;
    updateSubmit();
  };

  const updateSubmit = () => {
    el.voteSubmit.disabled = state.busy || state.picks.length !== MAX_PICKS || !state.films.length;
    el.voteSubmit.innerHTML = state.busy
      ? 'Casting ballot…'
      : 'Cast my ballot <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" /></svg>';
  };

  const renderPicker = () => {
    if (!state.films.length) return;

    const query = normalize(state.query);
    const filtered = state.films.filter((film) => {
      if (!query) return true;
      return normalize(
        [film.title, film.director, film.year, ...(film.cast || []), ...(film.genres || [])].join(' '),
      ).includes(query);
    });

    const full = state.picks.length >= MAX_PICKS;
    const scrollTop = el.voteFilmList.scrollTop;

    el.voteFilmList.innerHTML = filtered
      .map((film) => {
        const index = state.picks.indexOf(film.rank);
        const selected = index >= 0;
        const title = escapeHTML(film.title);
        const action = selected
          ? `<button class="vote-add is-selected" type="button" disabled aria-label="${title} is number ${index + 1} on your ballot">No. ${index + 1}</button>`
          : `<button class="vote-add" type="button" data-add-rank="${film.rank}" ${full ? 'disabled' : ''} aria-label="Add ${title} to your ballot">${full ? 'Full' : '+ Add'}</button>`;

        return `
          <li class="vote-film${selected ? ' is-selected' : ''}">
            <span class="vote-film-rank">${pad(film.rank, 3)}</span>
            <span class="vote-film-copy">
              <span class="vote-film-title">${title}</span>
              <span class="vote-film-meta">${escapeHTML(film.year)} <span aria-hidden="true">/</span> ${escapeHTML(film.director)}</span>
            </span>
            ${action}
          </li>`;
      })
      .join('');

    el.voteFilmList.scrollTop = scrollTop;
    el.votePickerCount.textContent = query
      ? `${filtered.length} of 100 films`
      : `${state.films.length} films`;
    el.voteEmpty.hidden = filtered.length > 0;
    el.voteSearchClear.hidden = !state.query;
  };

  const renderAll = () => {
    renderSlots();
    renderPicker();
  };

  const addPick = (rank) => {
    if (state.picks.includes(rank)) return;
    if (state.picks.length >= MAX_PICKS) {
      announce('Your ballot is full. Remove a film to make a change.', true);
      return;
    }

    state.picks.push(rank);
    const film = state.filmByRank.get(rank);
    const place = PLACES[state.picks.length - 1];
    renderAll();
    announce(
      state.picks.length === MAX_PICKS
        ? `${film?.title || 'Film'} added in ${place}. Your ballot is complete.`
        : `${film?.title || 'Film'} added in ${place}.`,
    );
  };

  const removePick = (index) => {
    if (index < 0 || index >= state.picks.length) return;
    const film = state.filmByRank.get(state.picks[index]);
    state.picks.splice(index, 1);
    renderAll();
    announce(`${film?.title || 'Film'} removed from your ballot.`);
  };

  const movePick = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= state.picks.length) return;

    const [rank] = state.picks.splice(index, 1);
    state.picks.splice(target, 0, rank);
    const film = state.filmByRank.get(rank);
    renderAll();
    announce(`${film?.title || 'Film'} moved to ${PLACES[target]}.`);
    window.requestAnimationFrame(() => {
      el.voteSlots
        .querySelector(`[data-slot-action="remove"][data-index="${target}"]`)
        ?.focus({ preventScroll: true });
    });
  };

  const renderReceiptPicks = (picks) => {
    el.voteReceiptPicks.innerHTML = picks
      .map((rank, index) => {
        const film = state.filmByRank.get(rank);
        return `
          <li class="vote-receipt-pick">
            <span class="vote-receipt-place">${PLACES[index]} <span aria-hidden="true">/</span> ${POINTS[index]} ${POINTS[index] === 1 ? 'pt' : 'pts'}</span>
            <strong>${escapeHTML(film?.title || `Film ${rank}`)}</strong>
            <small>${film ? `${escapeHTML(film.year)} <span aria-hidden="true">/</span> ${escapeHTML(film.director)}` : ''}</small>
          </li>`;
      })
      .join('');
  };

  const showReceipt = (receipt, { scroll = false } = {}) => {
    const picks = validPicks(receipt.picks) ? receipt.picks : state.picks;
    if (!validPicks(picks)) return;

    state.receipt = { ...receipt, picks };
    state.picks = [...picks];
    el.voteLayout.hidden = true;
    el.voteReceipt.hidden = false;
    el.voteReceiptCode.textContent = receipt.code || 'MGG-UNKNOWN';
    el.voteReceiptDate.textContent = receipt.createdAt
      ? `Cast ${formatDate(receipt.createdAt)}`
      : '';
    renderReceiptPicks(picks);

    if (scroll) {
      el.voteReceipt.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const submitBallot = async () => {
    if (state.busy || state.picks.length !== MAX_PICKS) return;

    state.busy = true;
    updateSubmit();
    announce('Casting your ballot…');

    try {
      const data = await apiRequest('/api/vote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: getToken(), picks: state.picks }),
      });

      const receipt = {
        ...data.receipt,
        picks: validPicks(data.receipt?.picks) ? data.receipt.picks : [...state.picks],
      };
      safeStorage.set(RECEIPT_KEY, JSON.stringify(receipt));
      showReceipt(receipt, { scroll: true });
      announce(data.duplicate ? 'This browser had already voted. Here is the original receipt.' : 'Ballot received. Thank you.');
      loadLeaderboard();
    } catch (error) {
      announce(error.message || 'The ballot could not be recorded. Try again.', true);
    } finally {
      state.busy = false;
      updateSubmit();
    }
  };

  const renderLeaderboard = (data) => {
    const results = Array.isArray(data.results) ? data.results : [];
    const total = Number(data.totalBallots) || 0;

    el.voteBoardTotal.textContent =
      total === 0 ? 'No ballots yet' : `${total} ballot${total === 1 ? '' : 's'}`;
    el.voteBoardUpdated.textContent = data.updatedAt
      ? `Updated ${formatDate(data.updatedAt, true)}`
      : 'Waiting for the first vote';

    el.voteBoardList.innerHTML = results
      .map((row, index) => {
        const film = state.filmByRank.get(row.filmRank);
        return `
          <li class="vote-board-row${index < 3 ? ' is-podium' : ''}">
            <span class="vote-board-rank">${pad(index + 1)}</span>
            <span class="vote-board-film">
              <strong>${escapeHTML(film?.title || `Film ${row.filmRank}`)}</strong>
              <small>${film ? `${escapeHTML(film.year)} <span aria-hidden="true">/</span> ${escapeHTML(film.director)}` : ''}</small>
            </span>
            <span class="vote-board-points"><strong>${row.points}</strong> <small>pts</small></span>
            <span class="vote-board-first">${row.firstPlace} <small>#1</small></span>
          </li>`;
      })
      .join('');

    el.voteBoardEmpty.hidden = results.length > 0;
    el.voteBoardError.hidden = true;
  };

  const loadLeaderboard = async () => {
    if (!state.films.length) return;

    el.voteBoardError.hidden = true;
    el.voteBoardUpdated.textContent = 'Checking the ballot box…';

    try {
      const data = await apiRequest('/api/results?limit=20');
      renderLeaderboard(data);
    } catch {
      el.voteBoardList.innerHTML = '';
      el.voteBoardEmpty.hidden = true;
      el.voteBoardError.hidden = false;
      el.voteBoardTotal.textContent = 'Leaderboard unavailable';
      el.voteBoardUpdated.textContent = 'Check your connection and try again';
    }
  };

  el.voteFilmList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-add-rank]');
    if (!button) return;
    addPick(Number(button.dataset.addRank));
  });

  el.voteSlots.addEventListener('click', (event) => {
    const button = event.target.closest('[data-slot-action]');
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index)) return;

    if (button.dataset.slotAction === 'remove') removePick(index);
    if (button.dataset.slotAction === 'up') movePick(index, -1);
    if (button.dataset.slotAction === 'down') movePick(index, 1);
  });

  el.voteClear.addEventListener('click', () => {
    if (!state.picks.length) return;
    state.picks = [];
    renderAll();
    announce('Ballot cleared.');
    el.voteFilmSearch.focus({ preventScroll: true });
  });

  el.voteSubmit.addEventListener('click', submitBallot);

  el.voteFilmSearch.addEventListener('input', () => {
    state.query = el.voteFilmSearch.value.trim();
    renderPicker();
  });

  const clearSearch = () => {
    state.query = '';
    el.voteFilmSearch.value = '';
    renderPicker();
    el.voteFilmSearch.focus({ preventScroll: true });
  };

  el.voteSearchClear.addEventListener('click', clearSearch);
  el.voteResetSearch.addEventListener('click', clearSearch);

  el.voteFilmSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.query) clearSearch();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = document.activeElement?.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.activeElement?.isContentEditable) {
      return;
    }
    event.preventDefault();
    el.voteFilmSearch.focus();
  });

  el.voteBoardRetry.addEventListener('click', loadLeaderboard);

  const start = async () => {
    getToken();
    await loadFilms();

    const storedReceipt = loadStoredReceipt();
    if (storedReceipt) {
      showReceipt(storedReceipt);
    } else {
      renderSlots();
      renderPicker();
    }

    loadLeaderboard();
  };

  start();
})();

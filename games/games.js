/* Shared behaviour for The Empire 25: Games. */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mainNav = $('#mainNav');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  const list = $('#gamesList');
  if (!list) return;

  const search = $('#gameSearch');
  const genreFilter = $('#gameGenre');
  const count = $('#gameCount');
  const reset = $('#gameReset');
  const empty = $('#gameEmpty');
  const emptyReset = $('#gameEmptyReset');
  const decadeFilters = $('#gameDecades');
  const randomButtons = $$('[data-random-game]');
  const rows = $$('.games-row', list);

  const flashRow = (row) => {
    if (!row) return;
    rows.forEach((item) => item.classList.remove('is-flash'));
    row.classList.add('is-flash');
    window.setTimeout(() => row.classList.remove('is-flash'), 2200);
  };

  const flashHashTarget = () => {
    const match = window.location.hash.match(/^#game-(\d{2})$/);
    if (!match) return;
    flashRow(document.getElementById(`game-${match[1]}`));
  };

  const normalize = (value) =>
    String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[.'’]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const state = { query: '', decade: 'all', genre: 'all' };

  const syncUrl = () => {
    const params = new URLSearchParams();
    const query = state.query.trim();
    if (query) params.set('q', query);
    if (state.decade !== 'all') params.set('decade', state.decade);
    if (state.genre !== 'all') params.set('genre', state.genre);
    const searchString = params.toString();
    const next = `${window.location.pathname}${searchString ? `?${searchString}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', next);
  };

  const applyFilters = () => {
    const terms = normalize(state.query).split(/\s+/).filter(Boolean);
    let visible = 0;

    for (const row of rows) {
      const haystack = row.dataset.search || '';
      const genres = (row.dataset.genres || '').split('|');
      const matchesQuery = terms.every((term) => haystack.includes(term));
      const matchesDecade = state.decade === 'all' || row.dataset.decade === state.decade;
      const matchesGenre = state.genre === 'all' || genres.includes(state.genre);
      const show = matchesQuery && matchesDecade && matchesGenre;
      row.hidden = !show;
      if (show) visible += 1;
    }

    const filtered = Boolean(state.query || state.decade !== 'all' || state.genre !== 'all');
    if (reset) reset.hidden = !filtered;
    if (empty) empty.hidden = visible > 0;
    list.hidden = visible === 0;

    if (count) {
      count.textContent =
        visible === rows.length
          ? `Showing all ${rows.length} games`
          : `Showing ${visible} of ${rows.length} games`;
    }

    syncUrl();
  };

  const setDecade = (value) => {
    state.decade = value;
    $$('[data-decade]', decadeFilters || document).forEach((button) => {
      if (button.closest('#gameDecades')) {
        button.setAttribute('aria-pressed', String(button.dataset.decade === value));
      }
    });
  };

  const setGenre = (value) => {
    state.genre = value;
    if (genreFilter) genreFilter.value = value;
  };

  const clearFilters = () => {
    state.query = '';
    state.decade = 'all';
    state.genre = 'all';
    if (search) search.value = '';
    setDecade('all');
    setGenre('all');
    applyFilters();
    search?.focus({ preventScroll: true });
  };

  let frame = 0;
  search?.addEventListener('input', () => {
    state.query = search.value;
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => applyFilters());
  });

  search?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && search.value) {
      state.query = '';
      search.value = '';
      applyFilters();
    }
  });

  decadeFilters?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-decade]');
    if (!button) return;
    const value = button.dataset.decade;
    setDecade(value === state.decade && value !== 'all' ? 'all' : value);
    applyFilters();
  });

  genreFilter?.addEventListener('change', () => {
    setGenre(genreFilter.value);
    applyFilters();
  });

  reset?.addEventListener('click', clearFilters);
  emptyReset?.addEventListener('click', clearFilters);

  randomButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const visible = rows.filter((row) => !row.hidden);
      if (!visible.length) return;
      const row = visible[Math.floor(Math.random() * visible.length)];

      flashRow(row);
      row.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      if (row.id) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#${row.id}`,
        );
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing =
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);

    if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      search?.focus();
      search?.select();
    }
  });

  const selectFiltersFromUrl = () => {
    const params = new URLSearchParams(window.location.search);

    const query = params.get('q') || '';
    state.query = query;
    if (search) search.value = query;

    const decadeValue = params.get('decade');
    const decadeValid = [...(decadeFilters?.querySelectorAll('[data-decade]') || [])].some(
      (button) => button.dataset.decade === decadeValue,
    );
    setDecade(decadeValid ? decadeValue : 'all');

    const genreValue = params.get('genre');
    const genreValid =
      genreFilter && [...genreFilter.options].some((option) => option.value === genreValue);
    setGenre(genreValid ? genreValue : 'all');
  };

  selectFiltersFromUrl();
  applyFilters();
  flashHashTarget();

  window.addEventListener('hashchange', flashHashTarget);
  window.addEventListener('popstate', () => {
    selectFiltersFromUrl();
    applyFilters();
    flashHashTarget();
  });
})();

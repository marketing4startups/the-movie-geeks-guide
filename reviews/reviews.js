/* Shared behaviour for the review pages and the reviews index. */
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

  const grid = $('#reviewsGrid');
  if (!grid) return;

  const search = $('#reviewSearch');
  const count = $('#reviewsCount');
  const reset = $('#reviewReset');
  const empty = $('#reviewsEmpty');
  const emptyReset = $('#reviewsEmptyReset');
  const decadeFilters = $('#reviewDecades');
  const randomButton = $('#randomReview');
  const tiles = $$('.review-tile', grid);

  const normalize = (value) =>
    String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[.'’]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const state = { query: '', decade: 'all' };

  const applyFilters = ({ announce = false } = {}) => {
    const terms = normalize(state.query).split(/\s+/).filter(Boolean);
    let visible = 0;

    for (const tile of tiles) {
      const haystack = tile.dataset.search || '';
      const matchesQuery = terms.every((term) => haystack.includes(term));
      const matchesDecade = state.decade === 'all' || tile.dataset.decade === state.decade;
      const show = matchesQuery && matchesDecade;
      tile.hidden = !show;
      if (show) visible += 1;
    }

    const filtered = Boolean(state.query || state.decade !== 'all');
    if (reset) reset.hidden = !filtered;
    if (empty) empty.hidden = visible > 0;
    grid.hidden = visible === 0;

    if (count) {
      count.textContent =
        visible === tiles.length
          ? `Showing all ${tiles.length} reviews`
          : `Showing ${visible} of ${tiles.length} reviews`;
      if (announce) count.setAttribute('aria-live', 'polite');
    }
  };

  const setDecade = (value) => {
    state.decade = value;
    $$('[data-decade]', decadeFilters || document).forEach((button) => {
      if (button.closest('#reviewDecades')) {
        button.setAttribute('aria-pressed', String(button.dataset.decade === value));
      }
    });
  };

  const clearFilters = () => {
    state.query = '';
    state.decade = 'all';
    if (search) search.value = '';
    setDecade('all');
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

  reset?.addEventListener('click', clearFilters);
  emptyReset?.addEventListener('click', clearFilters);

  randomButton?.addEventListener('click', () => {
    const visible = tiles.filter((tile) => !tile.hidden);
    const pool = visible.length ? visible : tiles;
    const tile = pool[Math.floor(Math.random() * pool.length)];
    if (tile) window.location.href = tile.getAttribute('href');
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

  const initialQuery = new URLSearchParams(window.location.search).get('q');
  if (initialQuery) {
    state.query = initialQuery;
    if (search) search.value = initialQuery;
  }

  applyFilters();
})();

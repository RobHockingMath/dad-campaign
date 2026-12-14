/* No framework, external services, or build step required. */
(() => {
  'use strict';
  const script = document.currentScript;
  const root = new URL('./', script.src);
  const config = window.JASPER_CONFIG || {};
  document.querySelectorAll('#main-menu a[href="about.html"]').forEach(link => { link.textContent = 'About David'; });
  document.querySelectorAll('#main-menu a[href="neighbourhood.html"]').forEach(link => { link.textContent = 'What is Electoral Area A?'; });
  document.querySelectorAll('#main-menu a[href="issues.html"]').forEach(link => { link.textContent = 'Overarching Issues'; });
  document.querySelectorAll('#main-menu a[href="resources.html"]').forEach(link => link.closest('li').remove());
  document.querySelectorAll('#main-menu a[href="index.html"]').forEach(link => { link.textContent = 'Newsletters (UBC/UEL) and Bulletins'; });
  document.querySelectorAll('.widget-column .widget').forEach(widget => {
    if (widget.querySelector('.search-form')) { const label = widget.querySelector('label'); if (label) label.textContent = 'Search the website'; return; }
    widget.remove();
  });
  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#main-menu');
  if (menuButton && menu) {
    menuButton.addEventListener('click', () => {
      const open = menuButton.getAttribute('aria-expanded') !== 'true';
      menuButton.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
        menuButton.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
        menuButton.focus();
      }
    });
  }
  document.querySelectorAll('[data-site-title]').forEach(node => {
    if (config.title) node.textContent = config.title;
  });
  document.querySelectorAll('[data-site-tagline]').forEach(node => {
    if (config.tagline) node.textContent = config.tagline;
    else node.remove();
  });
  if (typeof config.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email)) {
    document.querySelectorAll('[data-contact]').forEach(node => {
      const a = document.createElement('a');
      a.href = 'mailto:' + config.email;
      a.textContent = config.email;
      node.replaceChildren(a);
    });
  }
  document.querySelectorAll('img[data-photo]').forEach(img => {
    const path = config.images && config.images[img.dataset.photo];
    if (!path) return;
    const fallback = img.src;
    img.addEventListener('error', () => { img.src = fallback; }, { once: true });
    img.src = new URL(path, root).href;
  });
  document.querySelectorAll('.portrait-link').forEach(link => link.setAttribute('aria-label', 'David Hocking — home'));
  document.querySelectorAll('.portrait-link img').forEach(img => { img.alt = 'David Hocking'; });
  // Menu navigation swaps the main content in place, without a new document paint.
  // Ordinary links, downloads and direct page loads still work as normal.
  const menuLinks = '#main-menu a, .issue-subnav a';
  const pageCache = new Map();
  let navigationSequence = 0;
  let pageNumber = 0;
  let currentEntry = 'campaign-' + Date.now() + '-' + pageNumber;
  const metadata = document.querySelector('meta[name="description"]');
  function capturePage() {
    return {
      main: document.querySelector('#main-content'),
      title: document.title,
      description: metadata && metadata.content,
      active: [...document.querySelectorAll('#main-menu a[aria-current]')].map(a => a.getAttribute('href')),
      y: window.scrollY
    };
  }
  function showPage(page, y, anchorSelector, offset, focusHref) {
    const oldMain = document.querySelector('#main-content');
    if (oldMain !== page.main) oldMain.replaceWith(page.main);
    document.title = page.title;
    if (metadata && page.description != null) metadata.content = page.description;
    document.querySelectorAll('#main-menu a').forEach(a => {
      if (page.active.includes(a.getAttribute('href'))) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (focusHref) {
      const target = [...document.querySelectorAll('.issue-subnav a')].find(a => a.getAttribute('href') === focusHref);
      if (target) target.focus({ preventScroll: true });
    }
    const anchor = anchorSelector && document.querySelector(anchorSelector);
    const top = anchor ? window.scrollY + anchor.getBoundingClientRect().top - offset : y;
    // The DOM replacement and scroll adjustment occur in the same task, before paint.
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }
  let canNavigate = false;
  try {
    history.replaceState({ ...history.state, campaignEntry: currentEntry }, '', location.href);
    history.scrollRestoration = 'manual';
    pageCache.set(currentEntry, capturePage());
    canNavigate = true;
  } catch (_) { /* Normal links are the fallback. */ }
  document.addEventListener('click', async event => {
    if (!canNavigate || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest(menuLinks);
    if (!link || link.hasAttribute('download') ||
        (link.target && link.target !== '_self')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin || destination.hash ||
        !destination.pathname.startsWith(root.pathname)) return;
    event.preventDefault();
    const sequence = ++navigationSequence;
    if (destination.href === location.href) return;
    const selector = link.closest('.issue-subnav') ? '.issue-subnav' : '.nav-wrapper';
    const focusHref = selector === '.issue-subnav' && document.activeElement === link
      ? link.getAttribute('href') : null;
    try {
      const response = await fetch(destination.href, { credentials: 'same-origin' });
      if (sequence !== navigationSequence) return;
      if (!response.ok || response.redirected) throw new Error('Navigation response unavailable');
      const incoming = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (sequence !== navigationSequence) return;
      const main = incoming.querySelector('#main-content');
      if (!main || !document.querySelector('#main-content')) throw new Error('Missing page content');
      const page = {
        main: document.importNode(main, true),
        title: incoming.title,
        description: incoming.querySelector('meta[name="description"]')?.content,
        active: [...incoming.querySelectorAll('#main-menu a[aria-current]')].map(a => a.getAttribute('href')),
        y: 0
      };
      const anchor = document.querySelector(selector);
      const offset = anchor ? anchor.getBoundingClientRect().top : 0;
      const y = window.scrollY;
      pageCache.set(currentEntry, capturePage());
      const nextEntry = 'campaign-' + Date.now() + '-' + (++pageNumber);
      history.pushState({ campaignEntry: nextEntry }, '', destination.href);
      currentEntry = nextEntry;
      showPage(page, y, selector, offset, focusHref);
      pageCache.set(currentEntry, capturePage());
    } catch (_) {
      if (sequence === navigationSequence) location.assign(destination.href);
    }
  });
  window.addEventListener('popstate', event => {
    if (!canNavigate) return;
    ++navigationSequence;
    const entry = event.state && event.state.campaignEntry;
    if (entry === currentEntry) return;
    const page = pageCache.get(entry);
    if (!page) { location.reload(); return; }
    pageCache.set(currentEntry, capturePage());
    currentEntry = entry;
    showPage(page, page.y);
  });
  const searchInput = document.querySelector('#site-search');
  const results = document.querySelector('#search-results');
  const status = document.querySelector('#search-status');
  if (!searchInput || !results || !status) return;
  const form = searchInput.form;
  const records = window.JASPER_SEARCH_INDEX || [];
  function search(value) {
    const q = value.trim().slice(0, 200);
    results.replaceChildren();
    if (!q) {
      status.textContent = 'Enter a word or phrase to search pages and newsletters.';
      return;
    }
    const words = q.toLocaleLowerCase().split(/\s+/);
    const matches = records.filter(item => words.every(word =>
      (item.title + ' ' + item.text).toLocaleLowerCase().includes(word)));
    status.textContent = matches.length
      ? `${matches.length} result${matches.length === 1 ? '' : 's'} for “${q}”`
      : `No results for “${q}”. Try “transit”, “climate”, or “newsletter”.`;
    for (const item of matches) {
      const li = document.createElement('li');
      const h2 = document.createElement('h2');
      const a = document.createElement('a');
      a.href = new URL(item.path, root).href;
      a.textContent = item.title;
      h2.append(a);
      const p = document.createElement('p');
      p.textContent = item.text.slice(0, 220) + (item.text.length > 220 ? '…' : '');
      li.append(h2, p);
      results.append(li);
    }
  }
  searchInput.value = new URLSearchParams(window.location.search).get('q') || '';
  search(searchInput.value);
  form.addEventListener('submit', event => {
    event.preventDefault();
    search(searchInput.value);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('q', searchInput.value.trim());
      history.replaceState(history.state, '', url);
    } catch (_) { /* Local file previews may restrict history updates. */ }
  });
})();

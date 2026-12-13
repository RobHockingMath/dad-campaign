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
  // Keep the selected menu in the same viewport position across page navigation.
  const navigationScrollKey = 'campaign-menu-scroll:' + root.pathname;
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('#main-menu a, .issue-subnav a');
    if (!link || link.hasAttribute('download') ||
        (link.target && link.target !== '_self')) return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin || destination.hash) return;
    if (destination.href === window.location.href) {
      event.preventDefault();
      return;
    }
    const selector = link.closest('.issue-subnav') ? '.issue-subnav' : '.nav-wrapper';
    const anchor = document.querySelector(selector);
    if (!anchor) return;
    try {
      sessionStorage.setItem(navigationScrollKey, JSON.stringify({
        destination: destination.href,
        selector,
        offset: anchor.getBoundingClientRect().top,
        scrollY: window.scrollY
      }));
    } catch (_) { /* Navigation still works if storage is disabled. */ }
  });
  try {
    const saved = sessionStorage.getItem(navigationScrollKey);
    if (saved) {
      sessionStorage.removeItem(navigationScrollKey);
      const position = JSON.parse(saved);
      if (position.destination === window.location.href) {
        let cancelled = false;
        const cancel = () => { cancelled = true; };
        const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
        const cleanup = () => events.forEach(type => window.removeEventListener(type, cancel));
        events.forEach(type => window.addEventListener(type, cancel, { passive: true }));
        const restore = () => {
          if (cancelled) return;
          const anchor = document.querySelector(position.selector);
          const y = anchor
            ? window.scrollY + anchor.getBoundingClientRect().top - position.offset
            : position.scrollY;
          window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
        };
        requestAnimationFrame(restore);
        const finish = () => requestAnimationFrame(() => { restore(); cleanup(); });
        if (document.readyState === 'complete') finish();
        else window.addEventListener('load', finish, { once: true });
      }
    }
  } catch (_) { /* Normal browser navigation remains available. */ }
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
      history.replaceState(null, '', url);
    } catch (_) { /* Local file previews may restrict history updates. */ }
  });
})();

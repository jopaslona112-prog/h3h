/** Pure helpers and progressive interactive enhancements for H3H Universe. */
import {initStarCursor} from './star-cursor.mjs';
import {t} from './i18n.mjs';

export function filterProjectItems(items, category = 'all') {
  const normalized = typeof category === 'string' ? category.trim().toLowerCase() : 'all';
  return items.map(item => ({
    ...item,
    visible: normalized === 'all' || String(item.category || '').toLowerCase() === normalized,
  }));
}

export function buildStarParticles(text, {limit = 140, seed = 1} = {}) {
  const chars = [...String(text || '')].filter(ch => ch.trim()).slice(0, Math.max(1, limit));
  const palette = ['#cfb7ff', '#c6e7bf', '#f4decb', '#a8d4ff'];
  return chars.map((char, i) => {
    const hash = Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    const hash2 = Math.abs(Math.sin((i + 1) * 39.346 + seed * 11.135) * 24634.6345) % 1;
    return {
      char,
      angle: i * 2.399963,
      delay: Math.min(i * 0.013, 1.35),
      radius: 24 + hash * 96,
      speed: 38 + hash2 * 88,
      color: palette[i % palette.length],
      size: 17 + hash * 12,
    };
  });
}

export function worldIndexForShortcut(key, totalWorlds) {
  if (!/^[0-9]$/.test(String(key))) return -1;
  const index = Number(key);
  return index >= 0 && index < totalWorlds ? index : -1;
}

export function pickActiveSectionId(sections, probeY) {
  const visible = sections
    .filter(entry => entry && !entry.hidden && Number.isFinite(entry.top))
    .sort((a, b) => a.top - b.top);
  if (!visible.length) return null;
  let activeId = visible[0].id;
  for (const entry of visible) {
    if (entry.top <= probeY) activeId = entry.id;
  }
  return activeId;
}

export function shouldShowBackToTop(scrollY, threshold = 500) {
  const y = Number(scrollY);
  const limit = Number(threshold);
  if (!Number.isFinite(y) || !Number.isFinite(limit)) return false;
  return y > Math.max(0, limit);
}

export function buildCosmicDustSpecs(count = 36, seed = 7) {
  const total = Math.max(1, Math.min(72, Math.floor(count)));
  const palette = ['#f4e2bc', '#9ccbff', '#eef4ff', '#cfc0ff', '#e8c68e'];
  const specs = [];
  for (let i = 0; i < total; i++) {
    const h1 = Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin((i + 1) * 39.346 + seed * 11.135) * 24634.6345) % 1;
    const h3 = Math.abs(Math.sin((i + 1) * 73.156 + seed * 41.729) * 15731.7431) % 1;
    const h4 = Math.abs(Math.sin((i + 1) * 91.732 + seed * 19.417) * 31991.2137) % 1;
    const depth = h3; // 0 = far faint dust, 1 = closer luminous mote
    const minOpacity = Number((0.1 + depth * 0.22).toFixed(2));
    const maxOpacity = Number((minOpacity + 0.32 + h4 * 0.34).toFixed(2));
    specs.push({
      x: Number((2 + ((i * 0.61803398875 + h1 * 0.14) % 1) * 96).toFixed(2)),
      y: Number((2 + h2 * 96).toFixed(2)),
      size: Number((1.3 + depth * 2.2).toFixed(2)),
      dx: Number(((h1 - 0.5) * 86).toFixed(1)),
      dy: Number((-16 - h4 * 46).toFixed(1)),
      driftSec: Number((18 + (1 - depth) * 22).toFixed(1)),
      twinkleSec: Number((3.4 + h2 * 5.2).toFixed(1)),
      delaySec: Number((-h3 * 34).toFixed(1)),
      minOpacity,
      maxOpacity: Math.min(0.96, maxOpacity),
      glow: Number((3 + depth * 7).toFixed(1)),
      color: palette[i % palette.length],
    });
  }
  return specs;
}

export function createStarFlareSpec(rng = Math.random) {
  const sample = () => {
    const value = Number(rng());
    return Number.isFinite(value) ? Math.min(0.999999, Math.max(0, value)) : 0.5;
  };
  const palette = ['#fff4d8', '#e8c68e', '#9ccbff', '#d7c6ff'];
  const rX = sample();
  const rY = sample();
  const rSize = sample();
  const rDur = sample();
  const rOp = sample();
  const rAngle = sample();
  const rColor = sample();
  const rDelay = sample();
  return {
    x: Number((6 + rX * 88).toFixed(2)),
    y: Number((5 + rY * 87).toFixed(2)),
    size: Number((16 + rSize * 18).toFixed(1)),
    durationMs: Math.round(1350 + rDur * 1200),
    opacity: Number((0.55 + rOp * 0.37).toFixed(2)),
    angle: Number(((rAngle - 0.5) * 44).toFixed(1)),
    color: palette[Math.floor(rColor * palette.length) % palette.length],
    nextDelayMs: Math.round(950 + rDelay * 1950),
  };
}

export function computeStaggerDelays(count, {baseDelayMs = 0, stepMs = 95, maxDelayMs = 480} = {}) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const base = Math.max(0, Number(baseDelayMs) || 0);
  const step = Math.max(0, Number(stepMs) || 0);
  const cap = Math.max(base, Number(maxDelayMs) || 0);
  const delays = [];
  for (let i = 0; i < total; i++) {
    delays.push(Math.min(cap, Math.round(base + i * step)));
  }
  return delays;
}

export function planViewportCardBatch(indices, {baseDelayMs = 20, stepMs = 95, maxDelayMs = 380} = {}) {
  if (!Array.isArray(indices) || !indices.length) return [];
  const seen = new Set();
  for (const raw of indices) {
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) continue;
    seen.add(raw);
  }
  const ordered = [...seen].sort((a, b) => a - b);
  const delays = computeStaggerDelays(ordered.length, {baseDelayMs, stepMs, maxDelayMs});
  return ordered.map((index, pos) => ({index, delayMs: delays[pos]}));
}

function initEnhancements() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isCalm = () => reducedMotion.matches || document.body.classList.contains('calm');

  // 1. Progressive section reveal + per-card viewport reveal (#projects) + staggered group reveal (#now)
  const revealNodes = [
    ...document.querySelectorAll(
      '.micro-feature, #projects .projects-head-bar, #projects .projects-note, .now-section, .cats-section, .letter-section',
    ),
  ];
  const projectCards = [...document.querySelectorAll('#projects .project-list .project-row')];
  const projectCardIndex = new Map(projectCards.map((card, index) => [card, index]));
  for (const card of projectCards) {
    card.setAttribute('data-reveal-card', '');
    card.setAttribute('data-project-card', '');
    card.style.setProperty('--stagger-delay', '0ms');
  }

  const staggerGroups = [
    {
      container: document.querySelector('#now .now-grid'),
      cards: [...document.querySelectorAll('#now .now-grid .now-card')],
      stepMs: 110,
      baseDelayMs: 60,
      maxDelayMs: 440,
    },
  ].filter(group => group.container && group.cards.length);

  for (const group of staggerGroups) {
    const delays = computeStaggerDelays(group.cards.length, {
      baseDelayMs: group.baseDelayMs,
      stepMs: group.stepMs,
      maxDelayMs: group.maxDelayMs,
    });
    group.delays = delays;
    group.cards.forEach((card, index) => {
      card.setAttribute('data-reveal-card', '');
      card.style.setProperty('--stagger-delay', `${delays[index]}ms`);
    });
  }

  let revealObserver = null;
  let staggerObserver = null;
  let projectCardObserver = null;
  const activeAnimations = new WeakMap();

  function clearCardAnimation(card) {
    const cleanup = activeAnimations.get(card);
    if (cleanup) {
      cleanup();
      activeAnimations.delete(card);
    }
    card.classList.remove('is-animating');
  }

  function triggerCardAnimation(card, delayMs = 0, animate = !isCalm()) {
    clearCardAnimation(card);
    card.style.setProperty('--stagger-delay', `${delayMs}ms`);
    card.classList.add('is-revealed');
    if (!animate) return;
    // Force reflow so re-triggering on filter switch starts cleanly from keyframe 0%
    void card.offsetWidth;
    card.classList.add('is-animating');
    let settled = false;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      card.removeEventListener('animationend', finish);
      card.removeEventListener('animationcancel', finish);
      card.classList.remove('is-animating');
      if (activeAnimations.get(card) === finish) activeAnimations.delete(card);
    };
    activeAnimations.set(card, finish);
    card.addEventListener('animationend', finish, {once: true});
    card.addEventListener('animationcancel', finish, {once: true});
    timer = setTimeout(finish, delayMs + 820);
  }

  function isProjectCardInViewport(card) {
    const rect = card.getBoundingClientRect();
    return rect.height > 0 && rect.top < window.innerHeight * 0.98 && rect.bottom > 16;
  }

  function revealProjectBatch(cards, animate = !isCalm(), timing = {baseDelayMs: 20, stepMs: 95, maxDelayMs: 380}) {
    const pendingIndices = [];
    const consider = card => {
      if (!card || card.hidden || card.dataset.projectRevealed === '1') return;
      const idx = projectCardIndex.get(card);
      if (typeof idx === 'number') pendingIndices.push(idx);
    };
    for (const card of cards) consider(card);
    if (animate) {
      for (const card of projectCards) {
        if (isProjectCardInViewport(card)) consider(card);
      }
    }
    if (!pendingIndices.length) return;
    const plan = planViewportCardBatch(pendingIndices, timing);
    for (const {index, delayMs} of plan) {
      const card = projectCards[index];
      if (!card) continue;
      card.dataset.projectRevealed = '1';
      projectCardObserver?.unobserve(card);
      triggerCardAnimation(card, delayMs, animate);
    }
  }

  function revealGroupCards(group, animate = !isCalm()) {
    if (group.revealed) return;
    group.revealed = true;
    const delays = group.delays || [];
    group.cards.forEach((card, index) => {
      triggerCardAnimation(card, delays[index] || 0, animate);
    });
    staggerObserver?.unobserve(group.container);
  }

  function revealInView() {
    const thresholdY = window.innerHeight * 1.05;
    for (const node of revealNodes) {
      if (node.classList.contains('is-revealed')) continue;
      if (node.getBoundingClientRect().top < thresholdY) {
        node.classList.add('is-revealed');
        revealObserver?.unobserve(node);
      }
    }
    if (projectCards.length) {
      const enteringCards = projectCards.filter(
        card => !card.hidden && card.dataset.projectRevealed !== '1' && isProjectCardInViewport(card),
      );
      if (enteringCards.length) revealProjectBatch(enteringCards);
    }
    for (const group of staggerGroups) {
      if (group.revealed) continue;
      const rect = group.container.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
        revealGroupCards(group);
      }
    }
  }

  if ((revealNodes.length || staggerGroups.length || projectCards.length) && 'IntersectionObserver' in window && !isCalm()) {
    document.documentElement.classList.add('has-reveal');
    for (const node of revealNodes) node.setAttribute('data-reveal', '');
    revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      }
    }, {rootMargin: '0px 0px -8% 0px', threshold: 0.04});
    for (const node of revealNodes) {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.05) node.classList.add('is-revealed');
      else revealObserver.observe(node);
    }

    if (projectCards.length) {
      projectCardObserver = new IntersectionObserver(entries => {
        const entering = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
        if (entering.length) revealProjectBatch(entering);
      }, {rootMargin: '0px 0px -2% 0px', threshold: 0.06});
      const initiallyVisible = [];
      for (const card of projectCards) {
        if (!card.hidden && isProjectCardInViewport(card)) initiallyVisible.push(card);
        else projectCardObserver.observe(card);
      }
      if (initiallyVisible.length) revealProjectBatch(initiallyVisible);
    }

    if (staggerGroups.length) {
      const groupByContainer = new Map(staggerGroups.map(group => [group.container, group]));
      staggerObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const group = groupByContainer.get(entry.target);
          if (group) revealGroupCards(group);
        }
      }, {rootMargin: '0px 0px -6% 0px', threshold: 0.08});
      for (const group of staggerGroups) {
        const rect = group.container.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
          revealGroupCards(group);
        } else {
          staggerObserver.observe(group.container);
        }
      }
    }
  } else {
    revealProjectBatch(projectCards, false);
    for (const group of staggerGroups) revealGroupCards(group, false);
  }

  // 2. Sticky header scroll state, floating back-to-top button + document-order scroll-spy active link
  const header = document.querySelector('.header');
  const backToTopBtn = document.getElementById('backToTop');
  const navLinks = [...document.querySelectorAll('.header > nav a[href^="#"]')];
  const spySections = navLinks
    .map(link => {
      const id = link.getAttribute('href')?.slice(1);
      const section = id ? document.getElementById(id) : null;
      return section ? {id, link, section} : null;
    })
    .filter(Boolean);

  function syncBackToTop() {
    if (!backToTopBtn) return;
    const blocked = Boolean(document.fullscreenElement || document.body.classList.contains('c3-fullscreen'));
    const visible = !blocked && shouldShowBackToTop(window.scrollY, 500);
    const wasVisible = backToTopBtn.classList.contains('is-visible');
    if (visible !== wasVisible) {
      backToTopBtn.classList.toggle('is-visible', visible);
      backToTopBtn.setAttribute('aria-hidden', String(!visible));
      backToTopBtn.tabIndex = visible ? 0 : -1;
      if (!visible && document.activeElement === backToTopBtn) backToTopBtn.blur();
    }
  }

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({top: 0, behavior: isCalm() ? 'auto' : 'smooth'});
    });
    document.addEventListener('fullscreenchange', syncBackToTop);
  }

  let scrollQueued = false;
  function syncHeader() {
    scrollQueued = false;
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 18);
    syncBackToTop();
    revealInView();
    if (!spySections.length) return;
    const probe = window.scrollY + Math.min(window.innerHeight * 0.32, 240);
    const activeId = pickActiveSectionId(
      spySections.map(entry => ({
        id: entry.id,
        hidden: Boolean(entry.section.hidden),
        top: entry.section.getBoundingClientRect().top + window.scrollY,
      })),
      probe,
    );
    for (const entry of spySections) {
      entry.link.classList.toggle('is-active', entry.id === activeId);
    }
  }
  const queueSync = () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(syncHeader);
    }
  };
  addEventListener('scroll', queueSync, {passive: true});
  addEventListener('hashchange', queueSync);
  syncHeader();

  // 3. Subtle cursor spotlight on interactive cards (mouse only, paused in calm mode)
  const spotlightTargets = document.querySelectorAll(
    '.universe-shortcuts button, .now-card, .micro-feature-link, .project-row'
  );
  for (const el of spotlightTargets) {
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || isCalm()) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  }

  // 4. Interactive Workshop (#projects) category filter
  const filterGroup = document.getElementById('projectsFilter');
  const projectRows = [...document.querySelectorAll('.project-list .project-row')];
  if (filterGroup && projectRows.length) {
    const buttons = [...filterGroup.querySelectorAll('button[data-filter]')];
    const items = projectRows.map((row, idx) => ({id: idx, category: row.dataset.category || 'tools', row}));
    const applyFilter = category => {
      const filtered = filterProjectItems(items, category);
      const shownRows = [];
      for (const item of filtered) {
        if (item.visible) {
          item.row.hidden = false;
          shownRows.push(item.row);
        } else {
          clearCardAnimation(item.row);
          item.row.hidden = true;
        }
      }
      const delays = computeStaggerDelays(shownRows.length, {baseDelayMs: 0, stepMs: 70, maxDelayMs: 260});
      const animate = !isCalm();
      shownRows.forEach((row, pos) => {
        row.dataset.projectRevealed = '1';
        projectCardObserver?.unobserve(row);
        triggerCardAnimation(row, delays[pos] || 0, animate);
      });
      for (const btn of buttons) btn.setAttribute('aria-pressed', String(btn.dataset.filter === category));
    };
    for (const btn of buttons) {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter || 'all'));
    }
  }

  // 5. Cosmic Letter live star preview trigger (works both locally and in production)
  const previewBtn = document.getElementById('letterPreview');
  const letterInput = document.getElementById('letterInput');
  const letterNote = document.getElementById('letterNote');
  if (previewBtn && letterInput) {
    previewBtn.addEventListener('click', () => {
      const text = letterInput.value.trim() || t('letterPreviewDefault');
      window.dispatchEvent(new CustomEvent('h3h:letter-preview', {detail: {text}}));
      if (letterNote) {
        letterNote.textContent = letterInput.value.trim()
          ? t('letterPreviewWithText')
          : t('letterPreviewEmpty');
      }
    });
  }

  // 6. Dynamic cosmic stardust motes inside .cosmic-sky (GPU-composited drift & twinkle)
  const dustHost = document.getElementById('cosmicDust');
  if (dustHost && !dustHost.childElementCount) {
    const moteCount = window.innerWidth < 640 ? 22 : 36;
    const frag = document.createDocumentFragment();
    for (const mote of buildCosmicDustSpecs(moteCount)) {
      const el = document.createElement('span');
      el.className = 'cosmic-dust-mote';
      el.style.setProperty('--x', `${mote.x}%`);
      el.style.setProperty('--y', `${mote.y}%`);
      el.style.setProperty('--size', `${mote.size}px`);
      el.style.setProperty('--dx', `${mote.dx}px`);
      el.style.setProperty('--dy', `${mote.dy}px`);
      el.style.setProperty('--drift', `${mote.driftSec}s`);
      el.style.setProperty('--twinkle', `${mote.twinkleSec}s`);
      el.style.setProperty('--delay', `${mote.delaySec}s`);
      el.style.setProperty('--min-o', String(mote.minOpacity));
      el.style.setProperty('--max-o', String(mote.maxOpacity));
      el.style.setProperty('--glow', `${mote.glow}px`);
      el.style.setProperty('--mote-color', mote.color);
      frag.appendChild(el);
    }
    dustHost.appendChild(frag);
  }

  // 7. Random transient star flares (glints) inside .cosmic-sky
  const flareHost = document.getElementById('cosmicFlares');
  if (flareHost) {
    let flareTimer = 0;
    const clearFlares = () => {
      flareHost.replaceChildren();
    };
    const spawnFlare = () => {
      flareTimer = 0;
      if (document.hidden || isCalm()) {
        clearFlares();
        return;
      }
      const spec = createStarFlareSpec();
      if (flareHost.childElementCount < 3) {
        const el = document.createElement('span');
        el.className = 'cosmic-flare';
        el.style.setProperty('--x', `${spec.x}%`);
        el.style.setProperty('--y', `${spec.y}%`);
        el.style.setProperty('--flare-size', `${spec.size}px`);
        el.style.setProperty('--flare-dur', `${spec.durationMs}ms`);
        el.style.setProperty('--flare-o', String(spec.opacity));
        el.style.setProperty('--flare-angle', `${spec.angle}deg`);
        el.style.setProperty('--flare-color', spec.color);
        let removed = false;
        const cleanup = () => {
          if (removed) return;
          removed = true;
          el.remove();
        };
        el.addEventListener('animationend', cleanup, {once: true});
        setTimeout(cleanup, spec.durationMs + 300);
        flareHost.appendChild(el);
      }
      flareTimer = setTimeout(spawnFlare, spec.nextDelayMs);
    };
    const scheduleFlares = (initialDelay = 520) => {
      clearTimeout(flareTimer);
      flareTimer = 0;
      if (document.hidden || isCalm()) {
        clearFlares();
        return;
      }
      flareTimer = setTimeout(spawnFlare, initialDelay);
    };
    document.addEventListener('visibilitychange', () => scheduleFlares(600));
    reducedMotion.addEventListener?.('change', () => scheduleFlares(600));
    const motionToggle = document.getElementById('motionToggle');
    motionToggle?.addEventListener('click', () => {
      requestAnimationFrame(() => scheduleFlares(600));
    });
    addEventListener('pagehide', () => {
      clearTimeout(flareTimer);
      clearFlares();
    });
    scheduleFlares(450);
  }

  // 8. Glowing astronomical star cursor (fine pointer only, paused in calm / reduced-motion / pointer-lock)
  initStarCursor({isCalm, reducedMotion});
}

initEnhancements();

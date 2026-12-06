/** Zero-lag glowing astronomical star cursor:
 *  - Hardware-composited 32x32 glowing star SVG cursor (0ms input latency)
 *  - Direct-tracked soft ambient starlight aura (no lerp lag, no mix-blend-mode)
 *  - Pre-allocated GPU-composited stardust spark pool (no full-screen canvas, no RAF loop)
 */

const SPARK_PALETTE = ['#ffffff', '#fff2d0', '#e8c68e', '#b9ddff', '#7ab8f5'];
const SPARK_POOL_SIZE = 14;
const SPARK_MIN_DISTANCE = 22;

export function shouldEnableStarCursor({finePointer = false, calm = false, pointerLocked = false} = {}) {
  return Boolean(finePointer && !calm && !pointerLocked);
}

function safeSample(rng) {
  const raw = Number(rng());
  return Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0.5;
}

export function buildStarCursorSvg(variant = 'default') {
  const isInteractive = variant === 'interactive';
  const isGrab = variant === 'grab';
  const ring = isInteractive
    ? '<circle cx="16" cy="16" r="11.5" fill="none" stroke="#e8c68e" stroke-opacity="0.86" stroke-width="1"/>'
    : isGrab
      ? '<circle cx="16" cy="16" r="11.5" fill="none" stroke="#7ab8f5" stroke-opacity="0.82" stroke-width="1"/>'
      : '';
  const glowMid = isInteractive ? '0.46' : '0.36';
  const coreRadius = isInteractive ? '2.7' : '2.3';

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' +
    '<defs><radialGradient id="g" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.96"/>' +
    '<stop offset="20%" stop-color="#fff2cf" stop-opacity="0.72"/>' +
    `<stop offset="46%" stop-color="#e8c68e" stop-opacity="${glowMid}"/>` +
    '<stop offset="74%" stop-color="#7ab8f5" stop-opacity="0.14"/>' +
    '<stop offset="100%" stop-color="#7ab8f5" stop-opacity="0"/>' +
    '</radialGradient></defs>' +
    '<circle cx="16" cy="16" r="15.5" fill="url(#g)"/>' +
    ring +
    '<path d="M16 7.5 L17 15 L24.5 16 L17 17 L16 24.5 L15 17 L7.5 16 L15 15 Z" transform="rotate(45 16 16)" fill="#cfe6ff" fill-opacity="0.72"/>' +
    '<path d="M16 1.2 L17.35 14.65 L30.8 16 L17.35 17.35 L16 30.8 L14.65 17.35 L1.2 16 L14.65 14.65 Z" fill="#ffffff"/>' +
    `<circle cx="16" cy="16" r="${coreRadius}" fill="#ffffff"/>` +
    '</svg>'
  );
}

export function toCursorCssValue(svg, fallback = 'auto') {
  const encoded = encodeURIComponent(svg)
    .replace(/%20/g, ' ')
    .replace(/%3D/g, '=')
    .replace(/%3A/g, ':')
    .replace(/%2F/g, '/');
  return `url("data:image/svg+xml,${encoded}") 16 16, ${fallback}`;
}

export function createSparkTrajectory(x, y, vx = 0, vy = 0, rng = Math.random) {
  const s1 = safeSample(rng);
  const s2 = safeSample(rng);
  const s3 = safeSample(rng);
  const s4 = safeSample(rng);
  const angle = s1 * Math.PI * 2;
  const spread = 8 + s2 * 18;
  const dx = Number((Math.cos(angle) * spread - Math.max(-40, Math.min(40, (Number(vx) || 0) * 0.025))).toFixed(1));
  const dy = Number((Math.sin(angle) * spread - Math.max(-40, Math.min(40, (Number(vy) || 0) * 0.025)) - 5).toFixed(1));
  const size = Number((3.5 + s3 * 4.5).toFixed(1));
  const durationMs = Math.round(340 + s4 * 220);
  const color = SPARK_PALETTE[Math.floor(s4 * SPARK_PALETTE.length) % SPARK_PALETTE.length];
  return {
    x: Number(x) || 0,
    y: Number(y) || 0,
    dx,
    dy,
    size,
    durationMs,
    color,
  };
}

export function createClickBurstTrajectories(x, y, count = 7, rng = Math.random) {
  const total = Math.max(1, Math.min(12, Math.floor(count)));
  const items = [];
  for (let i = 0; i < total; i++) {
    const angle = (i / total) * Math.PI * 2 + (safeSample(rng) - 0.5) * 0.38;
    const dist = 18 + safeSample(rng) * 26;
    const size = Number((4 + safeSample(rng) * 4.5).toFixed(1));
    const durationMs = Math.round(360 + safeSample(rng) * 180);
    const colorIdx = Math.floor(safeSample(rng) * SPARK_PALETTE.length) % SPARK_PALETTE.length;
    items.push({
      x: Number(x) || 0,
      y: Number(y) || 0,
      dx: Number((Math.cos(angle) * dist).toFixed(1)),
      dy: Number((Math.sin(angle) * dist).toFixed(1)),
      size,
      durationMs,
      color: SPARK_PALETTE[colorIdx],
    });
  }
  return items;
}

export function initStarCursor({isCalm = () => false, reducedMotion = null} = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  const fineQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  const root = document.documentElement;
  const body = document.body;
  if (!body) return null;

  // Bind 0ms hardware-composited SVG star cursors via CSS custom properties
  root.style.setProperty('--star-cursor-default', toCursorCssValue(buildStarCursorSvg('default'), 'auto'));
  root.style.setProperty('--star-cursor-interactive', toCursorCssValue(buildStarCursorSvg('interactive'), 'pointer'));
  root.style.setProperty('--star-cursor-grab', toCursorCssValue(buildStarCursorSvg('grab'), 'grab'));

  const layer = document.createElement('div');
  layer.className = 'star-cursor-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.testid = 'star-cursor';
  layer.dataset.visible = 'false';

  const aura = document.createElement('div');
  aura.className = 'star-cursor-aura';
  layer.appendChild(aura);

  // Fixed pre-allocated spark pool (zero runtime DOM allocation, zero reflow, zero RAF loop)
  const sparkPool = [];
  for (let i = 0; i < SPARK_POOL_SIZE; i++) {
    const spark = document.createElement('span');
    spark.className = 'star-cursor-spark';
    spark.style.setProperty('--sc', SPARK_PALETTE[i % SPARK_PALETTE.length]);
    layer.appendChild(spark);
    sparkPool.push({node: spark, anim: null});
  }
  body.appendChild(layer);

  let enabled = false;
  let visible = false;
  let sparkIndex = 0;
  let lastX = -200;
  let lastY = -200;
  let lastSparkX = -200;
  let lastSparkY = -200;
  let lastMoveTime = 0;

  function isFinePointer() {
    return fineQuery ? fineQuery.matches : true;
  }

  function applyVisibility(nextVisible) {
    const value = Boolean(nextVisible && enabled);
    if (value === visible) return;
    visible = value;
    layer.dataset.visible = String(visible);
    layer.classList.toggle('is-visible', visible);
  }

  function syncEnabled() {
    const next = shouldEnableStarCursor({
      finePointer: isFinePointer(),
      calm: Boolean(isCalm()),
      pointerLocked: Boolean(document.pointerLockElement),
    });
    if (next === enabled) return;
    enabled = next;
    root.classList.toggle('has-star-cursor', enabled);
    if (!enabled) {
      applyVisibility(false);
      for (const slot of sparkPool) {
        slot.anim?.cancel();
        slot.anim = null;
      }
    }
  }

  function emitSpark(spec) {
    const slot = sparkPool[sparkIndex];
    sparkIndex = (sparkIndex + 1) % sparkPool.length;
    slot.anim?.cancel();
    if (typeof slot.node.animate !== 'function') return;
    const scale = Number((spec.size / 6).toFixed(2));
    slot.anim = slot.node.animate(
      [
        {
          opacity: 0.9,
          transform: `translate3d(${spec.x}px, ${spec.y}px, 0) scale(${scale})`,
        },
        {
          opacity: 0,
          transform: `translate3d(${(spec.x + spec.dx).toFixed(1)}px, ${(spec.y + spec.dy).toFixed(1)}px, 0) scale(0.15)`,
        },
      ],
      {
        duration: spec.durationMs,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'none',
      },
    );
  }

  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse') {
      applyVisibility(false);
      return;
    }
    if (!enabled) return;

    const x = e.clientX;
    const y = e.clientY;
    // Direct 1:1 GPU transform (zero lerp lag)
    aura.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const wasVisible = visible;
    applyVisibility(true);

    const now = performance.now();
    if (!wasVisible) {
      lastX = x;
      lastY = y;
      lastSparkX = x;
      lastSparkY = y;
      lastMoveTime = now;
      return;
    }

    const dx = x - lastSparkX;
    const dy = y - lastSparkY;
    if (dx * dx + dy * dy >= SPARK_MIN_DISTANCE * SPARK_MIN_DISTANCE) {
      const dt = Math.max(0.016, (now - lastMoveTime) / 1000);
      const vx = (x - lastX) / dt;
      const vy = (y - lastY) / dt;
      emitSpark(createSparkTrajectory(x, y, vx, vy));
      lastSparkX = x;
      lastSparkY = y;
    }

    lastX = x;
    lastY = y;
    lastMoveTime = now;
  }

  function onPointerDown(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (!enabled) return;

    const x = e.clientX;
    const y = e.clientY;
    aura.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    applyVisibility(true);
    layer.classList.add('is-pressed');

    for (const spec of createClickBurstTrajectories(x, y, 6)) {
      emitSpark(spec);
    }
  }

  function onPointerUp() {
    layer.classList.remove('is-pressed');
  }

  function onLeaveViewport() {
    layer.classList.remove('is-pressed');
    applyVisibility(false);
  }

  const bodyObserver =
    typeof MutationObserver === 'function'
      ? new MutationObserver(() => syncEnabled())
      : null;
  bodyObserver?.observe(body, {attributes: true, attributeFilter: ['class']});

  syncEnabled();

  window.addEventListener('pointermove', onPointerMove, {passive: true});
  window.addEventListener('pointerdown', onPointerDown, {passive: true});
  window.addEventListener('pointerup', onPointerUp, {passive: true});
  window.addEventListener('pointercancel', onPointerUp, {passive: true});
  window.addEventListener('blur', onLeaveViewport);
  document.documentElement.addEventListener('mouseleave', onLeaveViewport);
  document.addEventListener('pointerlockchange', syncEnabled);
  reducedMotion?.addEventListener?.('change', syncEnabled);
  fineQuery?.addEventListener?.('change', syncEnabled);

  const cleanup = () => {
    bodyObserver?.disconnect();
    for (const slot of sparkPool) {
      slot.anim?.cancel();
      slot.anim = null;
    }
    root.classList.remove('has-star-cursor');
    root.style.removeProperty('--star-cursor-default');
    root.style.removeProperty('--star-cursor-interactive');
    root.style.removeProperty('--star-cursor-grab');
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('blur', onLeaveViewport);
    document.documentElement.removeEventListener('mouseleave', onLeaveViewport);
    document.removeEventListener('pointerlockchange', syncEnabled);
    reducedMotion?.removeEventListener?.('change', syncEnabled);
    fineQuery?.removeEventListener?.('change', syncEnabled);
    layer.remove();
  };

  window.addEventListener('pagehide', cleanup, {once: true});
  return {cleanup, syncEnabled, layer};
}

import {sendNotification, requestId} from './notifications.mjs';
import {t} from './i18n.mjs';

const $ = id => document.getElementById(id);
const storage = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, String(value)); return true; } catch { return false; } }
};
let toastTimer;
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500); }
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let calm = storage.get('h3h.calm', reduced.matches ? '1' : '0') === '1';
function applyCalm() { document.body.classList.toggle('calm', calm); $('motionToggle').setAttribute('aria-pressed', String(calm)); }
applyCalm();
$('motionToggle').addEventListener('click', () => { calm = !calm; storage.set('h3h.calm', calm ? '1' : '0'); applyCalm(); toast(calm ? t('toastCalmOn') : t('toastCalmOff')); });
let progressPending = false;
function updateProgress() { const max = document.documentElement.scrollHeight - innerHeight; document.querySelector('.reading-progress').style.width = (max > 0 ? scrollY / max * 100 : 0) + '%'; progressPending = false; }
addEventListener('scroll', () => { if (!progressPending) { progressPending = true; requestAnimationFrame(updateProgress); } }, {passive: true});
addEventListener('resize', updateProgress); updateProgress();
document.querySelectorAll('[data-tilt]').forEach(card => {
  card.addEventListener('pointermove', e => { if (calm || e.pointerType !== 'mouse') return; const r = card.getBoundingClientRect(); card.style.transform = `perspective(900px) rotateX(${-(e.clientY - r.top - r.height / 2) / r.height * 4}deg) rotateY(${(e.clientX - r.left - r.width / 2) / r.width * 5}deg)`; });
  card.addEventListener('pointerleave', () => { card.style.transform = ''; });
});

// Текущая галерея: только Серёга и Феля. Старые файлы на диске сохранены.
const photos = [
 ['seryoga-new.webp', 'photoSeryoga'],
 ['new-felicia-01.webp', 'photoFelya']
];
let photoIndex = 0, galleryOpener = null;
function showPhoto(index) { photoIndex = (index + photos.length) % photos.length; const [file, captionKey] = photos[photoIndex]; const caption = t(captionKey); $('fullPhoto').src = 'assets/' + file; $('fullPhoto').alt = caption; $('photoCaption').textContent = caption; $('photoCount').textContent = `${String(photoIndex + 1).padStart(2, '0')} / ${photos.length} — ${t('photoArchiveSuffix')}`; }
function openPhotos(index, opener) { galleryOpener = opener; showPhoto(index); $('lightbox').showModal(); document.body.style.overflow = 'hidden'; $('closePhotos').focus(); }
document.querySelectorAll('[data-gallery]').forEach(button => button.addEventListener('click', () => { const index={together:0,seryoga:0,girls:1}[button.dataset.gallery]; const image=button.querySelector('img'); if(image && image.getAttribute('src').startsWith('/media/')) { galleryOpener=button; $('fullPhoto').src=image.src; $('fullPhoto').alt=image.alt; $('photoCaption').textContent=image.alt; $('photoCount').textContent=t('photoOnPage'); photoIndex=index; $('lightbox').showModal(); document.body.style.overflow='hidden'; $('closePhotos').focus(); } else openPhotos(index,button); }));
$('allPhotos').addEventListener('click', e => openPhotos(0, e.currentTarget));
$('closePhotos').addEventListener('click', () => $('lightbox').close());
$('prevPhoto').addEventListener('click', () => showPhoto(photoIndex - 1));
$('nextPhoto').addEventListener('click', () => showPhoto(photoIndex + 1));
$('lightbox').addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); showPhoto(photoIndex + (e.key === 'ArrowRight' ? 1 : -1)); } });
$('lightbox').addEventListener('click', e => { if (e.target === $('lightbox')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); } });
$('lightbox').addEventListener('close', () => { document.body.style.overflow = ''; galleryOpener?.focus({preventScroll: true}); });
let swipeX = null;
$('fullPhoto').addEventListener('touchstart', e => { swipeX = e.touches[0].clientX; }, {passive: true});
$('fullPhoto').addEventListener('touchend', e => { if (swipeX !== null && Math.abs(e.changedTouches[0].clientX - swipeX) > 45) showPhoto(photoIndex + (e.changedTouches[0].clientX < swipeX ? 1 : -1)); swipeX = null; }, {passive: true});
window.addEventListener('h3h:langchange', () => { if ($('lightbox').open) showPhoto(photoIndex); });

// Load the existing game near its section; Universe has its own lightweight scene.
let cosmic = null, cosmicLoading = null;
const cosmicShell = $('cosmic');
const cosmicButtons = [...cosmicShell.querySelectorAll('button')].map(button => [button, button.disabled]);
for (const [button] of cosmicButtons) button.disabled = true;
async function prepareCosmic() {
  if (cosmicLoading) return cosmicLoading;
  cosmicLoading = import('./cosmic/main.mjs').then(({mountCosmic}) => {
    for (const [button, disabled] of cosmicButtons) button.disabled = disabled;
    $('c3startLabel').textContent = t('cosmicStart');
    cosmic = mountCosmic({calm: () => calm, notify: toast});
    cosmicObserver.disconnect();
    return cosmic;
  }).catch(error => {
    $('c3description').textContent = t('cosmicLoadError');
    $('c3start').disabled = true;
    console.warn('H3H: Cosmic startup failed', error.name);
    cosmicObserver.disconnect();
  });
  return cosmicLoading;
}
const cosmicObserver = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) { $('c3startLabel').textContent = t('cosmicLoading'); prepareCosmic(); }
}, {rootMargin: '250px 0px'});
cosmicObserver.observe(cosmicShell);
const sound = {play: (...args) => cosmic?.audio.play(...args)};

// Cosmic Letter animates locally after the server confirms delivery.
const letterCanvas = $('letterCanvas'), lctx = letterCanvas.getContext('2d');
let letterW = 1, letterH = 1, letterParticles = [], letterFrame = 0, letterStart = 0, effect = 'orbit', letterVisible = true;
function sizeLetter() { const r = letterCanvas.parentElement.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); letterW = r.width; letterH = r.height; letterCanvas.width = r.width * dpr; letterCanvas.height = r.height * dpr; lctx?.setTransform(dpr, 0, 0, dpr, 0, 0); drawLetter(performance.now()); }
new ResizeObserver(sizeLetter).observe(letterCanvas.parentElement);
function drawLetter(now) {
  if (!lctx) return;
  lctx.clearRect(0, 0, letterW, letterH);
  const t = calm ? 0 : now / 1000;
  for (let i = 0; i < 31; i++) { const x = (Math.sin(i * 127.1) * .5 + .5) * letterW, y = (Math.cos(i * 73.9) * .5 + .5) * letterH; lctx.fillStyle = `rgba(205,180,235,${.13 + .18 * (Math.sin(t + i) * .5 + .5)})`; lctx.fillRect(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
  const elapsed = (now - letterStart) / 1000;
  for (const p of letterParticles) {
    const age = elapsed - p.delay; if (age < 0 || age > 5) continue;
    const fade = Math.min(1, age * 3) * Math.max(0, 1 - Math.max(0, age - 2) / 3);
    let x, y;
    if (effect === 'orbit') { const a = p.angle + age * (calm ? .04 : .75), r = p.radius + age * (calm ? 3 : 28); x = letterW / 2 + Math.cos(a) * r; y = letterH / 2 + Math.sin(a) * r * .85 - age * 19; }
    else { x = letterW / 2 + Math.cos(p.angle) * age * p.speed * (calm ? .15 : 1); y = letterH / 2 + Math.sin(p.angle) * age * p.speed * (calm ? .15 : 1) - age * 17; }
    lctx.save(); lctx.translate(x, y); if (!calm) lctx.rotate(Math.sin(age + p.angle) * .4); lctx.globalAlpha = fade * .9; lctx.fillStyle = p.color; lctx.font = `${p.size}px Georgia`; lctx.textAlign = 'center'; lctx.fillText(p.char, 0, 0); lctx.restore();
  }
  if (elapsed > 7) letterParticles = [];
}
function animateLetter(now) { letterFrame = 0; if (document.hidden || !letterVisible) return; drawLetter(now); if (letterParticles.length) letterFrame = requestAnimationFrame(animateLetter); }
new IntersectionObserver(entries => { letterVisible = entries[0].isIntersecting; if (letterVisible && letterParticles.length && !letterFrame) letterFrame = requestAnimationFrame(animateLetter); }, {threshold: .05}).observe(letterCanvas.parentElement);
document.querySelectorAll('[data-effect]').forEach(button => button.addEventListener('click', () => { effect = button.dataset.effect; document.querySelectorAll('[data-effect]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); }));
let letterBusy = false, lastLetter = '', letterRequestId = '';
$('letterInput').addEventListener('input', () => { $('letterCount').textContent = `${$('letterInput').value.length} / 2000`; });
$('letterForm').addEventListener('submit', async e => {
  e.preventDefault(); if (letterBusy) return;
  const input = $('letterInput'), value = input.value.trim(), button = $('letterSend');
  if (!value) { input.focus(); $('letterNote').textContent = t('letterEmpty'); return; }
  if (value !== lastLetter) { letterRequestId = requestId(); lastLetter = value; }
  letterBusy = true; button.disabled = true; input.readOnly = true; button.textContent = t('letterSending');
  $('letterNote').textContent = t('letterSendingNote');
  try {
    await sendNotification('letter', {text:value, consent:true, website:$('letterWebsite').value}, letterRequestId);
    if (lctx) {
      const chars = [...value].filter(c => c.trim()).slice(0,160), colors = ['#cfb7ff','#c6e7bf','#f4decb'];
      letterParticles = chars.map((char,i) => ({char,angle:i*2.399,delay:Math.min(i*.014,1.4),radius:25+Math.random()*100,speed:35+Math.random()*85,color:colors[i%colors.length],size:18+Math.random()*12}));
      letterStart = performance.now(); if (!letterFrame) letterFrame = requestAnimationFrame(animateLetter);
    }
    input.value = ''; $('letterCount').textContent = '0 / 2000'; lastLetter = ''; letterRequestId = '';
    $('letterNote').textContent = t('letterDelivered'); sound.play(600,.4,.03);
  } catch (error) {
    console.warn('H3H: письмо не подтверждено', error.name, error.message);
    $('letterNote').textContent = error.message === 'RATE_LIMIT' ? t('letterRateLimit') : error.message === 'ENDPOINT_MISSING' ? t('letterMissingEndpoint') : t('letterFailed');
  } finally { letterBusy = false; button.disabled = false; input.readOnly = false; button.innerHTML = `${t('letterSendLabel')} <span>↗</span>`; }
});
window.addEventListener('h3h:letter-preview', e => {
  if (!lctx) return;
  const text = String(e.detail?.text || '').trim();
  if (!text) return;
  const chars = [...text].filter(c => c.trim()).slice(0, 140), colors = ['#f3efe6', '#e9c492', '#ff7a5c', '#8dc4f8'];
  letterParticles = chars.map((char, i) => ({char, angle: i * 2.399, delay: Math.min(i * .014, 1.3), radius: 25 + Math.random() * 96, speed: 38 + Math.random() * 88, color: colors[i % colors.length], size: 18 + Math.random() * 12}));
  letterStart = performance.now();
  if (!letterFrame) letterFrame = requestAnimationFrame(animateLetter);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && letterParticles.length && !letterFrame && letterVisible) letterFrame = requestAnimationFrame(animateLetter); });

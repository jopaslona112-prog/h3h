import {CosmicWorld, delta, length, clamp} from './engine.mjs';
import {contractInfo, startContract, claimContract, travelTo} from './expedition.mjs';
import {SaveService, validateState} from './state.mjs';
import {CosmicRenderer} from './renderer.mjs';
import {createMouseLook} from './mouse-look.mjs';
import {bindAbilityButton, movementInput} from './input.mjs';
import {CosmicAudio, MUSIC_TRACKS} from './audio.mjs';
import {ZONES, WORLD, SKILLS, QUESTS, UPGRADES, COSMETICS, LANDMARKS, CONTRACTS, TALENTS, CAMERA, EVENT_NAMES, xpForLevel, upgradeCost} from './config.mjs';
import {
  getCosmicLang,
  formatCosmicNumber,
  cosmicT,
  cosmicZone,
  cosmicSkillLabel,
  cosmicUpgrade,
  cosmicTalent,
  cosmicQuest,
  cosmicCosmetic,
  cosmicLandmarkName,
  cosmicContract,
  cosmicEventName,
  cosmicTrackName,
  translateCosmicSaveMessage,
  applyCosmicStaticDom,
} from './i18n.mjs';
const $ = id => document.getElementById(id);
const number = n => formatCosmicNumber(n, getCosmicLang());
const ui = () => cosmicT(getCosmicLang());
const eventName = kind => cosmicEventName(kind, EVENT_NAMES[kind], getCosmicLang());
const zoneInfo = idx => cosmicZone(ZONES[idx], getCosmicLang());

export function mountCosmic(options = {}) {
  const shell = $('cosmic'), canvas = $('c3canvas'), audio = new CosmicAudio();
  const saves = new SaveService({getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value)});
  const world = new CosmicWorld(saves.load());
  let renderer = null, runningFrame = 0, last = 0, elapsed = 0, hudClock = 0, saveClock = 0, visible = true, contextLost = false;
  let focused = false, hasStarted = false, currentTab = 'quests', menuWasPlaying = false, guidanceStep = -1, saveWarningShown = false;
  let hitUntil = 0, warningShown = false, importingSave = false;
  let destination = null, noticeUntil = 0, lookPointer = null, lastPointer = {x: 0, y: 0}, joystickPointer = null;
  const cameraPointers = new Map(); let pinchDistance = 0;
  const keys = new Set(), holds = {boost: false, up: false, down: false, fire: false}, stick = {x: 0, y: 0};
  const compactScreen = matchMedia('(max-width: 680px), (pointer: coarse)');
  let hudMode = 'auto', quality = 'auto', questFilter = 'active', cosmeticFilter = 'skin', audioPreview = false;
  const readInput = () => movementInput(keys, holds, stick);
  try { hudMode = localStorage.getItem('h3h.cosmic.hud') || 'auto'; quality = localStorage.getItem('h3h.cosmic.quality') || 'auto'; } catch {}
  function applyHudMode() { shell.classList.toggle('c3-compact', hudMode === 'compact' || (hudMode !== 'full' && compactScreen.matches)); }
  function remember(key, value) { try { localStorage.setItem(key, value); } catch {} }
  applyHudMode(); compactScreen.addEventListener('change', () => { applyHudMode(); clearInput(); });
  const desktopMouse = matchMedia('(any-pointer: fine) and (pointer: fine)');
  let mouseMode = 'free';
  try { mouseMode = localStorage.getItem('h3h.cosmic.mouse') === 'drag' ? 'drag' : 'free'; } catch {}
  const mouseLook = createMouseLook({canvas, document, isPlaying: () => world.mode === 'playing',
    onMove: (x,y) => { world.player.yaw += x * .003; world.player.pitch = clamp(world.player.pitch - y * .003, -1.3, 1.3); },
    onUnlock: () => pause(),
    onChange: active => { shell.classList.toggle('c3-mouse-locked',active); $('c3mouseLook').setAttribute('aria-pressed',String(active)); },
    onError: () => { mouseMode = 'drag'; remember('h3h.cosmic.mouse','drag'); const u = ui(); notice(u.mouseLookUnavailableTitle, u.mouseLookUnavailableBody, 6); }
  });
  const syncMouseButton = () => { $('c3mouseLook').hidden = !desktopMouse.matches || !canvas.requestPointerLock; };
  syncMouseButton(); desktopMouse.addEventListener('change',syncMouseButton);
  $('c3mouseLook').addEventListener('click', () => {
    if (mouseLook.locked()) mouseLook.release();
    else { mouseMode = 'free'; remember('h3h.cosmic.mouse',mouseMode); if(world.mode === 'playing') mouseLook.request(); else { const u = ui(); notice(u.mouseLookEnabledTitle, u.mouseLookEnabledBody, 4); } }
  });
  const calm = () => options.calm?.() || false;
  try { renderer = new CosmicRenderer(canvas, world); renderer.setQuality(quality); }
  catch (error) { const u = ui(); $('c3description').textContent = u.webglFailDesc; $('c3start').disabled = true; $('c3startLabel').textContent = u.webglFailBtn; $('c3startNote').textContent = u.webglFailNote; }
  applyCosmicStaticDom(getCosmicLang());
  if (saves.message) $('c3localNote').textContent = translateCosmicSaveMessage(saves.message);
  if (world.data.stats.orbs > 0) $('c3startLabel').textContent = ui().continueJourney;
  const resize = () => { renderer?.resize(); updateMap(); };
  new ResizeObserver(resize).observe(shell);
  const clearInput = () => { keys.clear(); cameraPointers.clear(); pinchDistance = 0; for (const k of Object.keys(holds)) holds[k] = false; stick.x = 0; stick.y = 0; joystickPointer = null; lookPointer = null; $('c3stick').style.transform = ''; document.querySelectorAll('[data-hold]').forEach(b => b.classList.remove('held')); };
  function saveGame() {
    if(importingSave)return true;
    const ok = saves.save(world.snapshot());
    const u = ui();
    const saveMsg = translateCosmicSaveMessage(saves.message);
    $('c3saved').textContent = ok ? u.savedOnDevice : saveMsg || u.saveUnavailable;
    if (!ok && !saveWarningShown) { saveWarningShown = true; notice(u.saveBlockedTitle, saveMsg || u.saveBlockedBody, 8); }
    return ok;
  }
  function notice(title, subtitle = '', seconds = 5) {
    const el = $('c3notice'); el.replaceChildren(document.createTextNode(title));
    if (subtitle) { const small = document.createElement('small'); small.textContent = subtitle; el.append(small); }
    el.hidden = false; noticeUntil = elapsed + seconds;
  }
  function syncOverlayCopy() {
    const u = ui();
    if (!renderer) {
      $('c3description').textContent = u.webglFailDesc;
      $('c3startLabel').textContent = u.webglFailBtn;
      $('c3startNote').textContent = u.webglFailNote;
      return;
    }
    if (contextLost) {
      $('c3description').textContent = u.contextLostDesc;
      return;
    }
    if (focused && world.mode === 'paused') {
      $('c3kicker').textContent = u.pauseKicker;
      $('c3title').replaceChildren(document.createTextNode(u.pauseTitle));
      $('c3description').textContent = u.pauseDesc;
      $('c3startLabel').textContent = u.resumeBtn;
      $('c3startNote').textContent = u.levelDustNote(world.data.level, number(world.data.stardust));
    } else if (!focused && hasStarted) {
      $('c3kicker').textContent = u.exitKicker;
      $('c3title').innerHTML = 'COSMIC<span>3D</span>';
      $('c3description').innerHTML = u.exitDesc;
      $('c3startLabel').textContent = u.continueJourney;
      $('c3startNote').textContent = u.levelDustNote(world.data.level, number(world.data.stardust));
    } else if (world.data.stats.orbs > 0) {
      $('c3startLabel').textContent = u.continueJourney;
    }
    if (saves.message) $('c3localNote').textContent = translateCosmicSaveMessage(saves.message);
  }
  async function begin() {
    if (!renderer) return;
    focused = true; hasStarted = true; shell.classList.add('c3-focused'); document.body.classList.add('c3-focused-body');
    $('c3exit').hidden = false; $('c3intro').hidden = true; $('c3hud').hidden = false;
    clearInput(); world.start(); if(mouseMode==='free'&&desktopMouse.matches)mouseLook.request(); audio.setZone(world.zone); await audio.start(); syncAudio();
    renderer.resize(); canvas.focus({preventScroll: true}); ensureFrame();
    if (!destination && !world.data.discoveries.includes('home')) destination = {position:LANDMARKS[0].position,landmarkId:LANDMARKS[0].id,label:cosmicLandmarkName(LANDMARKS[0].id, LANDMARKS[0].name),kind:'landmark'};
    if (world.data.stats.orbs === 0) { const u = ui(); notice(u.welcomeTitle, u.welcomeBody, 10); }
    updateHud();
  }
  function pause(showOverlay = true) {
    world.pause(); mouseLook.release(); audio.pause(); clearInput(); saveGame();
    if (showOverlay && focused) {
      $('c3intro').hidden = false;
      syncOverlayCopy();
      $('c3start').focus({preventScroll: true});
    }
  }
  function exit() {
    pause(false); focused = false; shell.classList.remove('c3-focused'); document.body.classList.remove('c3-focused-body');
    $('c3exit').hidden = true; $('c3intro').hidden = false; $('c3hud').hidden = true;
    syncOverlayCopy();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    renderer?.resize(); shell.scrollIntoView({block: 'center', behavior: 'instant'}); $('c3start').focus({preventScroll: true});
  }
  function openMenu(tab) {
    menuWasPlaying = world.mode === 'playing';
    if (menuWasPlaying) pause(false);
    currentTab = tab; renderMenu(); $('c3dialog').showModal(); $('c3closeMenu').focus();
  }
  function closeMenu() { $('c3dialog').close(); }
  $('c3dialog').addEventListener('close', () => {
    audioPreview = false;
    if (menuWasPlaying && !document.hidden) { world.start(); audio.start(); canvas.focus({preventScroll: true}); ensureFrame(); }
    else if (focused && hasStarted && world.mode === 'paused') pause();
    if (world.mode !== 'playing') audio.pause();
    menuWasPlaying = false;
  });
  function syncAudio() { const u = ui(); $('c3audio').setAttribute('aria-pressed', String(audio.enabled)); $('c3audio').setAttribute('aria-label', audio.enabled ? u.muteAudio : u.unmuteAudio); }
  $('c3start').addEventListener('click', begin);
  $('c3pause').addEventListener('click', () => pause());
  $('c3exit').addEventListener('click', exit);
  $('c3audio').addEventListener('click', async () => { audio.toggle(); if (audio.enabled && world.mode === 'playing') await audio.start(); syncAudio(); });
  $('c3fullscreen').addEventListener('click', async () => { const u = ui(); try { if (document.fullscreenElement) await document.exitFullscreen(); else if (shell.requestFullscreen) await shell.requestFullscreen(); else options.notify?.(u.fullscreenUnsupported); } catch { options.notify?.(u.fullscreenDenied); } });
  document.addEventListener('fullscreenchange', () => { const u = ui(); $('c3fullscreen').setAttribute('aria-label', document.fullscreenElement ? u.exitFullscreen : u.enterFullscreen); resize(); });
  $('c3menuButton').addEventListener('click', () => openMenu('upgrades'));
  $('c3questHint').addEventListener('click', () => openMenu('quests'));
  $('c3mapButton').addEventListener('click', () => openMenu('map'));
  $('c3startHelp').addEventListener('click', () => openMenu('help'));
  $('c3closeMenu').addEventListener('click', closeMenu);
  document.querySelectorAll('[data-tab]').forEach(button => {
    button.addEventListener('click', () => { audioPreview = false; if(world.mode !== 'playing') audio.pause(); currentTab = button.dataset.tab; renderMenu(); $('c3panel').scrollTop = 0; button.focus(); });
    button.addEventListener('keydown', e => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault(); const tabs = [...document.querySelectorAll('[data-tab]')]; let i = tabs.indexOf(button); i = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; currentTab = tabs[i].dataset.tab; renderMenu(); tabs[i].focus(); });
  });
  const blockedKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'Digit1', 'Digit2', 'Digit3', 'KeyE', 'KeyP']);
  shell.addEventListener('keydown', e => {
    if ($('c3dialog').open) return;
    if (!focused) return;
    if(e.code === 'Escape' && mouseLook.locked()) return;
    if(e.code === 'KeyL' && !e.repeat && world.mode === 'playing' && desktopMouse.matches){e.preventDefault();mouseMode='free';remember('h3h.cosmic.mouse',mouseMode);if(mouseLook.locked())mouseLook.release();else mouseLook.request();return;}
    if (e.code === 'KeyP' || (e.code === 'Escape' && !document.fullscreenElement)) { e.preventDefault(); if (world.mode === 'playing') pause(); else begin(); return; }
    if (world.mode !== 'playing') return;
    if (blockedKeys.has(e.code)) e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat) { openMenu('upgrades'); return; }
    keys.add(e.code);
    const skill = {ShiftLeft: 'dash', ShiftRight: 'dash', Digit1: 'laser', Digit2: 'shield', Digit3: 'wave'}[e.code];
    if (skill && !e.repeat) world.useSkill(skill, readInput());
  });
  addEventListener('keyup', e => keys.delete(e.code));
  document.querySelectorAll('[data-skill]').forEach(button => {
    if (button.dataset.hold) {
      button.addEventListener('click', e => { if (e.detail === 0) world.useSkill(button.dataset.skill, readInput()); });
    } else bindAbilityButton(button, () => world.useSkill(button.dataset.skill, readInput()));
  });
  document.querySelectorAll('[data-hold]').forEach(button => {
    button.addEventListener('pointerdown', e => { if (world.mode !== 'playing') return; e.preventDefault(); holds[button.dataset.hold] = true; if (button.dataset.hold === 'fire') world.useSkill('laser'); button.classList.add('held'); button.setPointerCapture(e.pointerId); canvas.focus({preventScroll: true}); });
    const release = () => { holds[button.dataset.hold] = false; button.classList.remove('held'); };
    button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
  });
  function setZoom(value) {
    world.data.cameraZoom = clamp(value, CAMERA.min, CAMERA.max);
    $('c3zoomValue').textContent = `${(1 / world.data.cameraZoom).toFixed(1)}×`;
  }
  $('c3zoomIn').addEventListener('click', () => { setZoom(world.data.cameraZoom / 1.2); saveGame(); });
  $('c3zoomOut').addEventListener('click', () => { setZoom(world.data.cameraZoom * 1.2); saveGame(); });
  canvas.addEventListener('wheel', e => { if (!focused) return; e.preventDefault(); setZoom(world.data.cameraZoom * Math.exp(clamp(e.deltaY,-150,150) * .002)); }, {passive:false});
  const pinchLength = () => { const p = [...cameraPointers.values()]; return p.length >= 2 ? Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y) : 0; };
  canvas.addEventListener('pointerdown', e => {
    if (world.mode !== 'playing') return; e.preventDefault();
    if(e.pointerType === 'mouse' && mouseMode === 'free' && canvas.requestPointerLock){mouseLook.request();canvas.focus({preventScroll:true});return;}
    cameraPointers.set(e.pointerId,{x:e.clientX,y:e.clientY}); lookPointer=e.pointerId; lastPointer={x:e.clientX,y:e.clientY};
    pinchDistance=pinchLength(); canvas.setPointerCapture(e.pointerId); canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove', e => {
    if(mouseLook.locked())return;
    if (!cameraPointers.has(e.pointerId) || world.mode !== 'playing') return;
    if (e.pointerType === 'touch') e.preventDefault();
    cameraPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (cameraPointers.size >= 2) { const distance=pinchLength(); if (pinchDistance>5 && distance>5) setZoom(world.data.cameraZoom*pinchDistance/distance); pinchDistance=distance; return; }
    world.player.yaw += (e.clientX-lastPointer.x)*.004;
    world.player.pitch=clamp(world.player.pitch-(e.clientY-lastPointer.y)*.004,-1.3,1.3); lastPointer={x:e.clientX,y:e.clientY};
  });
  const releaseLook=e=>{ cameraPointers.delete(e.pointerId); pinchDistance=0; const entry=[...cameraPointers.entries()][0]; lookPointer=entry?.[0]??null; if(entry)lastPointer=entry[1]; };
  canvas.addEventListener('pointerup',releaseLook); canvas.addEventListener('pointercancel',releaseLook); canvas.addEventListener('lostpointercapture',releaseLook); canvas.addEventListener('contextmenu',e=>e.preventDefault());
  setZoom(world.data.cameraZoom);
  const joystick = $('c3joystick');
  function moveStick(e) { const r = joystick.getBoundingClientRect(), max = r.width * .32, dx = (e.clientX - r.left - r.width / 2) / max, dy = (e.clientY - r.top - r.height / 2) / max, magnitude = Math.max(1, Math.hypot(dx, dy)); stick.x = dx / magnitude; stick.y = -dy / magnitude; $('c3stick').style.transform = `translate(${stick.x * max}px,${-stick.y * max}px)`; }
  joystick.addEventListener('pointerdown', e => { if (world.mode !== 'playing' || joystickPointer !== null) return; e.preventDefault(); joystickPointer = e.pointerId; joystick.setPointerCapture?.(e.pointerId); moveStick(e); });
  joystick.addEventListener('pointermove', e => { if (e.pointerId === joystickPointer) moveStick(e); });
  const releaseStick = e => { if (e.pointerId !== joystickPointer) return; joystickPointer = null; stick.x = stick.y = 0; $('c3stick').style.transform = ''; };
  joystick.addEventListener('pointerup', releaseStick); joystick.addEventListener('pointercancel', releaseStick); joystick.addEventListener('lostpointercapture', releaseStick);
  function suspend() { audioPreview = false; menuWasPlaying = false; if (world.mode === 'playing') pause(); else { audio.pause(); clearInput(); saveGame(); } }
  addEventListener('blur', suspend);
  addEventListener('pagehide', () => { audio.pause(); saveGame(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else ensureFrame(); });
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) ensureFrame(); else if (world.mode === 'playing') pause(); }, {threshold: .05}).observe(shell);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost = true; pause(); $('c3description').textContent = ui().contextLostDesc; $('c3start').disabled = true; });

  function trackedQuest() { const d=world.data; return QUESTS.find(q=>q.id===d.pinnedQuest&&!d.claimed.includes(q.id)) || QUESTS.find(q=>!d.claimed.includes(q.id)&&world.questProgress(q)>=q.target) || QUESTS.find(q=>!d.claimed.includes(q.id)); }
  function renderMenu() {
    const d = world.data, lang = getCosmicLang(), u = ui();
    $('c3menuTitle').textContent = u.menuTitles[currentTab] || u.menuTitles.default;
    $('c3menuStats').innerHTML = `<div>✦ ${number(d.stardust)} <span>${u.stardustLabel}</span></div><div>◇ ${number(d.questCurrency)} <span>${u.questTokensLabel}</span></div>`;
    document.querySelectorAll('[data-tab]').forEach(b => { const chosen = b.dataset.tab === currentTab; b.setAttribute('aria-selected', String(chosen)); b.tabIndex = chosen ? 0 : -1; });
    $('c3panel').setAttribute('aria-labelledby', `c3tab-${currentTab}`);
    let html = '';
    if (currentTab === 'flight') {
      const quest = trackedQuest(), lq = quest ? cosmicQuest(quest, lang) : null, z = zoneInfo(world.zone);
      html = `<div class="c3-flight-stats"><div><small>${u.statPlanet}</small><strong>${u.statLevel(d.level)}</strong></div><div><small>${u.statZone}</small><strong>${z.name}</strong></div><div><small>${u.statSpeed}</small><strong>${Math.round(length(world.player.velocity))} ${u.speedUnit}</strong></div><div><small>${u.statChain}</small><strong>${world.chain} · ×${world.multiplier.toFixed(2)}</strong></div></div><p class="c3-panel-intro">${lq ? lq.title + ' · ' + number(world.questProgress(quest)) + ' / ' + quest.target : u.allStoriesDone}</p><div class="c3-contracts"><button data-menu-link="quests">${u.btnQuestsRewards}</button><button data-menu-link="map">${u.btnMapBeacons}</button></div><div class="c3-settings-row"><label for="c3hudMode">${u.labelHudMode}</label><select id="c3hudMode"><option value="auto">${u.optHudAuto}</option><option value="compact">${u.optHudCompact}</option><option value="full">${u.optHudFull}</option></select></div><div class="c3-settings-row"><label for="c3flightZoom">${u.labelCameraZoom}</label><input id="c3flightZoom" type="range" min="${CAMERA.min}" max="${CAMERA.max}" step="0.05" value="${d.cameraZoom}"></div><div class="c3-settings-row"><label for="c3quality">${u.labelQuality}</label><select id="c3quality"><option value="auto">${u.optQualAuto}</option><option value="high">${u.optQualHigh}</option><option value="low">${u.optQualLow}</option></select></div><p class="c3-save-note">${u.mobileFlightNote}</p>`;
    } else if (currentTab === 'quests') {
      html = `<p class="c3-panel-intro">${u.questsIntro}</p>`;
      const contract = contractInfo(world);
      html += `<h4 class="c3-panel-title">${u.expeditionsHeading}</h4><p class="c3-panel-intro">${u.expeditionsIntro}</p>`;
      if (contract) {
        const lc = cosmicContract(contract, lang);
        html += `<article class="c3-row"><div><h4>${lc.name}</h4><p>${lc.description}: ${number(contract.progress)} / ${number(contract.target)}</p><span class="c3-reward">◇ ${contract.tokens} · ✦ ${contract.dust} ${u.beforeTalentBonus}</span></div><button data-contract-claim ${contract.progress < contract.target ? 'disabled' : ''}>${u.btnClaim}</button><button data-contract-cancel aria-label="${u.cancelExpeditionAria}">×</button></article>`;
      } else {
        html += `<div class="c3-contracts">${CONTRACTS.map(c => { const lc = cosmicContract(c, lang); return `<button data-contract="${c.id}">${lc.name} ↗</button>`; }).join('')}</div>`;
      }
      const readyCount = QUESTS.filter(q => !d.claimed.includes(q.id) && world.questProgress(q) >= q.target).length;
      html += `<h4 class="c3-panel-title">${u.storiesHeading(d.claimed.length, QUESTS.length)}</h4><div class="c3-filters" aria-label="${u.questFilterAria}">${[['active', u.questFilters.active],['ready', u.questFilters.ready(readyCount)],['done', u.questFilters.done],['all', u.questFilters.all]].map(([id,label])=>`<button data-quest-filter="${id}" aria-pressed="${questFilter===id}">${label}</button>`).join('')}</div>`;
      if(readyCount) html += `<button class="c3-claim-all" data-claim-all>${u.claimAllBtn(readyCount)}</button>`;
      const filtered=QUESTS.filter(q=>questFilter==='all'||(questFilter==='done'?d.claimed.includes(q.id):!d.claimed.includes(q.id)&&(questFilter!=='ready'||world.questProgress(q)>=q.target))).sort((a,b)=>(world.questProgress(b)>=b.target)-(world.questProgress(a)>=a.target));
      html += filtered.map(q => { const lq = cosmicQuest(q, lang), value=world.questProgress(q),claimed=d.claimed.includes(q.id),ready=value>=q.target,pinned=d.pinnedQuest===q.id;return `<article class="c3-row"><div><h4>${lq.title}</h4><p>${lq.description} · ${number(value)} / ${q.target}</p><div class="c3-meter"><i style="width:${value/q.target*100}%"></i></div><span class="c3-reward">◇ ${q.reward} ${u.tokensWord}</span></div><div class="c3-row-actions">${claimed?`<span class="c3-earned">${u.claimedTag}</span>`:`<button data-claim="${q.id}" ${ready?'class="ready"':'disabled'}>${ready?u.btnClaim:u.inProgressTag}</button><button class="c3-pin" data-pin="${q.id}" aria-pressed="${pinned}">${pinned?u.trackedTag:u.trackBtn}</button>`}</div></article>`;}).join('') || `<p class="c3-panel-intro">${u.questsEmpty}</p>`;
    } else if (currentTab === 'upgrades') {
      html = `<p class="c3-panel-intro">${u.upgradesIntro(d.level, world.minSize.toFixed(2))}</p>`;
      html += UPGRADES.map(up => { const lu = cosmicUpgrade(up, lang), rank = d.upgrades[up.id], cost = upgradeCost(up.id, rank), max = rank >= up.max, locked = d.level < (up.level || 1); return `<article class="c3-row"><div><h4>${lu.name} <small>${rank} / ${up.max}</small></h4><p>${lu.detail}${up.level ? u.fromLevel(up.level) : ''}</p></div><button type="button" data-upgrade="${up.id}" ${locked || max || d.stardust < cost ? 'disabled' : ''}>${locked ? u.levelReq(up.level) : max ? u.maxTag : `✦ ${cost}`}</button></article>`; }).join('');
      html += `<h4 class="c3-panel-title">${u.talentsHeading(d.talentPoints)}</h4><p class="c3-panel-intro">${u.talentsIntro}</p>`;
      html += TALENTS.map(t => cosmicTalent(t, lang)).map(({id, name, detail}) => `<article class="c3-row"><div><h4>${name} <small>${d.talents[id]} / 8</small></h4><p>${detail}</p></div><button type="button" data-talent="${id}" ${d.talentPoints < 1 || d.talents[id] >= 8 ? 'disabled' : ''}>${u.onePointBtn}</button></article>`).join('');
    } else if (currentTab === 'cosmetics') {
      html = `<p class="c3-panel-intro">${u.cosmeticsIntro(COSMETICS.filter(c=>c.slot==='skin').length, d.owned.length)}</p><div class="c3-filters" aria-label="${u.cosmeticFilterAria}">${[['skin', u.cosmeticFilters.skin],['trail', u.cosmeticFilters.trail],['aura', u.cosmeticFilters.aura],['ring', u.cosmeticFilters.ring],['satellite', u.cosmeticFilters.satellite],['owned', u.cosmeticFilters.owned]].map(([id,label])=>`<button data-cosmetic-filter="${id}" aria-pressed="${cosmeticFilter===id}">${label}</button>`).join('')}</div><div class="c3-wardrobe">`;
      html += COSMETICS.filter(c=>cosmeticFilter==='owned'?d.owned.includes(c.id):c.slot===cosmeticFilter).map(c => { const lc = cosmicCosmetic(c, lang), owned=d.owned.includes(c.id),equipped=d.equipped[c.slot]===c.id;return `<article class="c3-look ${equipped?'equipped':''}"><div class="c3-cosmetic-swatch" style="--swatch:${c.color}" aria-hidden="true"></div><span class="c3-look-state">${equipped?u.stateEquipped:owned?u.stateOwned:'◇ '+c.cost}</span><h4>${lc.name}</h4><p>${lc.description}</p><button data-cosmetic="${c.id}" ${(!owned&&d.questCurrency<c.cost)||(equipped&&c.slot==='skin')?'disabled':''}>${equipped?c.slot==='skin'?u.btnEquipped:u.btnUnequip:owned?u.btnEquip:u.btnUnlock(c.cost)}</button></article>`;}).join('')+'</div>';
    } else if (currentTab === 'audio') {
      const currentTrackLabel = cosmicTrackName(audio.track.id, audio.track.name, lang);
      html = `<p class="c3-panel-intro">${u.audioIntro}</p><div class="c3-settings-row"><label for="c3musicSelect">${u.labelMelody}</label><select id="c3musicSelect"><option value="auto">${u.optByZones}</option>${MUSIC_TRACKS.map(t=>`<option value="${t.id}">${cosmicTrackName(t.id, t.name, lang)}</option>`).join('')}</select></div><p class="c3-now-playing">${u.nowPlaying(currentTrackLabel, audio.track.bpm)}</p><div class="c3-settings-row"><label for="c3musicVolume">${u.labelMusicVol} <output id="c3musicPercent">${Math.round(audio.musicVolume*100)}%</output></label><input id="c3musicVolume" type="range" min="0" max="100" value="${Math.round(audio.musicVolume*100)}"></div><div class="c3-settings-row"><label for="c3fxVolume">${u.labelFxVol} <output id="c3fxPercent">${Math.round(audio.fxVolume*100)}%</output></label><input id="c3fxVolume" type="range" min="0" max="100" value="${Math.round(audio.fxVolume*100)}"></div><div class="c3-contracts"><button id="c3listen">${audioPreview?u.btnStopPreview:u.btnListen}</button><button id="c3testFx">${u.btnTestFx}</button><button id="c3soundToggle">${audio.enabled?u.btnMuteAll:u.btnEnableSound}</button></div><p class="c3-save-note">${u.audioSaveNote}</p>`;
    } else if (currentTab === 'map') {
      html = `<p class="c3-panel-intro">${u.mapIntro}</p><div class="c3-zone-grid">`;
      html += ZONES.map(rawZ => { const z = cosmicZone(rawZ, lang); return `<article class="c3-zone-card" style="--zone:${z.color}"><small>0${z.id + 1} / ${world.zone === z.id ? u.zoneHere : d.stats.zones.includes(z.id) ? u.zoneOpen : u.zoneAhead}</small><h4>${z.name}</h4><p>${z.mood}</p><button type="button" data-destination="${z.id}">${u.btnSetWaypoint}</button></article>`; }).join('') + '</div>';
      html += `<h4 class="c3-panel-title">${u.atlasHeading(d.discoveries.length)}</h4><p class="c3-panel-intro">${u.atlasIntro}</p>`;
      html += LANDMARKS.map(l => { const lname = cosmicLandmarkName(l.id, l.name, lang), z = zoneInfo(l.zone); return `<article class="c3-row"><div><h4>${lname}</h4><p>${z.short} · ${number(length(delta(l.position,world.player.position)))} ${u.metersUnit}${d.discoveries.includes(l.id)?u.scannedSuffix:''}</p></div><button data-landmark="${l.id}">${u.btnWaypoint}</button>${d.discoveries.includes(l.id)?`<button data-travel="${l.id}">${u.btnFastTravel}</button>`:''}</article>`; }).join('');
      if(world.phenomena.length) html += `<h4 class="c3-panel-title">${u.eventsNearbyHeading}</h4>`+world.phenomena.filter(e=>!e.completed).map(e=>`<article class="c3-row"><div><h4>${eventName(e.kind)}</h4><p>${number(length(delta(e.position,world.player.position)))} ${u.metersUnit}</p></div><button data-event="${e.id}">${u.btnFlyToEvent}</button></article>`).join('');
    } else {
      const helpDl = u.helpItems.map(([dt, dd]) => `<dt>${dt}</dt><dd>${dd}</dd>`).join('');
      html = `<p class="c3-panel-intro">${u.helpIntro}</p><dl class="c3-help-grid">${helpDl}</dl><p class="c3-panel-intro">${u.helpCombat}</p><p class="c3-panel-intro">${u.helpSystems}</p><div class="c3-settings-row"><label for="c3quality">${u.labelQuality}</label><select id="c3quality"><option value="auto">${u.optQualAuto}</option><option value="high">${u.optQualHigh}</option><option value="low">${u.optQualLow}</option></select></div><p class="c3-save-note${!saves.available ? ' error' : ''}">${translateCosmicSaveMessage(saves.message, lang) || u.helpSaveDefault}</p><div class="c3-contracts"><button id="c3export">${u.btnExportSave}</button><label class="c3-import">${u.btnImportSave}<input id="c3import" type="file" accept=".json,application/json"></label></div><p class="c3-save-note">${u.helpTransferNote}</p>`;
    }
    if(currentTab === 'flight' && desktopMouse.matches) html += `<div class="c3-settings-row"><label for="c3mouseMode">${u.labelPcCamera}</label><select id="c3mouseMode"><option value="free">${u.optMouseFree}</option><option value="drag">${u.optMouseDrag}</option></select></div><p class="c3-save-note">${u.pcCameraNote}</p>`;
    $('c3panel').innerHTML = html;
    if($('c3mouseMode')) { $('c3mouseMode').value=mouseMode; $('c3mouseMode').addEventListener('change',e=>{mouseMode=e.target.value;remember('h3h.cosmic.mouse',mouseMode);mouseLook.release();}); }
    $('c3panel').querySelectorAll('[data-quest-filter]').forEach(b=>b.addEventListener('click',()=>{questFilter=b.dataset.questFilter;renderMenu();}));
    $('c3panel').querySelectorAll('[data-cosmetic-filter]').forEach(b=>b.addEventListener('click',()=>{cosmeticFilter=b.dataset.cosmeticFilter;renderMenu();}));
    $('c3panel').querySelectorAll('[data-pin]').forEach(b=>b.addEventListener('click',()=>mutate(()=>{world.data.pinnedQuest=world.data.pinnedQuest===b.dataset.pin?null:b.dataset.pin;return true;})));
    $('c3panel').querySelector('[data-claim-all]')?.addEventListener('click',()=>mutate(()=>{let changed=false;for(const q of QUESTS)if(world.claimQuest(q.id))changed=true;return changed;}));
    if($('c3musicSelect')){
      $('c3musicSelect').value=audio.preset;$('c3musicSelect').addEventListener('change',e=>{audio.setPreset(e.target.value);renderMenu();});
      for(const [id,channel] of [['c3musicVolume','music'],['c3fxVolume','fx']])$(id).addEventListener('input',e=>{audio.setVolume(channel,Number(e.target.value)/100);$(channel==='music'?'c3musicPercent':'c3fxPercent').textContent=e.target.value+'%';});
      $('c3listen').addEventListener('click',async()=>{if(audioPreview){audioPreview=false;audio.pause();}else{if(!audio.enabled)audio.toggle();audioPreview=await audio.start();}syncAudio();renderMenu();});
      $('c3testFx').addEventListener('click',async()=>{if(!audio.enabled)audio.toggle();if(!audio.ctx)await audio.start();if(!audioPreview)audio.pause();audio.effect('reward');syncAudio();});
      $('c3soundToggle').addEventListener('click',()=>{audio.toggle();syncAudio();renderMenu();});
    }

    $('c3panel').querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => mutate(() => world.claimQuest(b.dataset.claim))));
    $('c3panel').querySelectorAll('[data-upgrade]').forEach(b => b.addEventListener('click', () => mutate(() => world.buyUpgrade(b.dataset.upgrade))));
    $('c3panel').querySelectorAll('[data-talent]').forEach(b => b.addEventListener('click', () => mutate(() => world.spendTalent(b.dataset.talent))));
    $('c3panel').querySelectorAll('[data-cosmetic]').forEach(b => b.addEventListener('click', () => mutate(() => world.buyCosmetic(b.dataset.cosmetic))));
    $('c3panel').querySelectorAll('[data-destination]').forEach(b => b.addEventListener('click', () => { const z = zoneInfo(Number(b.dataset.destination)); destination = {position: z.center, zoneId: z.id, label: z.name, kind: 'zone', zone: z.id}; closeMenu(); const u2 = ui(); notice(u2.waypointChosen, u2.flyToMarker(z.name), 5); }));
    $('c3panel').querySelectorAll('[data-contract]').forEach(b=>b.addEventListener('click',()=>mutate(()=>startContract(world,b.dataset.contract))));
    $('c3panel').querySelector('[data-contract-claim]')?.addEventListener('click',()=>mutate(()=>claimContract(world)));
    $('c3panel').querySelector('[data-contract-cancel]')?.addEventListener('click',()=>mutate(()=>{world.data.contract=null;return true;}));
    $('c3panel').querySelectorAll('[data-event]').forEach(b=>b.addEventListener('click',()=>{const e=world.phenomena.find(e=>e.id===Number(b.dataset.event));if(e){destination={position:e.position,eventKind:e.kind,label:eventName(e.kind),kind:'event',eventId:e.id,until:elapsed+Math.max(0,e.ttl-e.age)};closeMenu();}}));
    $('c3panel').querySelectorAll('[data-landmark]').forEach(b=>b.addEventListener('click',()=>{const l=LANDMARKS.find(l=>l.id===b.dataset.landmark);destination={position:l.position,landmarkId:l.id,label:cosmicLandmarkName(l.id, l.name),kind:'landmark'};closeMenu();}));
    $('c3panel').querySelectorAll('[data-travel]').forEach(b=>b.addEventListener('click',()=>{if(travelTo(world,b.dataset.travel)){destination=null;renderer.camera.position.set(0,8,30);saveGame();closeMenu();}}));
    $('c3export')?.addEventListener('click',()=>{
      const blob=new Blob([JSON.stringify(world.snapshot(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='H3H-Cosmic-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    $('c3import')?.addEventListener('change',async e=>{
      const file=e.target.files[0];if(!file)return;
      const u2 = ui();
      try {
        if(file.size>200000)throw Error(u2.errFileTooBig);
        const raw=JSON.parse(await file.text());
        if(!raw || !Number.isFinite(raw.version) || !Number.isFinite(raw.level) || !raw.stats || !Array.isArray(raw.owned))throw Error(u2.errNotCosmicSave);
        const imported=validateState(raw); if(!confirm(u2.confirmImport))return;
        if(!saves.save(imported))throw Error(u2.errSaveImportBlocked);
        importingSave=true; location.reload();
      }catch(error){options.notify?.(error.message==='NEWER_SAVE'?u2.errNewerVersion:error.message);}
    });
    document.querySelectorAll('[data-menu-link]').forEach(b => b.addEventListener('click', () => { currentTab = b.dataset.menuLink; renderMenu(); $('c3panel').focus(); }));
    if ($('c3hudMode')) { $('c3hudMode').value = hudMode; $('c3hudMode').addEventListener('change', e => { hudMode = e.target.value; applyHudMode(); remember('h3h.cosmic.hud', hudMode); }); }
    if ($('c3flightZoom')) $('c3flightZoom').addEventListener('input', e => { setZoom(Number(e.target.value)); saveGame(); });
    if ($('c3quality')) { $('c3quality').value = renderer?.quality || 'auto'; $('c3quality').addEventListener('change', e => { renderer?.setQuality(e.target.value); remember('h3h.cosmic.quality', e.target.value); }); }
  }
  function mutate(action) { if (action()) { saveGame(); processEvents(); renderMenu(); updateHud(); $('c3panel').focus({preventScroll: true}); } }
  function processEvents() {
    const lang = getCosmicLang(), u = ui();
    for (const e of world.drainEvents()) {
      renderer?.onEvent(e);
      if (e.type === 'chain') { audio.effect('chain'); notice(u.chainTitle(e.count), u.chainBody(world.multiplier.toFixed(2)), 3); }
      if (e.type === 'relicComplete') { audio.effect('relic'); notice(u.relicTitle, u.relicBody, 5); saveGame(); }
      if (e.type === 'pulseCaught') { audio.effect('pulseCaught'); notice(u.pulseCaughtTitle, u.pulseCaughtBody, 3); }
      if (e.type === 'pulse') audio.effect('pulse');
      if (e.type === 'talent') audio.effect('upgrade');
      if (e.type === 'collect') audio.collect(world.flow, e.event);
      if (e.type === 'zone') { audio.setZone(e.zone); const z = zoneInfo(e.zone); notice(z.name, z.mood, 5); saveGame(); }
      if (e.type === 'level') { audio.effect('level'); notice(u.levelUpTitle(e.level), u.levelUpBody, 5); }
      if (e.type === 'phenomenon') { audio.effect('phenomenon'); const en = eventName(e.kind); notice(en, e.kind === 'pulsar' ? u.pulsarHint : e.kind === 'relic' ? u.relicHint : u.phenomenonHint, 7); if (!destination || destination.kind === 'event') destination = {position: e.position, eventId: e.id, eventKind: e.kind, label: en, kind: 'event', until: elapsed + (e.kind === 'rift' ? 85 : e.kind === 'comet' ? 42 : 65)}; }
      if (e.type === 'discovery') { audio.effect('discovery'); const lm = LANDMARKS.find(l => l.id === e.id || l.name === e.name); notice(lm ? cosmicLandmarkName(lm.id, lm.name, lang) : e.name, u.discoveryBody, 6); if(destination?.kind === 'landmark') destination = null; saveGame(); }
      if (e.type === 'riftComplete') { audio.effect('reward'); notice(u.riftCompleteTitle, u.riftCompleteBody, 5); saveGame(); }
      if (e.type === 'checkpoint') audio.effect('checkpoint');
      if (e.type === 'checkpoint') notice(u.checkpointTitle(e.stage), u.checkpointBody, 3);
      if (e.type === 'travel') audio.effect('travel');
      if (e.type === 'travel') { const lm = LANDMARKS.find(l => l.id === e.id || l.name === e.name); notice(u.travelTitle, lm ? cosmicLandmarkName(lm.id, lm.name, lang) : e.name, 4); }
      if (e.type === 'hit') { audio.effect('hit'); notice(u.hitTitle, u.hitBody, 4); }
      if (e.type === 'skill') audio.effect(e.id);
      if (e.type === 'laser' && e.hit) hitUntil = elapsed + .25;
      if (['impact', 'destroy', 'block', 'warning'].includes(e.type)) audio.effect(e.type);
      if (e.type === 'warning' && !warningShown) { warningShown = true; notice(u.warningTitle, u.warningBody, 6); }
      if (e.type === 'reward') { audio.effect('reward'); notice(u.rewardTitle(e.amount), u.rewardBody, 5); }
      if (e.type === 'upgrade') { audio.effect('upgrade'); const up = cosmicUpgrade(UPGRADES.find(x => x.id === e.id), lang); notice(u.upgradeTitle, u.upgradeBody(up.name, world.data.upgrades[e.id]), 4); }
      if (e.type === 'cosmetic') { audio.effect('cosmetic'); const c = cosmicCosmetic(COSMETICS.find(x => x.id === e.id), lang); notice(u.cosmeticTitle, c.name, 4); }
    }
  }
  function updateGuidance() {
    if (!hasStarted || world.mode !== 'playing') return;
    const d = world.data;
    const step = d.stats.orbs < 20 ? 0 : !d.claimed.includes('first_light') ? 1 : d.level < 3 || !d.claimed.includes('grow') ? 2 : d.owned.length < 2 ? 3 : d.stats.eventOrbs < 15 ? 4 : d.stats.zones.length < 2 ? 5 : d.stats.asteroids < 3 ? 6 : 7;
    if (step === guidanceStep) return; guidanceStep = step;
    const hints = ui().guidance;
    if (hints[step] && step > d.guided) { d.guided = step; notice(...hints[step], 9); }
  }
  function updateHud() {
    const d = world.data, targetXP = xpForLevel(d.level), lang = getCosmicLang(), u = ui();
    $('c3level').textContent = String(d.level).padStart(2, '0'); $('c3xp').textContent = `${number(d.xp)} / ${targetXP} XP`; $('c3xpfill').style.width = `${d.xp / targetXP * 100}%`; $('c3xpbar').setAttribute('aria-valuenow', String(Math.floor(d.xp / targetXP * 100)));
    $('c3dust').textContent = number(d.stardust); $('c3tokens').textContent = number(d.questCurrency); $('c3zone').textContent = zoneInfo(world.zone).name;
    const q = trackedQuest(), lq = q ? cosmicQuest(q, lang) : null;
    $('c3questTitle').textContent = lq ? lq.title : u.freeFlight;
    $('c3questProgress').innerHTML = q ? `${world.questProgress(q) >= q.target ? u.claimRewardShort : `${number(world.questProgress(q))} / ${q.target}`} <b>→</b>` : u.allStoriesCompleteHtml;
    document.querySelectorAll('[data-skill]').forEach(b => {
      const id = b.dataset.skill, left = world.cooldowns[id], active = id === 'shield' ? world.shieldTime : id === 'dash' ? world.dashTime : 0;
      const skillName = cosmicSkillLabel(id, SKILLS[id].label, lang);
      b.classList.toggle('cooling', left > 0 && !active); b.classList.toggle('active', active > 0);
      b.style.setProperty('--cooldown', `${(active ? active / (id === 'dash' ? world.dashDuration : SKILLS[id].duration + (id === 'shield' ? d.upgrades.shield * .6 : 0)) : left / world.cooldownFor(id)) * 100}%`);
      const seconds = active || left;
      b.querySelector('small').textContent = seconds > 0 ? `${active ? '◉ ' : ''}${seconds < 1 ? seconds.toFixed(1) : Math.ceil(seconds)} ${u.secondsUnit}` : skillName;
      b.setAttribute('aria-label', active ? u.skillAriaActive(skillName, Math.ceil(active)) : left > 0 ? u.skillAriaCool(skillName, Math.ceil(left)) : u.skillAriaReady(skillName));
    });
    $('c3flowFill').style.width = `${world.flow * 100}%`;
    $('c3flowLabel').textContent = world.chain ? `${world.chain} · ×${world.multiplier.toFixed(2)}${world.resonance ? u.flowRadiance : ''}` : u.flowSilence;
    const relic=world.phenomena.find(e=>e.kind==='relic'&&!e.completed&&e.scanProgress>0);
    const pulsar=world.phenomena.find(e=>e.kind==='pulsar'&&length(delta(e.position,world.player.position))<90);
    $('c3scan').hidden = !world.scan&&!relic&&!pulsar;
    if(world.scan) {
      const lm = LANDMARKS.find(l => l.id === world.scan.id || l.name === world.scan.name);
      const scanName = lm ? cosmicLandmarkName(lm.id, lm.name, lang) : world.scan.name;
      $('c3scan').textContent = u.scanBeacon(scanName, Math.min(100, Math.floor(world.scan.progress / (3 - d.upgrades.scanner * .2) * 100)));
    }
    else if(relic) $('c3scan').textContent = u.scanRelic(Math.min(100, Math.floor(relic.scanProgress / (5 - d.upgrades.scanner * .2) * 100)));
    else if(pulsar) $('c3scan').textContent = u.scanPulsar(Math.max(0, pulsar.emission).toFixed(1), world.shieldTime > 0);
    $('c3speed').textContent = `${Math.round(length(world.player.velocity))} ${u.speedUnit}${world.dashTime > 0 ? u.speedDash : world.boosting ? u.speedBoost : ''}`;
    $('c3boost').classList.toggle('held', world.boosting);
    $('c3flightHint').textContent = matchMedia('(pointer: coarse)').matches ? u.hintTouch : u.hintDesktop;
    updateMap(); updateGuidance();
  }
  function updateMap() {
    if (shell.classList.contains('c3-compact') || !focused) return;
    const c = $('c3map'), ctx = c.getContext('2d'); if (!ctx) return;
    const center = 80, radius = 69; ctx.clearRect(0, 0, 160, 160); ctx.save(); ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2); ctx.clip();
    const zoneRects = [[0, 80], [80, 80], [80, 0], [0, 0]];
    zoneRects.forEach(([x, y], i) => { ctx.fillStyle = ZONES[i].color + '18'; ctx.fillRect(x, y, 80, 80); ctx.fillStyle = ZONES[i].color + '8c'; ctx.font = '12px Arial'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x + 40, y + 46); });
    ctx.strokeStyle = '#b6cbd233'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(80, 10); ctx.lineTo(80, 150); ctx.moveTo(10, 80); ctx.lineTo(150, 80); ctx.stroke();
    for (const l of LANDMARKS) { ctx.fillStyle=world.data.discoveries.includes(l.id)?'#d7ffcf':'#f5cf97'; ctx.beginPath(); ctx.arc(80+l.position.x/WORLD.half*66,80+l.position.z/WORLD.half*66,2,0,Math.PI*2); ctx.fill(); }
    const x = 80 + world.player.position.x / WORLD.half * 66, y = 80 + world.player.position.z / WORLD.half * 66;
    ctx.translate(x, y); ctx.rotate(world.player.yaw); ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fillStyle = '#eeffff'; ctx.fill(); ctx.restore();
  }
  function updateDestination() {
    if (!destination || !focused || world.mode !== 'playing') { $('c3nav').hidden = true; return; }
    if (destination.until && elapsed > destination.until) { destination = null; $('c3nav').hidden = true; return; }
    if (destination.eventId) { const event = world.phenomena.find(e => e.id === destination.eventId); if (event) destination.position = event.position; else {destination=null;$('c3nav').hidden=true;return;} }
    const d = delta(destination.position, world.player.position), distance = length(d);
    if (destination.kind === 'zone' && distance < 25) { const zLabel = destination.zoneId != null ? zoneInfo(destination.zoneId).name : destination.label; notice(ui().arrivedTitle, zLabel, 4); destination = null; $('c3nav').hidden = true; return; }
    const p = renderer.project(destination.position); let x = p.x, y = p.y;
    if (!p.front) { const angle = Math.atan2(d.x, -d.z) - world.player.yaw; x = renderer.width * (.5 + Math.sin(angle) * .42); y = renderer.height * .35; }
    x = clamp(x, 68, renderer.width - 68); y = clamp(y, Math.min(205, renderer.height * .28), Math.max(renderer.height * .55, renderer.height - 220));
    const destLabel = destination.kind === 'zone' && destination.zoneId != null
      ? zoneInfo(destination.zoneId).name
      : destination.kind === 'landmark' && destination.landmarkId
        ? cosmicLandmarkName(destination.landmarkId, destination.label)
        : destination.kind === 'event' && destination.eventKind
          ? eventName(destination.eventKind)
          : destination.label;
    $('c3nav').style.left = `${x}px`; $('c3nav').style.top = `${y}px`; $('c3nav').hidden = false; $('c3navText').textContent = `${destLabel} · ${Math.round(distance)} ${ui().metersUnit}`;
  }
  function updateAim() {
    const reticle = $('c3reticle');
    if (!focused || world.mode !== 'playing') { reticle.hidden = true; return; }
    const aim = world.aim(), p = renderer.project(aim.to);
    reticle.hidden = !p.front || p.x < 20 || p.x > renderer.width - 20 || p.y < 20 || p.y > renderer.height - 20;
    reticle.style.left = `${p.x}px`; reticle.style.top = `${p.y}px`;
    reticle.classList.toggle('locked', !!aim.target); reticle.classList.toggle('hit', elapsed < hitUntil);
    $('c3aimInfo').hidden = !aim.target;
    if (aim.target) {
      const u = ui();
      $('c3aimLabel').textContent = `${aim.type === 'enemy' ? u.aimEnemy : u.aimAsteroid} · ${Math.round(aim.distance)} ${u.metersUnit}`;
      $('c3targetHealth').style.width = `${aim.target.hp / aim.target.maxHp * 100}%`;
    }
  }
  function tick(now) {
    runningFrame = 0;
    if (document.hidden || (!visible && !focused) || !renderer || contextLost) return;
    if (world.mode !== 'playing' && now - last < 1000 / 30) { runningFrame = requestAnimationFrame(tick); return; }
    const dt = Math.min(.04, Math.max(0, (now - last) / 1000)); last = now; elapsed += dt;
    if (world.mode === 'playing') {
      world.update(dt, readInput());
      processEvents(); audio.update(world.flow); saveClock += dt;
      if (saveClock > 6) { saveClock = 0; saveGame(); }
    }
    if (audioPreview && world.mode !== 'playing') audio.update(.55);
    renderer.calm = calm(); renderer.draw(dt, elapsed);
    hudClock += dt; if (world.mode === 'playing' && hudClock > .16) { updateHud(); hudClock = 0; }
    updateAim(); updateDestination(); if (noticeUntil && elapsed > noticeUntil) $('c3notice').hidden = true;
    runningFrame = requestAnimationFrame(tick);
  }
  function ensureFrame() { if (!runningFrame && renderer && !contextLost && !document.hidden && (visible || focused)) { last = performance.now(); runningFrame = requestAnimationFrame(tick); } }
  window.addEventListener('h3h:langchange', () => {
    applyCosmicStaticDom(getCosmicLang());
    syncAudio();
    syncOverlayCopy();
    updateHud();
    if ($('c3dialog').open) renderMenu();
  });
  updateHud(); ensureFrame();
  return {audio, world, pause, renderer};
}

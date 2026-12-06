import {mountVisualEditor} from './visual.mjs';
import {readDraft, writeDraft, removeDraft} from './draft.mjs';
import {createContentRenderer} from '../content.mjs';
const localDraftStorage = {getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value), removeItem: key => localStorage.removeItem(key)};
let visualEditor = null;
let pendingDraft = null, draftTimer = 0, entrySnapshot = '';
const busyControls = new Map();
const $ = id => document.getElementById(id);
const MAX_FILE = 4 * 1024 * 1024;
const icons = {text: '✎', link: '↗', image: '▧', file: '↓'};
const state = {content: null, revision: 'default', files: [], dirty: false, nonce: '', busy: false, serverContent: null};

async function request(url, options = {}) {
  const response = await fetch(url, {credentials: 'same-origin', ...options});
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(data.error || `HTTP_${response.status}`);
    error.status = response.status;
    error.retryAfter = response.headers.get('retry-after');
    throw error;
  }
  return {data, response};
}

function message(node, text = '', type = '') {
  node.textContent = text;
  node.classList.toggle('error', type === 'error');
  node.classList.toggle('success', type === 'success');
}

function errorText(error) {
  return ({WAIT: 'Новый код можно запросить через несколько секунд.', RATE_LIMIT: 'Слишком много попыток. Попробуй позже.', DELIVERY_FAILED: 'Не удалось отправить код в Telegram.', CODE_INVALID: 'Код неверный или уже истёк.', AUTH: 'Сессия закончилась. Войди снова.', VERSION_CONFLICT: 'Сайт изменён на другом устройстве. Твои правки сохранены в черновике; сначала сверь версии.', FILE_TOO_LARGE: 'Файл больше 4 МБ.', FILE_TYPE: 'Этот тип файла пока не поддерживается.', SERVER_ERROR: 'Сервер временно недоступен.'})[error.message] || 'Что-то не получилось. Попробуй ещё раз.';
}

function updateActions() {
  $('save').disabled = state.busy || !state.content || !state.dirty || !!pendingDraft;
  $('preview').disabled = state.busy || !state.content || !!pendingDraft;
  $('revert').disabled = state.busy || !state.dirty || !!pendingDraft;
  document.querySelectorAll('[data-panel]').forEach(panel => { panel.inert = state.busy || !state.content || !!pendingDraft; });
}
function setBusy(value) {
  if (state.busy === value) { updateActions(); return; }
  state.busy = value;
  if (value) { document.querySelectorAll('button,input,textarea,select').forEach(control => { busyControls.set(control,control.disabled); control.disabled=true; }); }
  else { for (const [control,disabled] of busyControls) if(control.isConnected) control.disabled=disabled; busyControls.clear(); }
  $('workspace').setAttribute('aria-busy',String(value)); updateActions();
}

async function session() {
  try {
    const {data} = await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/auth');
    if (!data.configured) {
      $('gateText').textContent = 'Telegram-бот не настроен. Сначала проверь BOT_TOKEN и CHAT_ID в настройках Netlify.';
      $('requestCode').hidden = true;
      message($('gateStatus'), 'Редактор закрыт, пока бот недоступен.', 'error');
      return;
    }
    if (data.authenticated) await openWorkspace();
  } catch (error) {
    message($('gateStatus'), errorText(error), 'error');
  }
}

async function askCode() {
  setBusy(true);
  message($('gateStatus'), 'Отправляю код…');
  try {
    const {data} = await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'request-code'})});
    state.nonce = data.nonce;
    $('requestCode').hidden = true;
    $('codeForm').hidden = false;
    $('code').value = '';
    $('code').focus();
    message($('gateStatus'), 'Код отправлен в Telegram.', 'success');
  } catch (error) {
    message($('gateStatus'), errorText(error), 'error');
  } finally {
    setBusy(false);
  }
}

$('requestCode').addEventListener('click', askCode);
$('newCode').addEventListener('click', askCode);
$('code').addEventListener('input', event => { event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6); });
$('codeForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!state.nonce || !/^\d{6}$/.test($('code').value)) return message($('gateStatus'), 'Введи шесть цифр из сообщения.', 'error');
  setBusy(true);
  message($('gateStatus'), 'Проверяю код…');
  try {
    await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'verify-code', nonce: state.nonce, code: $('code').value})});
    await openWorkspace();
  } catch (error) {
    message($('gateStatus'), errorText(error), 'error');
  } finally {
    setBusy(false);
  }
});

$('logout').addEventListener('click', async () => {
  if (state.dirty && !confirm('Выйти? Неопубликованные правки останутся в черновике на этом устройстве.')) return;
  persistDraft();
  try { await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'logout'})}); state.dirty = false; location.reload(); } catch (error) { message($('editorStatus'), errorText(error), 'error'); }
});

async function openWorkspace() {
  $('gate').hidden = true;
  $('workspace').hidden = false;
  $('logout').hidden = false;
  setBusy(true); message($('editorStatus'), 'Загружаю содержимое…');
  try {
    const [contentResult, mediaResult] = await Promise.all([request('https://iridescent-lolly-73cae4.netlify.app/api/content?admin=1'), request('https://iridescent-lolly-73cae4.netlify.app/api/admin/media')]);
    state.content = contentResult.data.content;
    state.revision = contentResult.response.headers.get('x-h3h-revision') || 'default';
    state.serverRevision = state.revision;
    state.files = mediaResult.data.files || [];
    state.serverContent = structuredClone(state.content);
    fillPage();
    renderEntries();
    renderMedia();
    markSaved();
    message($('editorStatus'));
    offerDraft();
  } catch (error) {
    message($('editorStatus'), errorText(error), 'error');
    if (error.status === 401) setTimeout(() => location.reload(), 900);
    else { $('conflictBanner').hidden = false; $('conflictBanner').querySelector('p').textContent = 'Не удалось загрузить содержимое. Проверь соединение и повтори загрузку.'; }
  } finally { setBusy(false); }
}

function getPath(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function setPath(object, path, value) {
  const parts = path.split('.');
  const last = parts.pop();
  const target = parts.reduce((item, key) => item[key], object);
  target[last] = value;
}

function fillPage() {
  document.querySelectorAll('[data-path]').forEach(input => { input.value = getPath(state.content, input.dataset.path) ?? ''; });
  $('updatedAt').textContent = state.content.updatedAt ? `Обновлено ${new Date(state.content.updatedAt).toLocaleString('ru-RU', {dateStyle: 'short', timeStyle: 'short'})}` : 'Ещё не редактировалось';
  visualEditor?.sync();
}

function collectPage() {
  document.querySelectorAll('[data-path]').forEach(input => setPath(state.content, input.dataset.path, input.value));
}

function markDirty() {
  if (!state.content) return;
  state.dirty = true;
  document.querySelector('.save-state').classList.add('dirty');
  $('saveLabel').textContent = 'Не опубликовано';
  visualEditor?.changed();
  updateActions(); clearTimeout(draftTimer); draftTimer = setTimeout(persistDraft, 350);
}

function markSaved() {
  state.dirty = false;
  document.querySelector('.save-state').classList.remove('dirty');
  $('saveLabel').textContent = 'На сайте актуальная версия';
  updateActions();
  $('updatedAt').textContent = state.content.updatedAt ? `Обновлено ${new Date(state.content.updatedAt).toLocaleString('ru-RU', {dateStyle: 'short', timeStyle: 'short'})}` : 'Ещё не редактировалось';
}

$('pageForm').addEventListener('input', markDirty);
window.addEventListener('beforeunload', event => { if (state.dirty) { event.preventDefault(); event.returnValue = ''; } });

document.querySelectorAll('.tabs button').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach(item => { item.setAttribute('aria-selected', String(item === button)); item.tabIndex = item === button ? 0 : -1; });
  document.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== button.dataset.tab; });
}));

function short(value, length = 110) {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean;
}

function renderEntries() {
  const list = $('entriesList');
  list.replaceChildren();
  $('entryCount').textContent = state.content.entries.length;
  if (!state.content.entries.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Здесь пока пусто. Добавь первую заметку, ссылку или файл.';
    list.append(empty);
    return;
  }
  const query = $('entrySearch').value.trim().toLocaleLowerCase('ru');
  state.content.entries.forEach((entry, index) => {
    if (query && ![entry.title, entry.text, entry.mediaName].join(' ').toLocaleLowerCase('ru').includes(query)) return;
    const row = document.createElement('article');
    row.className = `entry-row${entry.visible ? '' : ' is-hidden'}`;
    const kind = document.createElement('span'); kind.className = 'entry-kind'; kind.textContent = icons[entry.type] || '✎';
    const main = document.createElement('div'); main.className = 'entry-main';
    const title = document.createElement('strong'); title.textContent = entry.title;
    const meta = document.createElement('small'); meta.textContent = `${entry.visible ? 'На сайте' : 'Скрыто'} · ${short(entry.text || entry.mediaName || entry.url)}`;
    main.append(title, meta);
    const actions = document.createElement('div'); actions.className = 'row-actions';
    const more = document.createElement('details'); more.className = 'row-more';
    const summary = document.createElement('summary'); summary.textContent = '⋯'; summary.setAttribute('aria-label', 'Другие действия: ' + entry.title);
    const menu = document.createElement('div'); menu.className = 'row-menu'; more.append(summary, menu);
    const controls = [
      ['up', '↑', 'Выше', index === 0], ['down', '↓', 'Ниже', index === state.content.entries.length - 1],
      ['visible', entry.visible ? '◉' : '○', entry.visible ? 'Скрыть' : 'Показать', false], ['edit', '✎', 'Редактировать', false], ['delete', '×', 'Удалить', false]
    ];
    controls.forEach(([action, label, titleText, disabled]) => {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.action = action; button.dataset.id = entry.id; button.textContent = action === 'edit' ? 'Править' : titleText; button.title = titleText; button.setAttribute('aria-label', titleText); button.disabled = disabled; if (action === 'delete') button.className = 'danger'; (action === 'edit' ? actions : menu).append(button);
    });
    actions.append(more);
    row.append(kind, main, actions);
    list.append(row);
  });
  if (!list.children.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'Ничего не найдено. Попробуй другой запрос.'; list.append(empty); }
}

$('entriesList').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || state.busy || !state.content) return;
  const index = state.content.entries.findIndex(entry => entry.id === button.dataset.id);
  if (index < 0) return;
  if (button.dataset.action === 'edit') return openEntry(state.content.entries[index]);
  if (button.dataset.action === 'delete') {
    if (!confirm(`Удалить «${state.content.entries[index].title}»? Файл из хранилища останется.`)) return;
    state.content.entries.splice(index, 1);
  } else if (button.dataset.action === 'visible') state.content.entries[index].visible = !state.content.entries[index].visible;
  else if (button.dataset.action === 'up' && index > 0) [state.content.entries[index - 1], state.content.entries[index]] = [state.content.entries[index], state.content.entries[index - 1]];
  else if (button.dataset.action === 'down' && index < state.content.entries.length - 1) [state.content.entries[index + 1], state.content.entries[index]] = [state.content.entries[index], state.content.entries[index + 1]];
  markDirty(); renderEntries();
});

function fillMediaSelect(selected = '') {
  const select = $('entryMedia');
  select.replaceChildren(new Option('Выбери загруженный файл', ''));
  state.files.forEach(file => select.add(new Option(file.name, file.id)));
  select.value = selected;
}

function updateEntryFields() {
  const needsMedia = ['image', 'file'].includes($('entryType').value);
  $('entryMediaRow').hidden = !needsMedia;
  $('entryUploadRow').hidden = !needsMedia;
  $('entryURLRow').hidden = $('entryType').value !== 'link';
  $('entryURL').disabled = $('entryType').value !== 'link'; $('entryURL').required = $('entryType').value === 'link';
  $('entryMedia').disabled = !needsMedia; $('entryMedia').required = needsMedia;
  if ($('entryType').value === 'file' && !$('entryLabel').value) $('entryLabel').value = 'Скачать файл';
  if ($('entryType').value === 'link' && !$('entryLabel').value) $('entryLabel').value = 'Открыть';
}

function openEntry(entry = null, file = null) {
  const type = entry?.type || (file ? (file.type?.startsWith('image/') ? 'image' : 'file') : 'text');
  $('entryDialogTitle').textContent = entry ? 'Изменить материал' : 'Добавить в орбиту';
  $('entryId').value = entry?.id || '';
  $('entryLayout').value = entry?.layout || 'card';
  $('entryTone').value = entry?.tone || 'default';
  $('entryAlign').value = entry?.align || 'left';
  $('entryUpload').value = '';
  $('entryType').value = type;
  $('entryTitle').value = entry?.title || file?.name?.replace(/\.[^.]+$/, '') || '';
  $('entryText').value = entry?.text || '';
  $('entryURL').value = entry?.url || '';
  $('entryLabel').value = entry?.label || (type === 'file' ? 'Скачать файл' : type === 'link' ? 'Открыть' : '');
  $('entryVisible').checked = entry?.visible !== false;
  fillMediaSelect(entry?.mediaId || file?.id || '');
  updateEntryFields();
  message($('entryStatus')); entrySnapshot = entryFingerprint();
  $('entryDialog').showModal();
  $('entryTitle').focus();
}

$('addEntry').addEventListener('click', () => openEntry());
$('entryType').addEventListener('change', updateEntryFields);
$('closeEntry').addEventListener('click', closeEntry);
$('cancelEntry').addEventListener('click', closeEntry);
$('entryDialog').addEventListener('cancel', e => { e.preventDefault(); closeEntry(); });
$('entryDialog').addEventListener('click', event => { if (event.target === $('entryDialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeEntry(); } });
$('entryForm').addEventListener('submit', event => {
  event.preventDefault();
  if (state.busy) return;
  if (!$('entryTitle').value.trim()) return message($('entryStatus'), 'Добавь заголовок.', 'error');
  if (!$('entryId').value && state.content.entries.length >= 60) return message($('entryStatus'), 'На странице уже 60 материалов. Удали ненужный перед добавлением.', 'error');
  const type = $('entryType').value;
  const media = state.files.find(file => file.id === $('entryMedia').value);
  if (type === 'image' && media && !media.type?.startsWith('image/')) return message($('entryStatus'), 'Выбери изображение для этого типа материала.', 'error');
  if (['image', 'file'].includes(type) && !media) return message($('entryStatus'), 'Сначала выбери загруженный файл.', 'error');
  if (type === 'link' && !$('entryURL').value.trim()) return message($('entryStatus'), 'Добавь ссылку.', 'error');
  if (type === 'link') { try { if (!['http:', 'https:'].includes(new URL($('entryURL').value.trim()).protocol)) throw Error(); } catch { return message($('entryStatus'), 'Ссылка должна начинаться с https:// или http://.', 'error'); } }
  const entry = {
    id: $('entryId').value || crypto.randomUUID(), type, layout: $('entryLayout').value, tone: $('entryTone').value, align: $('entryAlign').value, title: $('entryTitle').value.trim(), text: $('entryText').value.trim(),
    label: $('entryLabel').value.trim(), url: type === 'link' ? $('entryURL').value.trim() : '',
    mediaId: media?.id || '', mediaName: media?.name || '', mediaType: media?.type || '',
    publishedAt: new Date().toISOString(), visible: $('entryVisible').checked
  };
  const index = state.content.entries.findIndex(item => item.id === entry.id);
  if (index >= 0) entry.publishedAt = state.content.entries[index].publishedAt;
  if (index >= 0) state.content.entries[index] = entry; else state.content.entries.unshift(entry);
  markDirty(); renderEntries(); $('entryDialog').close();
});

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

function renderMedia() {
  const list = $('mediaList');
  list.replaceChildren();
  $('fileCount').textContent = state.files.length;
  fillMediaSelect();
  if (!state.files.length) {
    const empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = 'Загруженных файлов пока нет.'; list.append(empty); return;
  }
  state.files.forEach(file => {
    const card = document.createElement('article'); card.className = 'media-card';
    const preview = document.createElement('div'); preview.className = 'media-preview';
    if (file.type?.startsWith('image/')) { const image = document.createElement('img'); image.src = file.url; image.alt = ''; image.loading = 'lazy'; preview.append(image); }
    else preview.textContent = file.type?.startsWith('audio/') ? '♫' : file.type?.startsWith('video/') ? '▶' : file.type?.includes('zip') ? 'ZIP' : '↓';
    const info = document.createElement('div'); info.className = 'media-info';
    const name = document.createElement('strong'); name.textContent = file.name;
    const meta = document.createElement('small'); meta.textContent = `${formatBytes(file.size)} · ${new Date(file.uploadedAt).toLocaleDateString('ru-RU')}`;
    info.append(name, meta);
    const actions = document.createElement('div'); actions.className = 'media-actions';
    [['add', '+', 'Добавить на сайт'], ['copy', '⧉', 'Копировать ссылку'], ['delete', '×', 'Удалить файл']].forEach(([action, label, title]) => {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.action = action; button.dataset.id = file.id; button.textContent = label; button.title = title; button.setAttribute('aria-label', title); if (action === 'delete') button.className = 'danger'; actions.append(button);
    });
    card.append(preview, info, actions); list.append(card);
  });
}

$('mediaList').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const file = state.files.find(item => item.id === button.dataset.id);
  if (!file) return;
  if (button.dataset.action === 'add') return openEntry(null, file);
  if (button.dataset.action === 'copy') {
    try { await navigator.clipboard.writeText(`${location.origin}${file.url}`); message($('uploadStatus'), 'Ссылка скопирована.', 'success'); }
    catch { message($('uploadStatus'), `${location.origin}${file.url}`); }
    return;
  }
  if (button.dataset.action === 'delete') {
    const used = state.content.entries.some(entry => entry.mediaId === file.id) || Object.values(state.content.photos || {}).some(photo => photo.mediaId === file.id);
    if (!confirm(`${used ? 'Этот файл используется на странице. После удаления материал перестанет открываться. ' : ''}Удалить «${file.name}»?`)) return;
    button.disabled = true;
    try {
      await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/media', {method: 'DELETE', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({id: file.id})});
      state.files = state.files.filter(item => item.id !== file.id); renderMedia(); message($('uploadStatus'), 'Файл удалён.', 'success');
    } catch (error) { button.disabled = false; message($('uploadStatus'), errorText(error), 'error'); }
  }
});

async function compressImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size <= MAX_FILE) return file;
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
  let quality = .86;
  let blob = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d', {alpha: false}).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size <= MAX_FILE) break;
    scale *= .78; quality = Math.max(.66, quality - .06);
  }
  bitmap.close();
  if (!blob || blob.size > MAX_FILE) throw new Error('FILE_TOO_LARGE');
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'image'}.webp`, {type: 'image/webp'});
}

$('mediaFile').addEventListener('change', () => {
  const file = $('mediaFile').files[0];
  const label = document.querySelector('label[for="mediaFile"]');
  label.classList.toggle('has-file', Boolean(file));
  label.querySelector('strong').textContent = file ? file.name : 'Выбрать файл';
  label.querySelector('span').textContent = file ? formatBytes(file.size) : 'Фото, аудио, видео, PDF, ZIP, TXT, GLB или GLTF';
});

async function uploadFile(original) {
  if (state.busy) throw new Error('Дождись завершения текущей загрузки.');
  setBusy(true);
  try {
    message($('uploadStatus'), 'Загружаю файл…');
    const file=await compressImage(original);
    if(file.size>MAX_FILE)throw Error('FILE_TOO_LARGE');
    const form=new FormData();form.append('file',file,file.name);
    const {data}=await request('https://iridescent-lolly-73cae4.netlify.app/api/admin/media',{method:'POST',body:form});
    state.files.unshift(data.file);renderMedia();
    message($('uploadStatus'),'Файл загружен.','success');
    return data.file;
  } catch(error) { error.userMessage=errorText(error);message($('uploadStatus'),error.userMessage,'error');throw error; }
  finally {setBusy(false);}
}
$('entryUpload').addEventListener('change',async()=>{
  const file=$('entryUpload').files[0];if(!file)return;
  message($('entryStatus'),'Загружаю файл…');
  try {const uploaded=await uploadFile(file);fillMediaSelect(uploaded.id);if(!$('entryTitle').value.trim())$('entryTitle').value=uploaded.name.replace(/\.[^.]+$/,'');message($('entryStatus'),'Файл загружен. Нажми «В черновик», чтобы добавить материал.','success');}
  catch(error){message($('entryStatus'),error.userMessage||error.message,'error');}
});
$('uploadForm').addEventListener('submit',async event=>{
  event.preventDefault();const original=$('mediaFile').files[0];if(!original)return message($('uploadStatus'),'Сначала выбери файл.','error');
  try {await uploadFile(original);$('uploadForm').reset();document.querySelector('label[for="mediaFile"]').classList.remove('has-file');document.querySelector('label[for="mediaFile"] strong').textContent='Выбрать файл';document.querySelector('label[for="mediaFile"] span').textContent='Фото, аудио, видео, PDF, ZIP, TXT, GLB или GLTF';}
  catch(error){message($('uploadStatus'),error.userMessage||error.message,'error');}
});

$('save').addEventListener('click', async () => {
  if (!state.content || state.busy || pendingDraft || !state.dirty) return;
  const invalid = [...$('pageForm').querySelectorAll('input,textarea')].find(input => !input.validity.valid);
  if (invalid) { $('tab-page').click(); invalid.closest('details').open = true; invalid.reportValidity(); invalid.focus(); return; }
  collectPage();
  const badLink=state.content.entries.find(e=>e.type==='link'&&(()=>{try{return !['http:','https:'].includes(new URL(e.url).protocol);}catch{return true;}})());
  if(badLink){openEntry(badLink);message($('entryStatus'),'Проверь ссылку: нужен полный адрес https://…','error');return;}
  persistDraft(); setBusy(true); message($('editorStatus'), 'Сохраняю…');
  try {
    const {data, response} = await request('https://iridescent-lolly-73cae4.netlify.app/api/content?admin=1', {method: 'PUT', headers: {'Content-Type': 'application/json', 'X-H3H-Revision': state.revision}, body: JSON.stringify({content: state.content})});
    state.content = data.content;
    state.revision = response.headers.get('x-h3h-revision') || state.revision;
    state.serverRevision = state.revision;
    state.serverContent = structuredClone(state.content);
    clearTimeout(draftTimer); removeDraft(localDraftStorage);
    fillPage(); renderEntries(); markSaved(); $('conflictBanner').hidden = true; $('draftStatus').textContent = 'Правки опубликованы на сайте.'; message($('editorStatus'), 'Сайт обновлён.', 'success');
  } catch (error) {
    if (error.message === 'VERSION_CONFLICT') $('conflictBanner').hidden = false;
    message($('editorStatus'), errorText(error), 'error');
  } finally { setBusy(false); }
});

function persistDraft() {
  clearTimeout(draftTimer);
  if (!state.content || !state.dirty || pendingDraft) return;
  collectPage();
  $('draftStatus').textContent = writeDraft(localDraftStorage, state.content, state.revision) ? 'Черновик на этом устройстве · ещё не опубликован' : 'Не удалось сохранить черновик. Не закрывай страницу до публикации.';
}
function offerDraft() {
  pendingDraft = readDraft(localDraftStorage);
  $('draftBanner').hidden = !pendingDraft;
  if (pendingDraft) $('draftText').textContent = 'Есть черновик от ' + new Date(pendingDraft.savedAt).toLocaleString('ru-RU') + (pendingDraft.revision !== state.revision ? '. На сайте уже другая версия — публикация потребует сверки.' : '. Восстановить незавершённые правки?');
  updateActions();
}
$('restoreDraft').addEventListener('click', () => {
  if (!pendingDraft) return;
  state.content = structuredClone(pendingDraft.content); state.revision = pendingDraft.revision;
  pendingDraft = null; $('draftBanner').hidden = true; fillPage(); renderEntries(); markDirty(); persistDraft();
});
$('discardDraft').addEventListener('click', () => { if (!confirm('Удалить сохранённый черновик с этого устройства?')) return; pendingDraft = null; removeDraft(localDraftStorage); $('draftBanner').hidden = true; updateActions(); });
$('revert').addEventListener('click', () => { if (!confirm('Отменить все неопубликованные правки?')) return; clearTimeout(draftTimer); state.content = structuredClone(state.serverContent); state.revision = state.serverRevision; removeDraft(localDraftStorage); fillPage(); renderEntries(); markSaved(); $('draftStatus').textContent = 'Правки отменены.'; });
addEventListener('pagehide', persistDraft);
document.addEventListener('visibilitychange', () => { if (document.hidden) persistDraft(); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('entryDialog').open) $('save').click(); } });
$('pageForm').addEventListener('submit', e => { e.preventDefault(); $('save').click(); });
$('entrySearch').addEventListener('input', renderEntries);
document.querySelector('.tabs').addEventListener('keydown', e => { if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return; e.preventDefault(); const tabs = [...document.querySelectorAll('.tabs button')]; const i = tabs.indexOf(document.activeElement); const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[next].click(); tabs[next].focus(); });
document.addEventListener('click', e => document.querySelectorAll('.row-more[open]').forEach(menu => { if (!menu.contains(e.target)) menu.open = false; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.row-more[open]').forEach(menu => { menu.open = false; menu.querySelector('summary').focus(); }); });
function entryFingerprint() { return JSON.stringify([...$('entryForm').querySelectorAll('input,textarea,select')].map(el => [el.id, el.type === 'checkbox' ? el.checked : el.value])); }
function closeEntry() { if (entrySnapshot !== entryFingerprint() && !confirm('Закрыть без добавления этих правок в черновик?')) return; $('entryDialog').close(); }
$('downloadDraft').addEventListener('click', () => { persistDraft(); const blob = new Blob([JSON.stringify({revision:state.revision,content:state.content},null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url;a.download='H3H-правки.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); });
$('reloadContent').addEventListener('click', async () => { if (state.dirty && !confirm('Загрузить версию с сайта? Текущие правки останутся в локальном черновике. Перед этим можно скачать их копию.')) return; persistDraft(); $('conflictBanner').hidden = true; await openWorkspace(); });
let previewTemplate = '';
$('preview').addEventListener('click', async () => {
  if (!state.content || state.busy || pendingDraft) return;
  collectPage(); persistDraft(); $('previewDialog').showModal(); message($('previewStatus'), 'Готовлю предпросмотр…');
  try {
    if (!previewTemplate) { const response = await fetch('/', {cache:'no-store'}); if (!response.ok) throw Error(); const page = new DOMParser().parseFromString(await response.text(), 'text/html'); page.querySelectorAll('script').forEach(node => node.remove()); const base=page.createElement('base');base.href=location.origin+'/';page.head.prepend(base); previewTemplate='<!doctype html>'+page.documentElement.outerHTML; }
    const frame = $('previewFrame');
    frame.onload = () => {
      try { const doc=frame.contentDocument; createContentRenderer(doc)({...state.content,entries:state.content.entries.filter(e=>e.visible)}); doc.addEventListener('submit',e=>e.preventDefault()); doc.addEventListener('click',e=>{const a=e.target.closest('a');if(a && !a.getAttribute('href')?.startsWith('#'))e.preventDefault();}); message($('previewStatus')); } catch { message($('previewStatus'),'Не удалось открыть предпросмотр. Закрой его и попробуй снова.','error'); }
    };
    frame.srcdoc=previewTemplate;
  } catch { message($('previewStatus'), 'Не удалось загрузить страницу для просмотра. Попробуй ещё раз.', 'error'); }
});
$('closePreview').addEventListener('click', () => $('previewDialog').close());
for (const [id, phone] of [['previewPhone',true],['previewWide',false]]) $(id).addEventListener('click', () => { $('previewFrame').classList.toggle('phone',phone); $('previewPhone').setAttribute('aria-pressed',String(phone)); $('previewWide').setAttribute('aria-pressed',String(!phone)); });
visualEditor = mountVisualEditor({state, collectPage, fillPage, markDirty, renderEntries, openEntry, uploadFile});
session();

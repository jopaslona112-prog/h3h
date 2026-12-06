export function createContentRenderer(document) {
const $ = id => document.getElementById(id);
const setText = (id, value) => { const node = $(id); if (node && typeof value === 'string') node.textContent = value; };

function setLink(id, labelId, value) {
  const link = $(id);
  if (!link) return;
  if (value?.url) {
    link.href = value.url;
    link.hidden = false;
  } else link.hidden = true;
  setText(labelId, value?.label || 'Открыть');
}

function applyContent(content) {
  const eyebrow = String(content.hero?.eyebrow || '').split(/\s*[·|]\s*/, 2);
  setText('heroEyebrowLeft', eyebrow[0] || '');
  setText('heroEyebrowRight', eyebrow[1] || '');
  setText('heroTitleTop', content.hero?.titleTop);
  setText('heroTitleEmphasis', content.hero?.titleEmphasis);
  setText('heroDescription', content.hero?.description);
  setText('heroHandwritten', content.hero?.handwritten);
  setText('heroTwitchLabel', content.hero?.twitchLabel);
  if ($('heroTwitch')) { $('heroTwitch').hidden = !content.hero?.twitchUrl; if(content.hero?.twitchUrl) $('heroTwitch').href = content.hero.twitchUrl; }

  setText('nowKicker', content.now?.kicker);
  setText('nowTitle', content.now?.title);
  setText('nowDescription', content.now?.description);
  (content.cards || []).slice(0, 3).forEach((card, index) => {
    setText(`card${index}Kicker`, card.kicker);
    setText(`card${index}Title`, card.title);
    setText(`card${index}Text`, card.text);
    if (index < 2) setLink(`card${index}Link`, `card${index}Label`, card);
    else {
      const link = $('card2Link'), note = $('card2Note');
      if (card.url) {
        link.href = card.url; link.hidden = false; note.hidden = true; setText('card2LinkLabel', card.label);
      } else {
        link.hidden = true; note.hidden = false; setText('card2Label', card.label);
      }
    }
  });

  setText('catsKicker', content.cats?.kicker);
  setText('catsTitleText', content.cats?.title);
  setText('catsEmphasis', content.cats?.emphasis);
  setText('catsDescription', content.cats?.description);
  setText('letterKicker', content.letter?.kicker);
  setText('letterTitleTop', content.letter?.titleTop);
  setText('letterTitleBottom', content.letter?.titleBottom);
  (content.letter?.paragraphs || []).slice(0, 3).forEach((paragraph, index) => setText(`letterParagraph${index}`, paragraph));
  setText('letterSignature', content.letter?.signature);
  renderEntries(content);
  applyAppearance(content);
}

function applyAppearance(content) {
  const appearance=content.appearance||{};
  for(const [key,variable] of [['accent','--lime'],['secondary','--purple'],['background','--bg']]){
    const fallback={accent:'#d5fa76',secondary:'#baa8ed',background:'#101111'}[key];
    document.documentElement.style.setProperty(variable,/^#[0-9a-f]{6}$/i.test(appearance[key]||'')?appearance[key]:fallback);
  }
  document.documentElement.style.setProperty('--radius',`${Math.max(0,Math.min(36,Number.isFinite(appearance.radius)?appearance.radius:22))}px`);
  const allowed=['now','additions','cats','letter'],main=$('main');
  const order=[...new Set([...(content.layout?.order||[]).filter(id=>allowed.includes(id)),...allowed])];
  if(main){
    const first=[...main.children].find(el=>allowed.includes(el.id));
    if(first){const anchor=document.createComment('content-order');main.insertBefore(anchor,first);for(const id of order){const node=$(id);if(node)main.insertBefore(node,anchor);}anchor.remove();}
    for(const id of allowed){const node=$(id);if(node)node.hidden=(content.layout?.hidden||[]).includes(id)||(id==='additions'&&!content.entries?.some(e=>e.visible!==false));}
  }
  for(const id of ['together','seryoga','girls']){
    const button=document.querySelector(`[data-gallery="${id}"]`);if(!button)continue;
    const image=button.querySelector('img'),title=button.querySelector('.photo-label strong'),label=button.querySelector('.photo-label small');
    if(!button.dataset.originalSrc){button.dataset.originalSrc=image.getAttribute('src');button.dataset.originalAlt=image.alt;button.dataset.originalTitle=title.textContent;button.dataset.originalLabel=label.textContent;}
    const override=content.photos?.[id]||{};
    image.src=override.mediaId?`https://iridescent-lolly-73cae4.netlify.app/media/${encodeURIComponent(override.mediaId)}`:button.dataset.originalSrc;
    image.alt=override.alt||button.dataset.originalAlt;title.textContent=override.title||button.dataset.originalTitle;label.textContent=override.label||button.dataset.originalLabel;
  }
}

function renderEntries(content) {
  const entries = Array.isArray(content.entries) ? content.entries : [];
  const section = $('additions'), grid = $('additionsGrid');
  if (!entries.length) { section.hidden = true; grid.replaceChildren(); return; }
  setText('additionsKicker', content.additions?.kicker);
  setText('additionsTitle', content.additions?.title);
  setText('additionsDescription', content.additions?.description);
  grid.replaceChildren();
  entries.filter(entry=>entry.visible!==false).forEach(entry => {
    const card = document.createElement('article');
    card.className = `addition-card addition-${entry.type}${entry.layout==='wide'?' addition-wide':''}${entry.align==='center'?' addition-center':''}${['accent','muted'].includes(entry.tone)?' addition-tone-'+entry.tone:''}`;
    card.dataset.entryId=entry.id;
    if (entry.type === 'image' && entry.mediaId) {
      const frame = document.createElement('a');
      frame.className = 'addition-image'; frame.href = `https://iridescent-lolly-73cae4.netlify.app/media/${encodeURIComponent(entry.mediaId)}`; frame.target = '_blank'; frame.rel = 'noopener noreferrer';
      const image = document.createElement('img'); image.src = frame.href; image.alt = entry.title || entry.mediaName || ''; image.loading = 'lazy'; image.decoding = 'async';
      frame.append(image); card.append(frame);
    }
    if(entry.type==='file' && entry.mediaId && /^(audio|video)\//.test(entry.mediaType||'')){const player=document.createElement(entry.mediaType.startsWith('audio/')?'audio':'video');player.src=`https://iridescent-lolly-73cae4.netlify.app/media/${encodeURIComponent(entry.mediaId)}`;player.controls=true;player.preload='none';player.setAttribute('aria-label',entry.title);if(player.tagName==='VIDEO')player.setAttribute('playsinline','');card.append(player);}
    const body = document.createElement('div'); body.className = 'addition-body';
    const top = document.createElement('div'); top.className = 'addition-top';
    const kind = document.createElement('span'); kind.className = 'micro'; kind.textContent = ({text: 'ЗАМЕТКА', link: 'ССЫЛКА', image: 'ИЗОБРАЖЕНИЕ', file: 'ФАЙЛ'})[entry.type] || 'МАТЕРИАЛ';
    const date = document.createElement('time'); date.className = 'micro';
    const parsed = new Date(entry.publishedAt); date.textContent = Number.isNaN(parsed.valueOf()) ? '' : parsed.toLocaleDateString('ru-RU', {day: '2-digit', month: 'short', year: 'numeric'});
    top.append(kind, date);
    const title = document.createElement('h3'); title.textContent = entry.title;
    body.append(top, title);
    if (entry.text) { const paragraph = document.createElement('p'); paragraph.textContent = entry.text; body.append(paragraph); }
    let href = '';
    if (entry.type === 'link') href = entry.url;
    if (['image', 'file'].includes(entry.type) && entry.mediaId) href = `https://iridescent-lolly-73cae4.netlify.app/media/${encodeURIComponent(entry.mediaId)}`;
    if (href) {
      const link = document.createElement('a'); link.className = 'addition-link'; link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.textContent = entry.label || (entry.type === 'file' ? 'Скачать файл' : 'Открыть');
      const arrow = document.createElement('span'); arrow.textContent = entry.type === 'file' ? '↓' : '↗'; link.append(arrow); body.append(link);
    }
    card.append(body); grid.append(card);
  });
  section.hidden = false;
}

return applyContent;
}

if (typeof document !== 'undefined' && document.getElementById('heroTitleTop')) {
const applyContent = createContentRenderer(document);

try {
  const response = await fetch('https://iridescent-lolly-73cae4.netlify.app/api/content', {headers: {'Accept': 'application/json'}, cache: 'no-store'});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const result = await response.json();
  if (result?.ok && result.content) applyContent(result.content);
} catch (error) {
  console.warn('H3H: редакторский контент временно недоступен', error.name, error.message);
}

}

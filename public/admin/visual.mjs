import {createContentRenderer} from '../content.mjs';
export const FIELD_BINDINGS = {
  card2LinkLabel:'cards.2.label',heroEyebrowLeft:'hero.eyebrow',heroEyebrowRight:'hero.eyebrow',heroTitleTop:'hero.titleTop',heroTitleEmphasis:'hero.titleEmphasis',heroDescription:'hero.description',heroHandwritten:'hero.handwritten',heroTwitchLabel:'hero.twitchLabel',
  nowKicker:'now.kicker',nowTitle:'now.title',nowDescription:'now.description',catsKicker:'cats.kicker',catsTitleText:'cats.title',catsEmphasis:'cats.emphasis',catsDescription:'cats.description',
  letterKicker:'letter.kicker',letterTitleTop:'letter.titleTop',letterTitleBottom:'letter.titleBottom',letterSignature:'letter.signature',additionsKicker:'additions.kicker',additionsTitle:'additions.title',additionsDescription:'additions.description',
  ...Object.fromEntries([0,1,2].flatMap(i=>[['Kicker','kicker'],['Title','title'],['Text','text'],['Label','label']].map(([suffix,key])=>[`card${i}${suffix}`,`cards.${i}.${key}`]))),
  ...Object.fromEntries([0,1,2].map(i=>[`letterParagraph${i}`,`letter.paragraphs.${i}`]))
};
export function defaults(content) {
  content.appearance ??= {accent:'#d5fa76',secondary:'#baa8ed',background:'#101111',radius:22};
  content.layout ??= {order:['now','additions','cats','letter'],hidden:[]};
  content.photos ??= {};
  return content;
}
const get=(o,path)=>path.split('.').reduce((v,k)=>v?.[k],o);
const put=(o,path,value)=>{const parts=path.split('.'),last=parts.pop();const target=parts.reduce((v,k)=>v[k]??=(/^\d+$/.test(k)?[]:{}),o);target[last]=value;};
const copy=o=>structuredClone(o);
const sections={hero:'Первый экран',now:'Чем живу',additions:'Материалы',cats:'Хвостатые',letter:'Личное письмо'};

export function mountVisualEditor({state,collectPage,fillPage,markDirty,renderEntries,openEntry,uploadFile}) {
  const $=id=>document.getElementById(id),frame=$('visualFrame');
  let doc=null,apply=null,selected='section:hero',timer=0,history=[],cursor=-1,applying=false,inline=null,loading=false,loaded=false;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const content=()=>{if(!state.content)return null;collectPage();return defaults(state.content);};
  function snapshot(){const c=content();if(!c)return;const serialized=JSON.stringify(c);if(history[cursor]!==serialized){history=history.slice(0,cursor+1);history.push(serialized);if(history.length>35)history.shift();cursor=history.length-1;}updateHistory();}
  function updateHistory(){$('visualUndo').disabled=cursor<=0||state.busy;$('visualRedo').disabled=cursor>=history.length-1||state.busy;}
  function change(action){if(state.busy||!state.content)return;snapshot();applying=true;action(defaults(state.content));fillPage();renderEntries();markDirty();applying=false;snapshot();refresh();if(!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))renderInspector();}
  function undo(direction){if(state.busy)return;snapshot();const next=cursor+direction;if(next<0||next>=history.length)return;cursor=next;applying=true;state.content=JSON.parse(history[cursor]);fillPage();renderEntries();markDirty();applying=false;refresh();renderInspector();updateHistory();}
  $('visualUndo').addEventListener('click',()=>undo(-1));$('visualRedo').addEventListener('click',()=>undo(1));
  function button(label,action,cls='quiet'){const b=el('button',cls,label);b.type='button';b.addEventListener('click',action);return b;}
  function select(key,scroll=false){selected=key;highlight();renderInspector();renderOutline();if(scroll){const node=selectionNode();node?.scrollIntoView({block:'center',behavior:'smooth'});}}
  function selectionNode(){if(!doc)return null;if(selected.startsWith('path:'))return [...doc.querySelectorAll('[data-visual-path]')].find(n=>n.dataset.visualPath===selected.slice(5));if(selected.startsWith('entry:'))return [...doc.querySelectorAll('[data-entry-id]')].find(n=>n.dataset.entryId===selected.slice(6));if(selected.startsWith('photo:'))return doc.querySelector(`[data-gallery="${selected.slice(6)}"]`);return selected==='section:hero'?doc.querySelector('.intro-copy'):doc.getElementById(selected.slice(8));}
  function highlight(){doc?.querySelectorAll('.visual-selected').forEach(n=>n.classList.remove('visual-selected'));selectionNode()?.classList.add('visual-selected');}
  function refresh(){
    if(!state.content||applying||inline)return;
    const c=content();renderOutline();if(!doc||!loaded)return;apply(c);
    for(const [id,path] of Object.entries(FIELD_BINDINGS)){const node=doc.getElementById(id);if(node){node.dataset.visualPath=path;node.title='Нажми, чтобы изменить';}}
    for(const id of c.layout.order){const node=doc.getElementById(id);if(node){node.hidden=false;node.classList.toggle('visual-hidden',c.layout.hidden.includes(id));node.dataset.visualSection=id;}}
    if(!c.entries.some(e=>e.visible!==false)){const grid=doc.getElementById('additionsGrid');const empty=doc.createElement('p');empty.className='visual-empty';empty.textContent='Добавить заметку, фото, ссылку или файл →';empty.dataset.visualAdd='true';grid.append(empty);}
    doc.querySelector('.intro-copy').dataset.visualSection='hero';
    highlight();updateHistory();
  }
  function renderOutline(){
    const c=content();if(!c)return;const list=$('visualOutline');list.replaceChildren();
    for(const id of ['hero',...c.layout.order]){
      const row=el('div','visual-block');const name=button(sections[id],()=>select('section:'+id,true),'visual-block-name');name.setAttribute('aria-pressed',String(selected==='section:'+id));row.append(name);
      if(id!=='hero'){
        const actions=el('div','visual-block-actions');const hidden=c.layout.hidden.includes(id),index=c.layout.order.indexOf(id);
        const toggle=button(hidden?'Показать':'Скрыть',()=>change(d=>{d.layout.hidden=hidden?d.layout.hidden.filter(x=>x!==id):[...d.layout.hidden,id];}));actions.append(toggle);
        const up=button('↑',()=>change(d=>{[d.layout.order[index-1],d.layout.order[index]]=[id,d.layout.order[index-1]];}));up.disabled=index===0;up.setAttribute('aria-label','Поднять: '+sections[id]);
        const down=button('↓',()=>change(d=>{[d.layout.order[index+1],d.layout.order[index]]=[id,d.layout.order[index+1]];}));down.disabled=index===c.layout.order.length-1;down.setAttribute('aria-label','Опустить: '+sections[id]);actions.append(up,down);row.append(actions);
        row.draggable=true;row.addEventListener('dragstart',e=>e.dataTransfer.setData('text/x-h3h-section',id));row.addEventListener('dragover',e=>e.preventDefault());row.addEventListener('drop',e=>{e.preventDefault();const from=e.dataTransfer.getData('text/x-h3h-section');if(from===id||!c.layout.order.includes(from))return;change(d=>{d.layout.order=d.layout.order.filter(x=>x!==from);d.layout.order.splice(d.layout.order.indexOf(id),0,from);});});
      }
      list.append(row);
    }
    list.append(button('+ Новый материал',()=>openEntry(),'visual-add'));
    for(const entry of c.entries){const b=button((entry.visible===false?'○ ':'')+entry.title,()=>select('entry:'+entry.id,true),'visual-entry-button');list.append(b);}
  }
  function control(parent,label,value,onInput,{type='text',max=500,options=null}={}){
    const wrap=el('label','visual-field'),caption=el('span','',label);let input;
    if(options){input=el('select');for(const [v,title]of options)input.add(new Option(title,v));}
    else if(type==='textarea'){input=el('textarea');input.rows=3;input.maxLength=max;}
    else{input=el('input');input.type=type;input.maxLength=max;if(type==='range'){input.min=0;input.max=36;}}
    input.value=value??'';input.addEventListener(options||type==='color'?'change':'input',()=>{change(c=>onInput(c,type==='range'?Number(input.value):input.value));});wrap.append(caption,input);parent.append(wrap);return input;
  }
  function pathControl(parent,path,label=null){const source=document.querySelector(`[data-path="${path}"]`);const caption=label||source?.closest('label')?.firstChild?.textContent?.trim()||path;return control(parent,caption,get(content(),path), (c,value)=>put(c,path,value),{type:source?.tagName==='TEXTAREA'?'textarea':source?.type==='url'?'url':'text',max:source?.maxLength>0?source.maxLength:1600});}
  function photoControls(parent,id){
    const c=content(),photo=c.photos[id]||{},node=doc?.querySelector(`[data-gallery="${id}"]`);
    for(const [key,label,fallback]of [['title','Имя',node?.dataset.originalTitle],['label','Подпись',node?.dataset.originalLabel],['alt','Описание фотографии',node?.dataset.originalAlt]])control(parent,label,photo[key]||fallback,(d,value)=>{d.photos[id]??={};d.photos[id][key]=value;},{max:180});
    const choices=[['','Исходная фотография'],...state.files.filter(f=>f.type.startsWith('image/')).map(f=>[f.id,f.name])];
    control(parent,'Фотография',photo.mediaId||'',(d,value)=>{d.photos[id]??={};d.photos[id].mediaId=value;},{options:choices});
    const label=el('label','visual-upload','Загрузить фотографию');const input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';
    input.addEventListener('change',async()=>{if(!input.files[0])return;try{const file=await uploadFile(input.files[0]);change(d=>{d.photos[id]??={};d.photos[id].mediaId=file.id;});renderInspector();}catch(error){$('visualStatus').textContent=error.userMessage||error.message;}});label.append(input);parent.append(label);
  }
  function renderInspector(){
    const c=content();if(!c)return;const panel=$('visualInspector');panel.replaceChildren();
    const title=el('h3','',selected.startsWith('entry:')?'Материал':selected.startsWith('photo:')?'Фотография':selected==='appearance'?'Оформление':'Свойства блока');panel.append(title);
    if(selected==='appearance'){
      for(const [key,label]of [['accent','Акцент'],['secondary','Второй акцент'],['background','Фон']])control(panel,label,c.appearance[key],(d,v)=>d.appearance[key]=v,{type:'color'});
      control(panel,'Скругление карточек',c.appearance.radius,(d,v)=>d.appearance.radius=v,{type:'range'});
      panel.append(button('Исходные цвета',()=>{change(d=>d.appearance={accent:'#d5fa76',secondary:'#baa8ed',background:'#101111',radius:22});renderInspector();}));return;
    }
    if(selected.startsWith('photo:')){photoControls(panel,selected.slice(6));return;}
    if(selected.startsWith('entry:')){
      const id=selected.slice(6),entry=c.entries.find(e=>e.id===id);if(!entry){panel.append(el('p','','Выбери материал на странице.'));return;}
      for(const [key,label]of [['title','Заголовок'],['text','Текст'],['label','Текст кнопки']])control(panel,label,entry[key],(d,v)=>{d.entries.find(e=>e.id===id)[key]=v;},{type:key==='text'?'textarea':'text',max:key==='text'?3000:key==='title'?160:120});
      if(entry.type==='link')control(panel,'Ссылка',entry.url,(d,v)=>d.entries.find(e=>e.id===id).url=v,{type:'url',max:1000});
      if(['image','file'].includes(entry.type))control(panel,'Файл',entry.mediaId,(d,v)=>{const f=state.files.find(f=>f.id===v);if(f)Object.assign(d.entries.find(e=>e.id===id),{mediaId:f.id,mediaName:f.name,mediaType:f.type});},{options:state.files.filter(f=>entry.type!=='image'||f.type.startsWith('image/')).map(f=>[f.id,f.name])});
      for(const [key,label,options]of [['layout','Ширина',[['card','Обычная'],['wide','Широкая']]],['align','Выравнивание',[['left','Слева'],['center','По центру']]],['tone','Карточка',[['default','Обычная'],['accent','С акцентом'],['muted','Спокойная']]]])control(panel,label,entry[key]||options[0][0],(d,v)=>d.entries.find(e=>e.id===id)[key]=v,{options});
      const actions=el('div','visual-action-grid');actions.append(button(entry.visible===false?'Показать':'Скрыть',()=>{change(d=>{const e=d.entries.find(e=>e.id===id);e.visible=!e.visible;});renderInspector();}));
      const index=c.entries.indexOf(entry);
      for(const [label,step]of [['↑ Выше',-1],['↓ Ниже',1]]){const b=button(label,()=>change(d=>{const other=index+step;[d.entries[index],d.entries[other]]=[d.entries[other],d.entries[index]];}));b.disabled=index+step<0||index+step>=c.entries.length;actions.append(b);}
      actions.append(button('Дублировать',()=>{if(c.entries.length>=60){$('visualStatus').textContent='Достигнут предел: 60 материалов.';return;}change(d=>{const e=copy(d.entries.find(e=>e.id===id));e.id=crypto.randomUUID();e.title=(e.title+' · копия').slice(0,160);d.entries.splice(index+1,0,e);selected='entry:'+e.id;});renderInspector();}));
      actions.append(button('Все параметры',()=>openEntry(entry)));
      actions.append(button('Удалить',()=>{if(!confirm('Удалить материал из черновика?'))return;change(d=>{d.entries=d.entries.filter(e=>e.id!==id);selected='section:additions';});renderInspector();},'quiet danger'));panel.append(actions);return;
    }
    const path=selected.startsWith('path:')?selected.slice(5):null;
    if(path){pathControl(panel,path);panel.append(button('Редактировать на странице',()=>startInline(selectionNode())));return;}
    const section=selected.slice(8);title.textContent=sections[section]||'Выбери блок';
    const paths=[...document.querySelectorAll('[data-path]')].map(n=>n.dataset.path).filter(p=>p.startsWith(section+'.')||(section==='now'&&p.startsWith('cards.')));
    for(const p of paths)pathControl(panel,p);
    if(section==='cats')for(const [id,label]of [['seryoga','Фото Серёги'],['girls','Фото Фели']])panel.append(button(label,()=>select('photo:'+id,true)));
    if(section==='additions')panel.append(button('+ Добавить материал',()=>openEntry(),'primary'));
  }
  function startInline(node){
    if(!node?.dataset.visualPath||state.busy)return;snapshot();inline=node;node.contentEditable='plaintext-only';node.focus();
    const path=node.dataset.visualPath,source=document.querySelector(`[data-path="${path}"]`),max=source?.maxLength>0?source.maxLength:1600;
    node.textContent=String(get(content(),path)||'');
    const selection=doc.getSelection(),range=doc.createRange();range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
    const input=()=>{put(state.content,path,node.textContent.slice(0,max));applying=true;fillPage();markDirty();applying=false;};
    node.addEventListener('input',input);
    node.addEventListener('blur',()=>{input();node.removeEventListener('input',input);node.removeAttribute('contenteditable');inline=null;snapshot();refresh();renderInspector();},{once:true});
  }
  async function load(){
    if(loading||loaded||!state.content)return;loading=true;$('visualStatus').textContent='Открываю страницу…';
    try{
      const response=await fetch('/',{cache:'no-store'});if(!response.ok)throw Error('Не удалось загрузить страницу.');
      const page=new DOMParser().parseFromString(await response.text(),'text/html');page.querySelectorAll('script,iframe,object,embed').forEach(n=>n.remove());
      page.querySelectorAll('*').forEach(n=>[...n.attributes].forEach(a=>{if(a.name.startsWith('on'))n.removeAttribute(a.name);}));
      const base=page.createElement('base');base.href=location.origin+'/';page.head.prepend(base);
      const style=page.createElement('style');style.textContent='html{scroll-behavior:auto}body{overflow-x:hidden}.visual-selected{outline:2px solid #9fe2c8!important;outline-offset:4px}[data-visual-path]{cursor:text}[data-visual-path]:hover{outline:1px dashed #9fe2c899;outline-offset:3px}[contenteditable]{outline:2px solid #f0ca8c!important;min-width:1ch}.visual-hidden{opacity:.38;filter:saturate(.2)}.visual-empty{grid-column:1/-1;padding:30px;border:1px dashed #9fe2c880;cursor:pointer;color:#c9e4da}#c3canvas{visibility:hidden}#cosmic button{pointer-events:none}.reveal{opacity:1!important;transform:none!important}*{animation:none!important}';page.head.append(style);
      frame.onload=()=>{try{
        doc=frame.contentDocument;apply=createContentRenderer(doc);loaded=true;loading=false;refresh();renderInspector();
        doc.addEventListener('submit',e=>e.preventDefault());doc.addEventListener('click',e=>{if(inline&&inline.contains(e.target))return;e.preventDefault();if(state.busy)return;if(e.target.closest('[data-visual-add]'))return openEntry();const photo=e.target.closest('[data-gallery]'),entry=e.target.closest('[data-entry-id]'),path=e.target.closest('[data-visual-path]'),section=e.target.closest('[data-visual-section]');if(photo)select('photo:'+photo.dataset.gallery);else if(entry)select('entry:'+entry.dataset.entryId);else if(path)select('path:'+path.dataset.visualPath);else if(section)select('section:'+section.dataset.visualSection);});
        doc.addEventListener('dblclick',e=>{if(!e.target.closest('[data-entry-id]'))startInline(e.target.closest('[data-visual-path]'));});
        $('visualStatus').textContent='Нажми на текст, фотографию или материал. Изменения видны сразу.';
      }catch(error){loading=false;$('visualStatus').textContent='Предпросмотр недоступен. Можно продолжить во вкладке «Поля».';console.warn('Visual editor',error.name);}};
      frame.srcdoc='<!doctype html>'+page.documentElement.outerHTML;
    }catch(error){loading=false;$('visualStatus').textContent=error.message;}
  }
  for(const [id,phone]of [['visualPhone',true],['visualWide',false]])$(id).addEventListener('click',()=>{frame.classList.toggle('phone',phone);$('visualPhone').setAttribute('aria-pressed',String(phone));$('visualWide').setAttribute('aria-pressed',String(!phone));});
  $('visualTheme').addEventListener('click',()=>select('appearance'));
  $('visualAdd').addEventListener('click',()=>openEntry());
  $('visualRefresh').addEventListener('click',()=>{if(!loaded)load();else {refresh();renderInspector();}});
  document.getElementById('tab-visual').addEventListener('click',()=>{load();refresh();renderInspector();});
  return {
    sync(){if(!state.content||applying)return;if(cursor<0)snapshot();updateHistory();if(!loaded)load();else{clearTimeout(timer);timer=setTimeout(()=>{refresh();renderInspector();},120);}},
    changed(){if(applying)return;clearTimeout(timer);timer=setTimeout(()=>{snapshot();refresh();},180);}
  };
}

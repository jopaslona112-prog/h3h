import {worlds, worldById} from './worlds.mjs';
import {getCurrentLanguage, getWorldCopy, t} from '../i18n.mjs';
import {
  clamp,
  createCameraState,
  createGestureState,
  createSceneLifecycle,
  resolveKeyboardWorld,
  resolveStagePointerMode,
  shouldConsumeOrbitWheel,
  stepWorldId,
} from './navigation.mjs';

export function mountUniverse(shell) {
  const $ = id => document.getElementById(id);
  const stage=$('universeStage'),canvas=$('universeCanvas'),markers=[...shell.querySelectorAll('.universe-marker')];
  const shortcuts=[...document.querySelectorAll('.universe-shortcuts [data-world]')];
  const qualityKey='h3h.universe.quality.v1',reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const controller=new AbortController(),rig=createCameraState(),seen=new Set(['home']);
  const on=(target,event,fn,options={})=>target.addEventListener(event,fn,{...options,signal:controller.signal});
  let economy=matchMedia('(max-width: 760px), (prefers-reduced-motion: reduce)').matches;
  try{const setting=localStorage.getItem(qualityKey);if(setting==='eco'||setting==='full')economy=setting==='eco';}catch{}
  let scene=null,visible=false,fallbackMode=false,destroyed=false,frame=0,timer=0,last=0,time=0,selected='home',hovered=null,keyboardNav=false,keyboardFocused=null;
  let touring=false,tourTime=0,tourIndex=0,slowFrames=0,renderSamples=0,sampleCost=0,orbitControl=false;
  const tapPointers=new Map();
  const calm=()=>reducedMotion.matches||document.body.classList.contains('calm');
  const status=text=>$('universeStatus').textContent=text;
  function syncKeyboardIndicators(){
    shell.classList.toggle('is-keyboard-nav',keyboardNav);
    for(const item of [...markers,...shortcuts]){
      const active=keyboardNav&&item.dataset.world===selected;
      item.classList.toggle('is-keyboard-active',active);
      if(markers.includes(item))item.classList.toggle('is-keyboard-focus',keyboardNav&&item.dataset.world===keyboardFocused);
    }
  }
  function setKeyboardNav(active){
    const next=Boolean(active);
    if(!next)keyboardFocused=null;
    if(keyboardNav===next){syncKeyboardIndicators();return;}
    keyboardNav=next;
    syncKeyboardIndicators();
  }
  function syncStatus(){
    status(
      fallbackMode
        ? t('universeStatusFallback')
        : orbitControl
          ? t('universeStatusOrbit')
          : touring
            ? t('universeStatusTour')
            : economy
              ? t('universeStatusEco')
              : t('universeStatusReady'),
    );
  }
  function syncOrbitControlLabels(){
    const btn=$('universeControl');
    if(btn){
      btn.setAttribute('aria-pressed',String(orbitControl));
      btn.title=orbitControl ? t('universeControlTitleOn') : t('universeControlTitleOff');
    }
    const label=$('universeControlText');
    if(label)label.textContent=orbitControl ? t('universeControlOn') : t('universeControlOff');
  }
  function setOrbitControl(active){
    const next=Boolean(active)&&!fallbackMode;
    if(orbitControl===next)return;
    orbitControl=next;
    shell.classList.toggle('is-orbit-control',orbitControl);
    syncOrbitControlLabels();
    if(!orbitControl){
      gestures.clear();
      tapPointers.clear();
      stage.classList.remove('is-dragging');
    }
    syncStatus();
    requestDraw();
  }
  function stopFrames(){cancelAnimationFrame(frame);clearTimeout(timer);frame=timer=0;last=0;}
  function requestDraw(){if(scene&&visible&&!document.hidden&&!destroyed&&!frame&&!timer)frame=requestAnimationFrame(tick);}
  function schedule(delay){if(timer||frame)return;timer=setTimeout(()=>{timer=0;requestDraw();},Math.max(0,delay));}
  function markersPosition(){
    for(const marker of markers){const p=scene.project(marker.dataset.world),w=stage.clientWidth,h=stage.clientHeight;
      const shown=p.depth>-1&&p.depth<1&&p.x>8&&p.x<w-8&&p.y>72&&p.y<h-8;
      marker.classList.toggle('is-hidden',!shown);marker.tabIndex=shown?0:-1;
      marker.style.left=`${clamp(p.x,marker.offsetWidth/2+8,w-marker.offsetWidth/2-8)}px`;
      marker.style.top=`${clamp(p.y,76,h-30)}px`;
    }
  }
  function tick(ms){
    frame=0;if(!scene||!visible||document.hidden||destroyed)return;
    const interval=1000/(economy?30:60);
    if(last&&ms-last<interval-.5){schedule(interval-(ms-last));return;}
    const dt=last?Math.min(.06,(ms-last)/1000):1/60;last=ms;
    const animate=!calm();if(animate)time+=dt;
    if(touring){tourTime+=dt;if(tourTime>7){tourTime=0;tourIndex=(tourIndex+1)%worlds.length;choose(worlds[tourIndex].id,{manual:false,fly:true});}}
    const moving=rig.step(dt,!animate);
    const before=performance.now();scene.render(rig,time,animate);markersPosition();
    sampleCost+=performance.now()-before;renderSamples++;
    // Conservative, one-way DPR reduction during this session; no quality oscillation.
    if(renderSamples>=120){if(sampleCost/renderSamples>12)slowFrames++;else slowFrames=0;if(slowFrames>=2){scene.adapt();slowFrames=0;}renderSamples=0;sampleCost=0;}
    if(animate||moving)schedule(Math.max(0,interval-(performance.now()-ms)-4));
  }
  function resize(){if(!scene)return;scene.resize(stage.clientWidth,stage.clientHeight);rig.fit(stage.clientWidth/stage.clientHeight,stage.clientWidth<600);if(shell.classList.contains('is-focused'))rig.focus(scene.position(selected),worldById.get(selected).radius);rig.step(1,true);requestDraw();}
  function setTour(active){touring=active&&!calm()&&!fallbackMode;tourTime=0;tourIndex=worlds.findIndex(w=>w.id===selected);$('universeTour').setAttribute('aria-pressed',String(touring));$('universeTourText').textContent=touring?t('universeTourOn'):t('universeTourOff');syncStatus();requestDraw();}
  function choose(id,{manual=true,fly=false,scroll=false,keyboard=null}={}){
    const world=worldById.get(id);if(!world)return;
    const copy=getWorldCopy(id)||world;
    const changed=selected!==id;
    if(manual)setTour(false);selected=id;seen.add(id);
    if(keyboard!==null)keyboardNav=Boolean(keyboard);
    $('universeWorldTitle').textContent=copy.name;$('universeWorldText').textContent=copy.desc;$('universeIndex').textContent=world.index+' / '+String(worlds.length-1).padStart(2,'0');
    $('universeWorldTag').textContent=copy.tag;$('universeWorldType').textContent=copy.type;
    $('universeProgress').textContent=t('universeProgress',getCurrentLanguage(),{seen:String(seen.size).padStart(2,'0'),total:String(worlds.length).padStart(2,'0')});
    const link=$('universeOpen');link.href=world.href;link.target=world.external?'_blank':'_self';
    if(world.external)link.rel='noopener noreferrer';else link.removeAttribute('rel');
    $('universeOpenText').textContent=copy.cta||(world.id==='home'?t('universeOpenHome'):world.external?t('universeOpenExternal'):t('universeOpenWorld'));
    shell.style.setProperty('--world-color',world.color);shell.dataset.selected=id;
    const worldBox=shell.querySelector('.universe-world');
    if(changed&&worldBox&&!calm()){worldBox.classList.remove('is-switching');void worldBox.offsetWidth;worldBox.classList.add('is-switching');}
    for(const marker of [...markers,...shortcuts]){marker.classList.toggle('is-selected',marker.dataset.world===id);marker.classList.toggle('is-explored',seen.has(marker.dataset.world));marker.setAttribute('aria-pressed',String(marker.dataset.world===id));}
    syncKeyboardIndicators();
    if(scene){scene.select(id);if(fly){rig.focus(scene.position(id),world.radius);shell.classList.add('is-focused');}}
    if(scroll)shell.scrollIntoView({block:'center',behavior:calm()?'instant':'smooth'});
    requestDraw();
  }
  function overview(){setTour(false);shell.classList.remove('is-focused');rig.overview();requestDraw();}
  function hover(id){if(id===hovered)return;hovered=id;scene?.hover(id);stage.classList.toggle('has-hover',!!id);for(const marker of markers)marker.classList.toggle('is-hovered',marker.dataset.world===id);requestDraw();}
  function fallback(){
    if(fallbackMode)return;fallbackMode=true;setOrbitControl(false);setTour(false);stopFrames();lifecycle.dispose();scene=null;resizeObserver.disconnect();gestures.clear();tapPointers.clear();
    shell.classList.remove('is-3d','is-loading','is-focused','is-orbit-control');shell.classList.add('is-fallback');
    for(const marker of markers){marker.classList.remove('is-hidden','is-hovered');marker.style.removeProperty('left');marker.style.removeProperty('top');marker.tabIndex=0;}
    for(const id of ['universeZoomIn','universeZoomOut','universeReset','universeTour','universeFocus','universeControl']){const el=$(id);if(el)el.disabled=true;}
    $('universeQuality').disabled=true;syncStatus();
  }
  const resizeObserver=new ResizeObserver(resize);
  const lifecycle=createSceneLifecycle(async()=>{
    const {createUniverseScene}=await import('./scene.mjs');
    return createUniverseScene(canvas,{worlds,economy,onContextLost:fallback});
  },value=>{
    scene=value;shell.classList.add('is-3d');shell.classList.remove('is-loading');resizeObserver.observe(stage);resize();scene.select(selected);
    syncStatus();requestDraw();
  },error=>{console.warn('[H3H Universe] 3D unavailable:',error.name);fallback();});
  const gestures=createGestureState({
    rotate(dx,dy){setTour(false);rig.rotate(dx,dy);requestDraw();},
    zoom(delta){setTour(false);rig.zoom(delta);requestDraw();},
    tap(x,y){if(!scene)return;const rect=stage.getBoundingClientRect(),id=scene.pick(x-rect.left,y-rect.top);if(id)choose(id,{fly:true,keyboard:false});},
  });
  for(const button of [...markers,...shortcuts]){
    const isMarker=markers.includes(button);
    on(button,'click',e=>choose(button.dataset.world,{fly:true,scroll:shortcuts.includes(button),keyboard:e.detail===0}));
    on(button,'pointerenter',()=>hover(button.dataset.world));on(button,'pointerleave',()=>hover(null));
    on(button,'focus',()=>{
      hover(button.dataset.world);
      if(isMarker&&keyboardNav){keyboardFocused=button.dataset.world;syncKeyboardIndicators();}
    });
    on(button,'blur',()=>{
      hover(null);
      if(isMarker&&keyboardFocused===button.dataset.world){keyboardFocused=null;syncKeyboardIndicators();}
    });
    if(isMarker){
      on(button,'keydown',e=>{
        const nextId=resolveKeyboardWorld(worlds,button.dataset.world,e.key,{allowArrows:true});
        if(!nextId)return;
        e.preventDefault();
        choose(nextId,{fly:true,keyboard:true});
        const nextMarker=markers.find(m=>m.dataset.world===nextId);
        if(nextMarker&&!nextMarker.classList.contains('is-hidden'))nextMarker.focus({preventScroll:true});
      });
    }
  }
  on(document,'pointerdown',e=>{
    if(keyboardNav)setKeyboardNav(false);
    if(orbitControl&&!shell.contains(e.target))setOrbitControl(false);
  },{passive:true});
  on(stage,'pointerdown',e=>{
    if(!scene||e.target.closest('button,a'))return;
    const mode=resolveStagePointerMode({interactive:orbitControl,pointerType:e.pointerType,button:e.button});
    if(mode==='ignore')return;
    if(mode==='tap-only'){
      // Keep native page scroll free on Vision Pro and touch devices; allow tapping planets without capturing scroll.
      tapPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false});
      return;
    }
    gestures.down(e.pointerId,e.clientX,e.clientY);stage.setPointerCapture(e.pointerId);stage.classList.add('is-dragging');setTour(false);
  });
  on(stage,'pointermove',e=>{
    const tap=tapPointers.get(e.pointerId);
    if(tap){
      if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap.moved=true;
      return;
    }
    if(gestures.move(e.pointerId,e.clientX,e.clientY))return;
    if(scene&&e.pointerType==='mouse'){
      const r=stage.getBoundingClientRect();
      if(!calm()){scene.setParallax?.((e.clientX-r.left)/Math.max(1,r.width)*2-1,(e.clientY-r.top)/Math.max(1,r.height)*2-1);requestDraw();}
      if(!e.target.closest('button'))hover(scene.pick(e.clientX-r.left,e.clientY-r.top));
    }
  });
  const end=(e,cancel=false)=>{
    const tap=tapPointers.get(e.pointerId);
    if(tap){
      tapPointers.delete(e.pointerId);
      if(!cancel&&!tap.moved&&scene){
        const rect=stage.getBoundingClientRect(),id=scene.pick(e.clientX-rect.left,e.clientY-rect.top);
        if(id)choose(id,{fly:true,keyboard:false});
      }
      return;
    }
    gestures.end(e.pointerId,e.clientX,e.clientY,cancel);if(!gestures.active)stage.classList.remove('is-dragging');
  };
  on(stage,'pointerup',e=>end(e));on(stage,'pointercancel',e=>end(e,true));on(stage,'lostpointercapture',e=>end(e,true));on(stage,'pointerleave',()=>{scene?.setParallax?.(0,0);if(!gestures.active)hover(null);});
  on(stage,'dblclick',e=>{
    if(!scene||e.target.closest('button,a'))return;
    const r=stage.getBoundingClientRect(),id=scene.pick(e.clientX-r.left,e.clientY-r.top);
    if(!id){overview();return;}
    choose(id,{fly:true,keyboard:false});
  });
  on(stage,'wheel',e=>{
    if(!scene)return;
    if(!shouldConsumeOrbitWheel({interactive:orbitControl,ctrlKey:e.ctrlKey,metaKey:e.metaKey}))return;
    e.preventDefault();setTour(false);rig.zoom(clamp(e.deltaY,-120,120)*.015);requestDraw();
  },{passive:false});
  on(stage,'keydown',e=>{
    if(e.target!==stage||!scene)return;
    if(e.key==='Escape'&&orbitControl){e.preventDefault();setOrbitControl(false);return;}
    const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'];if(!keys.includes(e.key))return;e.preventDefault();setTour(false);
    setKeyboardNav(true);
    if(e.key==='Home')overview();else if(e.key==='+'||e.key==='=')rig.zoom(-1);else if(e.key==='-')rig.zoom(1);else rig.rotate(e.key==='ArrowLeft'?-35:e.key==='ArrowRight'?35:0,e.key==='ArrowUp'?-30:e.key==='ArrowDown'?30:0);requestDraw();
  });
  on($('universeControl'),'click',()=>setOrbitControl(!orbitControl));
  on($('universeZoomIn'),'click',()=>{rig.zoom(-1.6);setTour(false);requestDraw();});
  on($('universeZoomOut'),'click',()=>{rig.zoom(1.6);setTour(false);requestDraw();});
  on($('universeReset'),'click',overview);
  on($('universeFocus'),'click',e=>choose(selected,{fly:true,keyboard:e.detail===0}));
  on($('universeExplore'),'click',e=>choose('cosmic',{fly:true,scroll:true,keyboard:e.detail===0}));
  on($('universeTour'),'click',()=>{setTour(!touring);if(touring)choose(selected,{manual:false,fly:true});});
  for(const [id,step] of [['universePrev',-1],['universeNext',1]])on($(id),'click',e=>choose(stepWorldId(worlds,selected,step),{fly:true,keyboard:e.detail===0}));
  $('universeQuality').setAttribute('aria-pressed',String(economy));
  on($('universeQuality'),'click',()=>{economy=!economy;try{localStorage.setItem(qualityKey,economy?'eco':'full');}catch{}$('universeQuality').setAttribute('aria-pressed',String(economy));scene?.quality(economy);syncStatus();requestDraw();});
  const dialog=$('universeSearchDialog'),search=$('universeSearchInput'),results=$('universeSearchResults');
  function searchWorlds(){
    const lang=getCurrentLanguage();
    const q=search.value.trim().toLocaleLowerCase(lang);results.replaceChildren();
    for(const world of worlds.filter(w=>{
      const copy=getWorldCopy(w.id,lang)||w;
      return [w.id,w.name,w.label,w.type,w.desc,w.keywords||'',copy.name,copy.label,copy.type,copy.desc,copy.keywords||''].join(' ').toLocaleLowerCase(lang).includes(q);
    })){
      const copy=getWorldCopy(world.id,lang)||world;
      const button=document.createElement('button');button.type='button';button.dataset.searchWorld=world.id;
      const orb=document.createElement('span');orb.className='world-orb world-orb-'+world.kind;orb.setAttribute('aria-hidden','true');
      const text=document.createElement('span'),name=document.createElement('strong'),type=document.createElement('small');name.textContent=copy.name;type.textContent=copy.type;text.append(name,type);
      const arrow=document.createElement('span');arrow.textContent='↗';button.append(orb,text,arrow);results.append(button);
    }
    $('universeSearchEmpty').hidden=results.childElementCount>0;
  }
  function openSearch(){if(dialog.open)return;search.value='';searchWorlds();dialog.showModal();search.focus();}
  on($('universeSearch'),'click',openSearch);on($('universeSearchClose'),'click',()=>dialog.close());on(search,'input',searchWorlds);
  on(search,'keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus();}if(e.key==='Enter'&&results.childElementCount===1){e.preventDefault();results.querySelector('button').click();}});
  on(results,'click',e=>{const button=e.target.closest('[data-search-world]');if(!button)return;dialog.close();choose(button.dataset.searchWorld,{fly:true,scroll:true,keyboard:e.detail===0});});
  on(dialog,'click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
  on(dialog,'close',()=>$('universeSearch').focus({preventScroll:true}));
  on(document,'keydown',e=>{
    if(e.key==='Escape'&&orbitControl){setOrbitControl(false);return;}
    if(e.key==='Tab')setKeyboardNav(true);
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,[contenteditable="true"]')||document.querySelector('dialog[open]')||document.body.classList.contains('c3-focused-body'))return;
    if(e.key==='/'){e.preventDefault();setKeyboardNav(true);openSearch();return;}
    const nextId=resolveKeyboardWorld(worlds,selected,e.key);
    if(nextId){choose(nextId,{fly:true,keyboard:true});}
  });
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){lifecycle.start().then(requestDraw);}else{stopFrames();setOrbitControl(false);gestures.clear();tapPointers.clear();}},{rootMargin:'100px 0px'});observer.observe(shell);
  function motionChanged(){if(calm()){setTour(false);scene?.setParallax?.(0,0);}$('universeTour').disabled=calm()||fallbackMode;requestDraw();}
  const motionObserver=new MutationObserver(motionChanged);motionObserver.observe(document.body,{attributes:true,attributeFilter:['class']});on(reducedMotion,'change',motionChanged);
  on(document,'visibilitychange',()=>{if(document.hidden){stopFrames();setOrbitControl(false);gestures.clear();tapPointers.clear();}else requestDraw();});
  on(window,'blur',()=>{gestures.clear();tapPointers.clear();});
  on(window,'pagehide',e=>{stopFrames();if(!e.persisted)destroy();});on(window,'pageshow',()=>requestDraw());
  on(window,'h3h:langchange',()=>{
    syncOrbitControlLabels();
    $('universeTourText').textContent=touring?t('universeTourOn'):t('universeTourOff');
    choose(selected,{manual:false});
    syncStatus();
    if(dialog.open)searchWorlds();
  });
  function destroy(){if(destroyed)return;destroyed=true;stopFrames();lifecycle.dispose();scene=null;controller.abort();observer.disconnect();resizeObserver.disconnect();motionObserver.disconnect();gestures.clear();tapPointers.clear();}
  syncOrbitControlLabels();
  choose('home');motionChanged();
  return {destroy};
}
const shell=typeof document!=='undefined'?document.getElementById('universeShell'):null;
if(shell)mountUniverse(shell);

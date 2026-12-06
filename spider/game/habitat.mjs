import {C} from './runtime.mjs';
import {_e,Me} from './store.mjs';
import {speciesById,biomeById,preyPosition,WEB} from './catalog.mjs';
import {computeSpiderGrowthScale} from './molt.mjs';
import {computeHungerVitality} from './vitality.mjs';
import {clampSimPointSafe} from './terrarium-custom.mjs';
import {createScene,createPrey,stepScene,catchFireflyTarget} from './simulation.mjs';
import {createPainter} from './painter.mjs';
import {createTerrarium3D} from './terrarium3d.mjs';
import {spiderT, spiderBiome, translateSpiderDynamicText} from './i18n.mjs';

export const Pe=createScene,Fe=createPrey;
const h=C.createElement;

export function Be(props){
  const stageRef=C.useRef(null),canvas2d=C.useRef(null),container=C.useRef(null),latest=C.useRef(props);
  const pointer=C.useRef(null),look=C.useRef(null),engine3d=C.useRef(null),bubbleRef=C.useRef(null);
  const [ready,setReady]=C.useState(false),[error,setError]=C.useState(''),[mode3d,setMode3d]=C.useState(true);
  const [camPreset,setCamPreset]=C.useState('overview');
  const [miniHud,setMiniHud]=C.useState({active:false,score:0,leftSec:0});
  const miniHudRef=C.useRef({active:false,score:0,leftSec:0});
  latest.current=props;

  // Sync Firefly Chase HUD banner immediately on start/stop without waiting for next software-WebGL tick
  C.useEffect(()=>{
    const mg=props.scene.current?.minigame;
    if(props.miniActive&&mg?.active){
      const leftSec=Math.max(1,Math.ceil((mg.endsAt-performance.now())/1000));
      const next={active:true,score:mg.score||0,leftSec};
      miniHudRef.current=next;
      setMiniHud(next);
    }else if(!props.miniActive&&miniHudRef.current.active){
      const next={active:false,score:0,leftSec:0};
      miniHudRef.current=next;
      setMiniHud(next);
    }
  },[props.miniActive,props.scene]);

  // Expose imperative helpers (mist FX, camera preset) to parent app
  C.useEffect(()=>{
    if(!props.habitatApiRef)return;
    props.habitatApiRef.current={
      triggerMistFx:()=>engine3d.current?.triggerMistFx?.(),
      setCameraPreset:(preset)=>{
        setCamPreset(preset);
        engine3d.current?.setCameraPreset?.(preset);
      }
    };
    return()=>{
      if(props.habitatApiRef)props.habitatApiRef.current=null;
    };
  },[props.habitatApiRef]);

  // Interactive 3D WebGL Terrarium lifecycle (with graceful fallback to 2D Canvas)
  C.useEffect(()=>{
    if(!mode3d)return;
    let destroyed=false,frame=0,timer=0,last=0,visible=true,lastActivity='',engine=null,lastMolts=null,prevSpiderX=null,prevSpiderY=null,smoothSpeed=0;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');

    function stop(){
      if(frame){cancelAnimationFrame(frame);frame=0;}
      if(timer){clearTimeout(timer);timer=0;}
      last=0;
    }
    function scheduleNext(){
      if(destroyed||document.hidden||!visible||!engine)return;
      if(engine.isSoftwareGl){
        engine.afterDraw(()=>{timer=0;if(!destroyed&&!document.hidden&&visible)tick(performance.now());},id=>{timer=id;});
      }else{
        frame=requestAnimationFrame(tick);
      }
    }
    function start(){
      if(!destroyed&&!document.hidden&&visible&&engine&&!frame&&!timer){
        frame=requestAnimationFrame(tick);
      }
    }
    function syncMiniHud(state,time){
      const mg=state.minigame;
      const active=!!mg?.active;
      const score=mg?.score||0;
      const leftSec=active?Math.max(0,Math.ceil((mg.endsAt-time)/1000)):0;
      const prev=miniHudRef.current;
      if(prev.active!==active||prev.score!==score||prev.leftSec!==leftSec){
        miniHudRef.current={active,score,leftSec};
        setMiniHud({active,score,leftSec});
      }
    }
    function tick(time){
      frame=0;timer=0;
      if(destroyed||document.hidden||!visible||!engine)return;
      const dt=last?Math.min(80,Math.max(8,time-last)):16;
      last=time;
      const state=props.scene.current,p=latest.current;
      if(p.pet){
        const goal=computeSpiderGrowthScale(p.pet);
        state.scale+=(goal-state.scale)*.06;
        const curMolts=Number.isSafeInteger(p.pet.molts)?p.pet.molts:0;
        if(lastMolts===null){
          lastMolts=curMolts;
          state.scale=goal;
        }else if(curMolts>lastMolts){
          lastMolts=curMolts;
          state.target=state.x;
          state.targetY=state.y;
          state.nextMove=time+5200;
          state.reaction='Линька! Стал крупнее';
          state.reactionUntil=time+9000;
          state.moltUntil=time+7500;
        }else if(curMolts<lastMolts){
          lastMolts=curMolts;
        }
        const events=stepScene(state,p.pet,dt,time);
        const dtSec=Math.max(0.008,dt/1000);
        const instSpeed=prevSpiderX===null?0:Math.hypot(state.x-prevSpiderX,state.y-prevSpiderY)/dtSec;
        prevSpiderX=state.x;prevSpiderY=state.y;
        smoothSpeed=instSpeed>400?0:smoothSpeed+(instSpeed-smoothSpeed)*0.35;
        if(state.moltUntil&&time<state.moltUntil&&!state.food){
          state.activity='Линяет — сбрасывает старый панцирь и растёт';
        }
        for(const event of events){
          if(event==='caught')p.onCaught();
          else if(event==='sleep')p.onSleep();
          else if(event==='wake')p.onWake();
          else if(event==='minigame_end')p.onMiniGameEnd?.(state.minigame?.lastFinalScore??state.minigame?.score??0);
        }
        syncMiniHud(state,time);
        if(state.activity!==lastActivity){lastActivity=state.activity;p.onActivity(lastActivity);}
        const overlay=engine.draw(state,p.pet,dt,time,motion.matches,p.placing);
        if(p.onMotionStep){
          const mossSt=p.onMotionStep(dt,{
            speedPxPerSec:smoothSpeed,
            species:state.species,
            biome:p.pet.biome,
            mode:state.mode,
            clip:state.clip,
            foodPhase:state.food?.phase||null,
            moodState:p.pet.moodState||'calm',
            scale:state.scale,
            hiding:state.hiding,
            jump:state.jump,
            x:state.x,
            y:state.y
          },time);
          if(mossSt&&engine.canvas){
            engine.canvas.dataset.mossAudio=mossSt.mode;
            engine.canvas.dataset.mossActivity=mossSt.activityLevel.toFixed(2);
            engine.canvas.dataset.mossGain=mossSt.stepGain.toFixed(4);
            engine.canvas.dataset.mossSteps=String(mossSt.stepCount);
            if(mossSt.ambience){
              engine.canvas.dataset.ambienceMode=mossSt.ambience.mode;
              engine.canvas.dataset.ambienceDrops=String(mossSt.ambience.dropCount);
              engine.canvas.dataset.ambienceTaps=String(mossSt.ambience.tapCount);
            }
          }
        }
        const bubble=bubbleRef.current;
        if(bubble){
          const text=state.reaction&&time<state.reactionUntil?state.reaction:state.mode==='sleeping'?'z Z':'';
          if(text&&overlay){
            bubble.textContent=translateSpiderDynamicText(text,p.lang||'ru');
            bubble.style.left=overlay.xPct.toFixed(1)+'%';
            bubble.style.top=overlay.yPct.toFixed(1)+'%';
            bubble.hidden=false;
          }else{
            bubble.hidden=true;
          }
        }
      }
      scheduleNext();
    }

    try{
      engine=createTerrarium3D(stageRef.current,{onContextLost:()=>{if(!destroyed)setMode3d(false);}});
      engine3d.current=engine;
      setReady(true);
    }catch{
      setMode3d(false);
      return;
    }

    // Smooth pointer orbit / pinch zoom / click raycasting on the 3D canvas
    const el=engine.canvas;
    const pointers=new Map();
    let dragStart=null,dragMoved=0,pinchDist=0,lastHoverAt=0;

    function onPointerDown(e){
      if(e.button!==undefined&&e.button!==0)return;
      try{el.setPointerCapture?.(e.pointerId);}catch{}
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===1){
        dragStart={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY};
        dragMoved=0;
      }else if(pointers.size===2){
        const [a,b]=[...pointers.values()];
        pinchDist=Math.hypot(a.x-b.x,a.y-b.y);
      }
    }
    function onPointerMove(e){
      const r=el.getBoundingClientRect();
      if(r.width&&r.height){
        engine.setLookBias((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
      }
      const p=latest.current;
      const sp=speciesById(p.pet?.species).id;
      if(p.placing)engine.updateReticle(e.clientX,e.clientY,sp,true);

      const now=performance.now();
      if(pointers.size===0&&now-lastHoverAt>=50){
        lastHoverAt=now;
        engine.hoverAt?.(e.clientX,e.clientY,p.placing);
      }

      if(pointers.has(e.pointerId)){
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pointers.size===2){
          const [a,b]=[...pointers.values()];
          const nextDist=Math.hypot(a.x-b.x,a.y-b.y);
          if(pinchDist>0)engine.zoomBy((pinchDist-nextDist)*0.025);
          pinchDist=nextDist;
          dragMoved=99;
        }else if(dragStart){
          const dx=e.clientX-dragStart.lastX,dy=e.clientY-dragStart.lastY;
          dragStart.lastX=e.clientX;dragStart.lastY=e.clientY;
          dragMoved+=Math.hypot(dx,dy);
          if(dragMoved>5&&!p.placing){
            engine.orbitBy(-dx*0.0055,-dy*0.0042);
          }
        }
      }
    }
    function onPointerUp(e){
      const wasClick=pointers.size===1&&dragStart&&dragMoved<7;
      pointers.delete(e.pointerId);
      if(pointers.size<2)pinchDist=0;
      if(pointers.size===0)dragStart=null;
      if(!wasClick)return;

      const p=latest.current,s=props.scene.current,sp=speciesById(p.pet?.species).id;
      const hit=engine.raycastAt(e.clientX,e.clientY,sp,p.placing);
      if(!hit)return;
      if(hit.kind==='firefly'&&s.minigame?.active){
        const now=performance.now();
        if(catchFireflyTarget(s,now)){
          p.onMiniGameCatch?.(s.minigame.score);
          syncMiniHud(s,now);
        }
        return;
      }
      if(p.placing&&hit.sim){p.onPlace(hit.sim.x,hit.sim.y);return;}
      if(hit.kind==='house'){s.mode==='sleeping'?p.onWake():p.onSleep();return;}
      if(hit.kind==='spider'){p.onTouch();return;}
      if(hit.kind==='plant'&&hit.plantId){
        const res=engine.touchPlant?.(hit.plantId);
        if(res)p.onPlantTouch?.(res);
        return;
      }
      if(hit.kind==='terrain'&&hit.sim&&!s.food&&s.mode==='awake'&&(sp==='jumper'||sp==='funnel')){
        const safe=clampSimPointSafe(hit.sim.x,hit.sim.y,sp,p.pet?.decor);
        s.target=safe.x;
        s.targetY=safe.y;
        s.until=0;
        s.activityKind='';
        s.nextMove=performance.now()+9000;
      }
    }
    function onPointerCancel(e){pointers.delete(e.pointerId);if(pointers.size===0)dragStart=null;pinchDist=0;}
    function onPointerLeave(){engine.clearLookBias();engine.updateReticle(null,null,'jumper',false);}
    function onWheel(e){e.preventDefault();engine.zoomBy(e.deltaY*0.008);}
    function onKeyDown(e){
      const p=latest.current,s=props.scene.current,sp=speciesById(p.pet?.species).id;
      if(e.key==='Escape'){
        if(s.minigame?.active){p.onMiniGameStop?.();return;}
        p.onCancel();
      }
      if(e.key==='Enter'){
        e.preventDefault();
        if(s.minigame?.active){
          const now=performance.now();
          if(catchFireflyTarget(s,now)){p.onMiniGameCatch?.(s.minigame.score);syncMiniHud(s,now);}
          return;
        }
        if(p.placing)p.onPlace(sp==='weaver'?WEB.x+90:s.x+170,sp==='weaver'?WEB.y+70:540);
        else p.onTouch();
      }
      if(['ArrowLeft','ArrowRight'].includes(e.key)&&(sp==='jumper'||sp==='funnel')&&!s.food){
        e.preventDefault();
        const safe=clampSimPointSafe(s.x+(e.key==='ArrowRight'?130:-130),s.y,sp,p.pet?.decor);
        s.target=safe.x;
        s.targetY=safe.y;
      }
      if(e.key==='q'||e.key==='Q')engine.orbitBy(-0.18,0);
      if(e.key==='e'||e.key==='E')engine.orbitBy(0.18,0);
    }

    el.addEventListener('pointerdown',onPointerDown);
    el.addEventListener('pointermove',onPointerMove);
    el.addEventListener('pointerup',onPointerUp);
    el.addEventListener('pointercancel',onPointerCancel);
    el.addEventListener('pointerleave',onPointerLeave);
    el.addEventListener('wheel',onWheel,{passive:false});
    el.addEventListener('keydown',onKeyDown);

    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;visible?start():stop();},{rootMargin:'100px'});
    observer.observe(container.current);
    const visibility=()=>document.hidden?stop():start();
    document.addEventListener('visibilitychange',visibility);
    start();

    return()=>{
      destroyed=true;stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      el.removeEventListener('pointerdown',onPointerDown);
      el.removeEventListener('pointermove',onPointerMove);
      el.removeEventListener('pointerup',onPointerUp);
      el.removeEventListener('pointercancel',onPointerCancel);
      el.removeEventListener('pointerleave',onPointerLeave);
      el.removeEventListener('wheel',onWheel);
      el.removeEventListener('keydown',onKeyDown);
      engine?.dispose();
      engine3d.current=null;
    };
  },[props.scene,mode3d]);

  // Automatic 2D Canvas fallback when WebGL is unavailable or context is lost
  C.useEffect(()=>{
    if(mode3d)return;
    let destroyed=false,frame=0,last=0,visible=true,painter=null,lastActivity='',prevSpiderX=null,prevSpiderY=null,smoothSpeed=0;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const load=(path,optional=false)=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>optional?resolve(null):reject(Error('Изображение не загрузилось'));image.src=Me('/h3h/assets/'+path);});
    function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
    function start(){if(!destroyed&&!document.hidden&&visible&&painter&&!frame)frame=requestAnimationFrame(tick);}
    function tick(time){
      frame=0;if(destroyed||document.hidden||!visible)return;
      if(last&&time-last<32){start();return;}
      const dt=last?Math.min(80,time-last):16;last=time;
      const state=props.scene.current,p=latest.current;
      if(p.pet){
        const goal=computeSpiderGrowthScale(p.pet);
        state.scale+=(goal-state.scale)*.06;
        const events=stepScene(state,p.pet,dt,time);
        const dtSec=Math.max(0.008,dt/1000);
        const instSpeed=prevSpiderX===null?0:Math.hypot(state.x-prevSpiderX,state.y-prevSpiderY)/dtSec;
        prevSpiderX=state.x;prevSpiderY=state.y;
        smoothSpeed=instSpeed>400?0:smoothSpeed+(instSpeed-smoothSpeed)*0.35;
        for(const event of events){
          if(event==='caught')p.onCaught();
          else if(event==='sleep')p.onSleep();
          else if(event==='wake')p.onWake();
          else if(event==='minigame_end')p.onMiniGameEnd?.(state.minigame?.lastFinalScore??state.minigame?.score??0);
        }
        if(state.activity!==lastActivity){lastActivity=state.activity;p.onActivity(lastActivity);}
        painter.draw(state,p.pet,time,motion.matches,p.placing,pointer.current,p.selectedFood,look.current);
        if(p.onMotionStep){
          const mossSt=p.onMotionStep(dt,{
            speedPxPerSec:smoothSpeed,
            species:state.species,
            biome:p.pet.biome,
            mode:state.mode,
            clip:state.clip,
            foodPhase:state.food?.phase||null,
            moodState:p.pet.moodState||'calm',
            scale:state.scale,
            hiding:state.hiding,
            jump:state.jump,
            x:state.x,
            y:state.y
          },time);
          if(mossSt&&canvas2d.current){
            canvas2d.current.dataset.mossAudio=mossSt.mode;
            canvas2d.current.dataset.mossActivity=mossSt.activityLevel.toFixed(2);
            canvas2d.current.dataset.mossGain=mossSt.stepGain.toFixed(4);
            canvas2d.current.dataset.mossSteps=String(mossSt.stepCount);
          }
        }
        canvas2d.current.dataset.phase=state.food?.phase||(state.hiding?'hiding':state.mode);
        canvas2d.current.dataset.species=state.species;
        canvas2d.current.dataset.molts=String(Number.isSafeInteger(p.pet.molts)?p.pet.molts:0);
        canvas2d.current.dataset.scale=state.scale.toFixed(3);
        canvas2d.current.dataset.mood=p.pet.moodState||'calm';
        canvas2d.current.dataset.hiding=state.hiding?'1':'0';
        canvas2d.current.dataset.trailCount='0';
        const v2=computeHungerVitality(p.pet.hunger);
        canvas2d.current.dataset.vitality=v2.vitality.toFixed(2);
        canvas2d.current.dataset.vitalityTier=v2.tier;
        canvas2d.current.dataset.hunger=String(v2.hunger);
        canvas2d.current.dataset.renderer='2d';
      }
      start();
    }
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;visible?start():stop();},{rootMargin:'100px'});observer.observe(container.current);
    const visibility=()=>document.hidden?stop():start();document.addEventListener('visibilitychange',visibility);
    Promise.all([load('terrarium.png'),load('spider-sheet.png'),load('prey-animations.png',true),load('spider-extra.png',true),load('spider-house.png',true),...Object.values(_e).map(food=>load(food.image.split('/').pop())),load('weaver-v17.png'),load('funnel-v17.png')]).then(([terrarium,spider,prey,extra,house,fly,cricket,worm,beetle,weaver,funnel])=>{
      if(destroyed)return;const ctx=canvas2d.current.getContext('2d');if(!ctx)throw Error('Canvas недоступен');painter=createPainter(ctx,{terrarium,spider,prey,extra,house,fly,cricket,worm,beetle,weaver,funnel});setReady(true);start();
    }).catch(()=>{if(!destroyed)setError('Не удалось открыть террариум. Обновите страницу.');});
    return()=>{destroyed=true;stop();observer.disconnect();document.removeEventListener('visibilitychange',visibility);painter?.dispose();};
  },[props.scene,mode3d]);

  const lang=props.lang||'ru';
  const kind=speciesById(props.pet?.species),biome=spiderBiome(biomeById(props.pet?.biome),lang);
  const micro=props.pet?.microclimate||{tempC:22.4,humidity:74,comfort:'Идеальный климат'};
  const comfortText=translateSpiderDynamicText(micro.comfort,lang);
  const activityText=translateSpiderDynamicText(props.activity,lang);

  function point2d(event){const r=canvas2d.current.getBoundingClientRect();return{x:(event.clientX-r.left)/r.width*1152,y:(event.clientY-r.top)/r.height*704};}
  function place2d(event){
    const p=point2d(event),s=props.scene.current;
    if(props.placing){const spot=preyPosition(kind.id,p.x,p.y);props.onPlace(spot.x,spot.y);return;}
    if(Math.abs(p.x-210)<100&&p.y>385&&p.y<578){s.mode==='sleeping'?props.onWake():props.onSleep();return;}
    if(Math.abs(p.x-s.x)<90*s.scale&&Math.abs(p.y-(s.y-55*s.scale))<100*s.scale){props.onTouch();return;}
    if(!s.food&&s.mode==='awake'&&(kind.id==='jumper'||kind.id==='funnel')){const safe=clampSimPointSafe(p.x,p.y,kind.id,props.pet?.decor);s.target=safe.x;s.targetY=safe.y;s.until=0;s.activityKind='';s.nextMove=performance.now()+9000;}
  }
  function selectCamera(preset){
    setCamPreset(preset);
    engine3d.current?.setCameraPreset(preset);
  }

  return h('div',{className:'habitat '+(props.placing?'placing ':'')+(miniHud.active?'minigame-on ':'')+(mode3d?'is-3d':'is-2d'),ref:container,'data-biome':biome.id,'data-lighting':props.pet?.lighting||'day','data-lamp':props.pet?.lampOn?'1':'0'},
    mode3d
      ? h('div',{className:'habitat-3d-stage',ref:stageRef,'data-testid':'terrarium-3d-stage'})
      : h('canvas',{ref:canvas2d,width:1152,height:704,tabIndex:0,'aria-label':spiderT(lang,'canvasAria'),onPointerMove:event=>{const r=canvas2d.current.getBoundingClientRect();const nx=(event.clientX-r.left)/r.width,ny=(event.clientY-r.top)/r.height;look.current={x:nx,y:ny};pointer.current=preyPosition(kind.id,nx*1152,ny*704);},onPointerLeave:()=>{pointer.current=null;look.current=null;},onPointerUp:place2d,onKeyDown:event=>{
          const s=props.scene.current;if(event.key==='Escape')props.onCancel();
          if(event.key==='Enter'){event.preventDefault();if(props.placing)props.onPlace(kind.id==='weaver'?WEB.x+90:s.x+170,kind.id==='weaver'?WEB.y+70:540);else props.onTouch();}
          if(['ArrowLeft','ArrowRight'].includes(event.key)&&(kind.id==='jumper'||kind.id==='funnel')&&!s.food){event.preventDefault();const safe=clampSimPointSafe(s.x+(event.key==='ArrowRight'?130:-130),s.y,kind.id,props.pet?.decor);s.target=safe.x;s.targetY=safe.y;}
        }}),
    mode3d&&h('div',{className:'habitat-3d-bubble',ref:bubbleRef,hidden:true,'aria-hidden':'true'}),
    h('div',{className:'habitat-top'},
      h('div',{className:'habitat-hud-left'},
        h('span',{className:'hud-climate',title:comfortText},
          h('span',{className:'hud-climate-val'},micro.tempC.toFixed(1)+'°C'),
          h('span',{className:'hud-sep','aria-hidden':'true'},'·'),
          h('span',{className:'hud-climate-val'},micro.humidity+'%'),
          props.pet?.lampOn&&h('span',{className:'hud-lamp-flag'},spiderT(lang,'hudLampFlag'))
        ),
        h('span',{className:'hud-biome'},biome.name)
      ),
      h('div',{className:'habitat-controls'},
        mode3d&&h('div',{className:'cam-presets',role:'group','aria-label':spiderT(lang,'camGroupAria')},
          h('button',{type:'button',className:'cam-btn'+(camPreset==='overview'?' active':''),onClick:()=>selectCamera('overview')},spiderT(lang,'camOverview')),
          h('button',{type:'button',className:'cam-btn cam-btn-closeup'+(camPreset==='closeup'?' active':''),onClick:()=>selectCamera('closeup')},spiderT(lang,'camCloseup')),
          h('button',{type:'button',className:'cam-btn'+(camPreset==='macro'?' active':''),onClick:()=>selectCamera('macro')},spiderT(lang,'camMacro')),
          h('button',{type:'button',className:'cam-btn'+(camPreset==='top'?' active':''),onClick:()=>selectCamera('top')},spiderT(lang,'camTop'))
        ),
        h('button',{type:'button',className:'hud-icon-btn'+(props.pet?.lighting==='night'?' active':''),'aria-label':spiderT(lang,props.pet?.lighting==='night'?'lightToDayAria':'lightToNightAria'),'aria-pressed':props.pet?.lighting==='night',title:spiderT(lang,props.pet?.lighting==='night'?'lightNightTitle':'lightDayTitle'),onClick:()=>props.onToggleLighting?.()},props.pet?.lighting==='night'?'☾':'☀'),
        h('button',{type:'button',className:'hud-icon-btn fullscreen','aria-label':spiderT(lang,'fullscreenAria'),title:spiderT(lang,'fullscreenTitle'),onClick:()=>{const request=document.fullscreenElement?document.exitFullscreen():container.current.requestFullscreen?.();request?.catch(()=>setError(spiderT(latest.current.lang||'ru','fullscreenErr')));}},'⛶')
      )
    ),
    miniHud.active&&h('div',{className:'minigame-banner',role:'status','aria-live':'polite'},
      h('span',{className:'minigame-title'},spiderT(lang,'miniTitle')),
      h('span',{className:'minigame-stat'},spiderT(lang,'miniScoreLabel'),h('strong',null,miniHud.score)),
      h('span',{className:'minigame-stat'},spiderT(lang,'miniSec',{n:miniHud.leftSec})),
      h('button',{type:'button',className:'minigame-stop',onClick:()=>props.onMiniGameStop?.()},spiderT(lang,'miniStop'))
    ),
    props.placing&&h('div',{className:'placement-instruction'},
      h('span',null,kind.id==='weaver'?spiderT(lang,'placeWeaver'):spiderT(lang,'placeGround')),
      h('button',{type:'button',onClick:props.onCancel},spiderT(lang,'cancel'))
    ),
    h('div',{className:'habitat-bottom-bar'},
      h('div',{className:'habitat-caption','aria-live':'polite'},
        h('span',{className:'caption-glyph','aria-hidden':'true'},'◈'),
        h('span',null,activityText)
      ),
      !props.placing&&!miniHud.active&&h('span',{className:'habitat-hint'},mode3d?spiderT(lang,'hint3d'):spiderT(lang,'hint2d'))
    ),
    !ready&&h('div',{className:'habitat-loading'},error?translateSpiderDynamicText(error,lang):spiderT(lang,'loading3d')),
    ready&&error&&h('span',{className:'habitat-hint',role:'status'},translateSpiderDynamicText(error,lang))
  );
}

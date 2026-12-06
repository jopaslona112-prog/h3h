import {WEB,FUNNEL,onWeb,clamp,speciesById} from './catalog.mjs';
import {createSilkState} from './silk-web.mjs';
import {clampSimPointSafe, WATER_DISH_POS, BASK_SPOT_POS} from './terrarium-custom.mjs';
import {worldToSim2D} from './terrarium3d-math.mjs';

const WATER_DISH_SIM = worldToSim2D(WATER_DISH_POS.x - 0.92, 0.25, WATER_DISH_POS.z - 0.18, 'jumper');
const BASK_SPOT_SIM = worldToSim2D(BASK_SPOT_POS.x, 0.25, BASK_SPOT_POS.z, 'jumper');

export const createScene = ()=>({
  x:540,y:552,target:540,targetY:552,facing:1,clip:'idle',started:0,until:0,
  nextMove:4800,nextNap:90000,sleepUntil:0,food:null,reaction:'',reactionUntil:0,
  scale:.68,mode:'awake',finishing:false,species:null,web:0,activity:'Осматривается',
  jump:0,hiding:false,coaxUntil:0,digging:false,activityKind:'',activityUntil:0,
  minigame:{active:false,endsAt:0,score:0,targetX:0.8,targetY:1.8,targetZ:0.4,spawnedAt:0,combo:0},
  silk:createSilkState()
});

export const createPrey = (kind,x,y)=>({kind,x,y,phase:'roam',elapsed:0,direction:1,nextWander:0,wanderTarget:x,wrap:0});

function move(s,x,y,speed,dt) {
  const dx=x-s.x,dy=y-s.y,d=Math.hypot(dx,dy),step=Math.min(d,speed*dt/1000);
  if(Math.abs(dx)>0.5)s.facing=dx>=0?1:-1;
  if(d>.1){s.x+=dx/d*step;s.y+=dy/d*step;}
  s.clip=d>4?'walk':'idle';
  return d<=Math.max(5,step);
}

function phase(food,value){food.phase=value;food.elapsed=0;}

function wander(f,dt,time,random) {
  if(time>f.nextWander){f.nextWander=time+1000+random()*1300;f.wanderTarget=clamp(f.x+(random()-.5)*230,275,950);}
  const dx=f.wanderTarget-f.x;f.direction=dx>=0?1:-1;
  f.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*({fly:.052,cricket:.044,worm:.014,beetle:.03}[f.kind]||.03));
}

/**
 * Trigger any expressive spider animation directly:
 * 'dance' | 'dig' | 'stretch' | 'drink' | 'bask' | 'threat' | 'spin_happy'
 */
export function triggerSpiderAction(s, pet, actionKind, time) {
  if (!s || !pet || s.food) return false;
  const speciesId = speciesById(pet.species).id;
  s.mode = 'awake';
  s.hiding = false;
  s.coaxUntil = time + 9000;
  s.started = time;
  s.digging = false;

  if (actionKind === 'drink') {
    const safe = clampSimPointSafe(WATER_DISH_SIM.x, WATER_DISH_SIM.y, speciesId, pet.decor);
    s.target = safe.x;
    s.targetY = safe.y;
    s.activityKind = 'drink';
    s.activityUntil = time + 4600;
    s.until = time + 4600;
    s.clip = 'walk';
    s.reaction = 'Пью росу!';
    s.reactionUntil = time + 2400;
    s.activity = 'Идёт к каменной поилке попить воды';
    return true;
  }
  if (actionKind === 'bask') {
    const safe = clampSimPointSafe(BASK_SPOT_SIM.x, BASK_SPOT_SIM.y, speciesId, pet.decor);
    s.target = safe.x;
    s.targetY = safe.y;
    s.activityKind = 'bask';
    s.activityUntil = time + 5200;
    s.until = time + 5200;
    s.clip = 'walk';
    s.reaction = 'Тепло и уютно';
    s.reactionUntil = time + 2400;
    s.activity = 'Расположился погреться в тёплом луче';
    return true;
  }
  if (actionKind === 'threat') {
    s.activityKind = 'threat';
    s.activityUntil = time + 2800;
    s.until = time + 2800;
    s.clip = 'threat';
    s.reaction = 'Боевая стойка!';
    s.reactionUntil = time + 2200;
    s.activity = 'Поднимает передние лапки в игривой стойке';
    return true;
  }
  if (actionKind === 'spin_happy') {
    s.activityKind = 'spin_happy';
    s.activityUntil = time + 2400;
    s.until = time + 2400;
    s.clip = 'spin_happy';
    s.reaction = 'Ура!';
    s.reactionUntil = time + 2000;
    s.activity = 'Радостно кружится и подпрыгивает';
    return true;
  }
  if (actionKind === 'groom') {
    s.activityKind = 'groom';
    s.activityUntil = time + 3600;
    s.until = time + 3600;
    s.clip = 'groom';
    s.reaction = 'Чищу лапки';
    s.reactionUntil = time + 2400;
    s.activity = 'Аккуратно чистит передние лапки педипальпами';
    return true;
  }
  if (actionKind === 'dance' || (!actionKind && speciesId === 'jumper')) {
    s.activityKind = 'dance';
    s.activityUntil = time + 3800;
    s.until = time + 3800;
    s.clip = 'dance';
    s.reaction = '♪ Танец!';
    s.reactionUntil = time + 2600;
    s.activity = 'Танцует паучий танец и быстро машет лапками';
    return true;
  }
  if (actionKind === 'dig' || (!actionKind && speciesId === 'funnel')) {
    s.target = FUNNEL.x;
    s.targetY = FUNNEL.y;
    s.activityKind = 'dig';
    s.activityUntil = time + 4200;
    s.until = time + 4200;
    s.clip = 'dig';
    s.digging = true;
    s.reaction = 'Копаю норку!';
    s.reactionUntil = time + 2400;
    s.activity = 'Вгрызается в землю и углубляет норку';
    return true;
  }
  s.activityKind = 'stretch';
  s.activityUntil = time + 3000;
  s.until = time + 3000;
  s.clip = 'stretch';
  s.reaction = 'Потянушки';
  s.reactionUntil = time + 2200;
  s.activity = 'Разминает лапки и осматривает уголок';
  return true;
}

export function triggerSpiderActivity(s, pet, time) {
  const speciesId = speciesById(pet?.species).id;
  const kind = speciesId === 'jumper' ? 'dance' : speciesId === 'funnel' ? 'dig' : 'stretch';
  return triggerSpiderAction(s, pet, kind, time);
}

function repositionFirefly(mg, random = Math.random) {
  mg.targetX = (random() - 0.5) * 6.4;
  mg.targetY = 1.1 + random() * 1.45;
  mg.targetZ = -0.7 + random() * 2.1;
}

export function startFireflyGame(s, time, durationMs = 20000, random = Math.random) {
  if (!s) return false;
  s.mode = 'awake';
  s.hiding = false;
  s.coaxUntil = time + durationMs + 3000;
  s.minigame = {
    active: true,
    endsAt: time + durationMs,
    score: 0,
    targetX: 0,
    targetY: 1.6,
    targetZ: 0.2,
    spawnedAt: time,
    combo: 0
  };
  repositionFirefly(s.minigame, random);
  s.reaction = 'Ловим огоньки!';
  s.reactionUntil = time + 2000;
  s.activity = 'Азартно следит за светящимся огоньком!';
  return true;
}

export function catchFireflyTarget(s, time, random = Math.random) {
  if (!s?.minigame?.active) return 0;
  s.minigame.score += 1;
  s.minigame.combo += 1;
  s.minigame.spawnedAt = time;
  repositionFirefly(s.minigame, random);
  // Spider celebrates & hops toward the caught firefly!
  s.clip = 'spin_happy';
  s.activityKind = 'spin_happy';
  s.started = time;
  s.until = time + 720;
  s.reaction = `+1 (${s.minigame.score})`;
  s.reactionUntil = time + 950;
  s.activity = `Пойман огонёк! Счёт: ${s.minigame.score}`;
  return s.minigame.score;
}

export function stopFireflyGame(s) {
  if (!s?.minigame) return 0;
  const finalScore = s.minigame.score || 0;
  s.minigame.active = false;
  return finalScore;
}

export function stepScene(s,pet,dt,time,random=Math.random) {
  const events=[];if(!pet)return events;
  dt=clamp(dt,0,80);
  const kind=speciesById(pet.species);
  const decor=pet.decor;
  if(s.species!==kind.id){
    s.species=kind.id;s.web=0;s.mode=pet.sleeping||pet.sleepStarted?'going-home':'awake';s.clip='idle';s.until=0;s.jump=0;s.hiding=false;
    s.digging=false;s.activityKind='';s.activityUntil=0;
    s.x=kind.id==='weaver'?WEB.x:kind.id==='funnel'?FUNNEL.x:540;
    s.y=kind.id==='weaver'?WEB.y:552;s.target=s.x;s.targetY=s.y;s.nextMove=time+3600;s.nextNap=time+150000;
  }
  s.web=kind.id==='jumper'?0:Math.min(1,s.web+dt/(kind.id==='weaver'?3200:2200));
  s.jump=0;
  s.digging=false;

  if(s.mode==='going-home'){
    s.hiding=false;
    s.activity='Уходит отдыхать в пещерку';
    if(move(s,210,548,170,dt)){s.mode='sleeping';s.clip='sleep';s.started=time;s.sleepUntil=time+45000;}
    return events;
  }
  if(s.mode==='sleeping'){s.hiding=false;s.activity='Тихий час в пещерке';s.clip='sleep';if(time>s.sleepUntil){s.sleepUntil=time+60000;events.push('wake');}return events;}

  const f=s.food;
  if(f){
    s.hiding=false;
    s.activityKind='';
    s.activityUntil=0;
    f.elapsed+=dt;
    if(kind.id==='jumper'){
      if(f.phase==='roam'){
        wander(f,dt,time,random);s.activity='Выслеживает жучка';move(s,f.x-Math.sign(f.x-s.x||1)*65,f.y,185,dt);
        if(Math.hypot(f.x-s.x,f.y-s.y)<125){phase(f,'crouch');f.from={x:s.x,y:s.y};s.clip='attack';s.activity='Готовится к прыжку';}
      }else if(f.phase==='crouch'){
        s.clip='attack';s.activity='Готовится к прыжку';if(f.elapsed>450){phase(f,'pounce');f.to={x:f.x-25*s.facing,y:f.y};}
      }else if(f.phase==='pounce'){
        const t=clamp(f.elapsed/380,0,1);s.x=f.from.x+(f.to.x-f.from.x)*t;s.y=f.from.y+(f.to.y-f.from.y)*t;s.jump=Math.sin(t*Math.PI)*75;s.clip='jump';s.activity='Прыжок!';
        if(t===1){phase(f,'eat');s.started=time;}
      }
    }else if(kind.id==='weaver'){
      if(f.phase==='roam'){
        s.activity=s.web<1?'Заканчивает плести сеть':'Ждёт колебания паутины';
        // If weaver was exploring near the ground, climb back onto the orb web cleanly
        if(s.y>485){move(s,WEB.x,WEB.y,165,dt);}else{s.clip='idle';}
        if(!onWeb(f.x,f.y)){
          const dx=WEB.x-f.x,dy=WEB.y+WEB.ry*.7-f.y,d=Math.hypot(dx,dy);if(d>1){f.x+=dx/d*dt*.08;f.y+=dy/d*dt*.08;}
        }
        if(s.web>=1&&onWeb(f.x,f.y)){phase(f,'trapped');s.activity='Добыча запуталась в сети';}
      }else if(f.phase==='trapped'){
        s.activity='Чувствует дрожание нитей';s.clip='idle';if(f.elapsed>1050)phase(f,'approach');
      }else if(f.phase==='approach'){
        s.activity='Спускается к добыче';if(move(s,f.x-35,f.y+18,135,dt)){phase(f,'wrap');s.started=time;}
      }else if(f.phase==='wrap'){
        f.wrap=clamp(f.elapsed/2700,0,1);s.clip='attack';s.activity='Обматывает добычу шёлком';
        if(f.wrap===1)phase(f,'eat');
      }
    }else{
      if(f.phase==='roam'){
        s.activity=s.web<1?'Вгрызается в землю и роет норку':'Затаился у входа в норку';
        const atPit=move(s,FUNNEL.x,FUNNEL.y,155,dt);
        if(atPit&&s.web<1){s.clip='dig';s.digging=true;}
        const dx=510-f.x;f.direction=dx>=0?1:-1;f.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*.065);
        if(s.web>=1&&f.x<675){phase(f,'alert');s.activity='Сигнальная нить дрогнула';}
      }else if(f.phase==='alert'){
        s.activity='Сигнальная нить дрогнула';s.clip='attack';if(f.elapsed>650)phase(f,'dash');
      }else if(f.phase==='dash'){
        s.activity='Стремительный рывок из норки';if(move(s,f.x-20,f.y,kind.speed*1.5,dt)){phase(f,'drag');s.started=time;}
      }else if(f.phase==='drag'){
        s.activity='Утаскивает добычу в земляную норку';f.x=s.x+25;f.y=s.y;
        if(move(s,FUNNEL.x,FUNNEL.y,120,dt))phase(f,'eat');
      }
    }
    if(f.phase==='eat'){
      s.clip='attack';s.activity=kind.id==='weaver'?'Неспешно ест добычу в коконе':kind.id==='funnel'?'Обедает в норке':'Поймал и ест жучка';
      if(f.elapsed>(kind.id==='weaver'?2300:1400)){
        s.food=null;s.finishing=true;s.clip='joy';s.started=time;s.until=time+850;s.nextMove=time+4000;s.reaction='Вкусно!';s.reactionUntil=time+2000;s.activity='Сыт и доволен';events.push('caught');
      }
    }
    return events;
  }

  // Active Firefly Chase Mini-Game loop
  if (s.minigame?.active) {
    if (time >= s.minigame.endsAt) {
      s.minigame.active = false;
      events.push('minigame_end');
    } else {
      // Relocate firefly periodically if player misses it for 4.2s
      if (time - s.minigame.spawnedAt > 4200) {
        s.minigame.spawnedAt = time;
        s.minigame.combo = 0;
        repositionFirefly(s.minigame, random);
      }
      if (time < s.until && s.activityKind === 'spin_happy') {
        s.clip = 'spin_happy';
        s.jump = Math.max(0, Math.sin(((time - s.started) / 360) * Math.PI)) * 34;
      } else {
        const simF = worldToSim2D(s.minigame.targetX, 0.25, s.minigame.targetZ, kind.id);
        const safeF = clampSimPointSafe(simF.x, simF.y, kind.id, decor);
        move(s, safeF.x, safeF.y, 175, dt);
        s.activity = `Охотится за огоньками (счёт: ${s.minigame.score})`;
      }
      return events;
    }
  }

  // Active expressive animations (dance, burrowing dig, drink, bask, threat, spin_happy, stretch)
  if(time<s.until){
    if(s.activityKind==='dig'&&kind.id==='funnel'){
      const arrived=move(s,FUNNEL.x,FUNNEL.y,150,dt);
      if(arrived){
        s.clip='dig';
        s.digging=true;
        s.facing=1;
        s.activity='Вгрызается в землю и углубляет норку';
      }
    }else if(s.activityKind==='drink'){
      const arrived=move(s,s.target,s.targetY,140,dt);
      if(arrived){
        s.clip='drink';
        s.facing=1;
        s.activity='Пьёт прохладную воду из каменной поилки';
      }
    }else if(s.activityKind==='bask'){
      const arrived=move(s,s.target,s.targetY,130,dt);
      if(arrived){
        s.clip='bask';
        s.activity='Греется в тёплом свете лампы';
      }
    }else if(s.activityKind==='threat'){
      s.clip='threat';
      s.activity='Показывает игривую боевую стойку';
    }else if(s.activityKind==='spin_happy'){
      s.clip='spin_happy';
      s.jump=Math.max(0,Math.sin(((time-s.started)/480)*Math.PI))*28;
      s.activity='Радостно кружится и подпрыгивает';
    }else if(s.activityKind==='dance'){
      s.clip='dance';
      s.jump=Math.max(0,Math.sin((time-s.started)/200))*16;
      s.activity='Танцует паучий танец и быстро машет лапками';
    }else if(s.activityKind==='groom'){
      s.clip='groom';
      s.activity='Аккуратно чистит передние лапки педипальпами';
    }else if(s.activityKind==='stretch'){
      s.clip='stretch';
    }
    return events;
  }
  s.activityKind='';

  const moodState=pet.moodState||'calm';
  const shouldHide=!!(pet.shouldHide||moodState==='hiding')&&time>=(s.coaxUntil||0);
  if(shouldHide){
    const hideX=kind.id==='weaver'?WEB.x-135:218;
    const hideY=kind.id==='weaver'?WEB.y-88:550;
    const arrived=move(s,hideX,hideY,kind.id==='weaver'?85:105,dt);
    s.hiding=arrived;
    if(arrived){
      s.clip='hide';
      s.facing=1;
      s.activity=kind.id==='weaver'?'Спрятался на краю сети — давно не кормили':'Прячется в укрытии — давно не кормили';
    }else{
      s.activity='Отступает в укрытие — скучает без еды';
    }
    return events;
  }
  s.hiding=false;

  const isJoyful=moodState==='joyful';
  const isShy=moodState==='shy';
  const isWellFed=(pet.hunger??56)>30;

  if(kind.id==='weaver'){
    if(s.web<1){
      s.activity='Плетёт круговую сеть';
      s.clip='walk';
      s.x=WEB.x+Math.sin(s.web*Math.PI*6)*34;
      s.y=WEB.y+Math.cos(s.web*Math.PI*6)*26;
      s.target=WEB.x;
      s.targetY=WEB.y;
    }else if(Math.hypot(s.target-s.x,s.targetY-s.y)>6){
      const spd=isJoyful?118:90;
      move(s,s.target,s.targetY,spd,dt);
      s.activity=s.targetY>485?'Спустился осмотреть мох и декор':'Патрулирует нити круговой сети';
    }else{
      s.clip='idle';
      s.activity=s.y>485
        ?'Осматривает террариум у корней'
        :(isJoyful?'Бодро проверяет натяжение паутины':isShy?'Притих на паутине — ждёт внимания':'Отдыхает в центре паутины');
      if(time>s.nextMove){
        const pauseBase=isJoyful?2600:isWellFed?3800:6800;
        s.nextMove=time+pauseBase+random()*3200;
        const roll=random();
        if(isWellFed&&roll<0.24&&s.y<485){
          // Occasionally climb down to explore safe mossy terrain when well-fed!
          const safe=clampSimPointSafe(540+random()*300,520+random()*36,'weaver',decor);
          s.target=safe.x;
          s.targetY=safe.y;
        }else if(isWellFed&&roll<0.42&&s.y<485){
          s.activityKind='stretch';
          s.until=time+2200;
          s.clip='stretch';
          s.activity='Разминает лапки на упругих нитях';
        }else{
          // Patrol spokes across the orb web
          const ang=random()*Math.PI*2;
          const rad=(0.25+random()*0.52);
          s.target=WEB.x+Math.cos(ang)*WEB.rx*rad;
          s.targetY=WEB.y+Math.sin(ang)*WEB.ry*rad;
        }
      }
    }
  }else if(kind.id==='funnel'){
    if(s.web<1){
      // Funnel spider physically burrows & digs its earthen pit on spawn!
      const atPit=move(s,FUNNEL.x,FUNNEL.y,150,dt);
      if(atPit){
        s.clip='dig';
        s.digging=true;
        s.facing=1;
        s.activity='Вгрызается в землю и роет норку';
      }else{
        s.activity='Выбирает место для земляной норки';
      }
    }else if(Math.hypot(s.target-s.x,s.targetY-s.y)>6){
      const spd=isJoyful?132:isShy?82:108;
      move(s,s.target,s.targetY,spd,dt);
      s.activity=Math.hypot(s.target-FUNNEL.x,s.targetY-FUNNEL.y)<26
        ?'Возвращается к своей земляной норке'
        :'Исследует террариум вокруг норки';
    }else{
      const nearPit=Math.hypot(s.x-FUNNEL.x,s.y-FUNNEL.y)<28;
      s.clip='idle';
      s.activity=nearPit
        ?(isJoyful?'Осматривает край земляной норки':isShy?'Осторожно выглядывает из норки':'Прислушивается к сигнальным нитям')
        :'Обходит мох и камни в террариуме';
      if(time>s.nextMove){
        const pauseBase=isJoyful?2400:isWellFed?3400:6500;
        s.nextMove=time+pauseBase+random()*3000;
        const roll=random();
        if(isWellFed&&roll<0.34){
          // Return to pit and actively dig/deepen the earthen burrow!
          s.target=FUNNEL.x;
          s.targetY=FUNNEL.y;
          s.activityKind='dig';
          s.started=time;
          s.until=time+3200;
          s.clip='dig';
          s.digging=true;
          s.activity='Вгрызается в землю и углубляет норку';
        }else if(isWellFed&&roll<0.74){
          // Roam around the terrarium floor cleanly avoiding boulders/cave/props
          const safe=clampSimPointSafe(345+random()*460,506+random()*52,'funnel',decor);
          s.target=safe.x;
          s.targetY=safe.y;
        }else{
          // Return to burrow mouth to stand guard
          s.target=FUNNEL.x;
          s.targetY=FUNNEL.y;
        }
      }
    }
  }else{
    // Jumping spider (Скакун): lively exploration, courtship spider dances, hops & grooming!
    if(Math.hypot(s.target-s.x,s.targetY-s.y)>5){
      const walkSpeed=isJoyful?152:isShy?82:116;
      move(s,s.target,s.targetY,walkSpeed,dt);
      s.activity=isJoyful?'Бодро исследует террариум':isShy?'Осторожно держится ближе к пещерке':'Гуляет по мху';
    }else{
      s.clip='idle';
      s.activity=isJoyful?'В отличном настроении — готов танцевать!':isShy?'Скучает у мха — ждёт внимания':'Осматривается и чистит лапки';
      if(time>s.nextMove){
        const pauseBase=isJoyful?2200:isShy?7500:4600;
        const pauseJitter=isJoyful?2000:isShy?4500:3600;
        s.nextMove=time+pauseBase+random()*pauseJitter;
        const roll=random();
        if(isWellFed&&!isShy&&roll<(isJoyful?0.34:0.22)){
          // Spontaneous jumping spider courtship/peacock dance!
          s.activityKind='dance';
          s.started=time;
          s.until=time+3400;
          s.clip='dance';
          s.activity='Танцует паучий танец и быстро машет лапками';
        }else if(isWellFed&&roll<0.42){
          // Spontaneous paw grooming session
          s.activityKind='groom';
          s.started=time;
          s.until=time+3200;
          s.clip='groom';
          s.activity='Аккуратно чистит передние лапки педипальпами';
        }else if(isWellFed&&roll<0.54){
          // Playful mini-stretch / curious pause
          s.activityKind='stretch';
          s.started=time;
          s.until=time+2000;
          s.clip='stretch';
          s.activity='Потягивается и разглядывает террариум';
        }else{
          const rawX=isShy?(305+random()*240):(315+random()*595);
          const rawY=506+random()*52;
          const safe=clampSimPointSafe(rawX,rawY,'jumper',decor);
          s.target=safe.x;
          s.targetY=safe.y;
        }
      }
    }
  }

  // Final anti-clipping guard on ground coordinates (never clips into boulders, cave walls, decor, or glass)
  if(!(kind.id==='weaver'&&s.y<485)&&!s.hiding){
    const safeNow=clampSimPointSafe(s.x,s.y,kind.id,decor,{allowShelterEntry:false});
    s.x=safeNow.x;
    s.y=safeNow.y;
  }

  if(time>s.nextNap&&pet.energy<30){s.nextNap=time+150000;events.push('sleep');}
  return events;
}

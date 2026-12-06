/** Navigation data only. Existing routes and game saves remain unchanged. */
import {computeOrbitalPosition} from './navigation.mjs';

export const ORBIT_TILT_DESKTOP = 24;
export const ORBIT_TILT_MOBILE = 56;
export const ORBIT_SHELLS_DESKTOP = [3.15, 4.65, 6.2];
export const ORBIT_SHELLS_MOBILE = [2.35, 3.65, 4.85];

const rawWorlds = [
  {id:'home',index:'00',name:'Ядро H3H',label:'H3H',kind:'star',tag:'НАЧАЛО ПУТЕШЕСТВИЯ',type:'Личная орбита',desc:'Игры, странные идеи и немного личного. Всё, что я создаю и люблю, — в одной маленькой вселенной.',href:'#introTitle',color:'#f4c68b',orbit:0,mobileOrbit:0,angle:0,mobileAngle:0,radius:1.08,seed:4},
  {id:'cosmic',index:'01',name:'Cosmic 3D',label:'COSMIC',kind:'ocean',tag:'ИССЛЕДУЙ БЕСКОНЕЧНОСТЬ',type:'Космическая игра',desc:'Стань маленькой планетой. Собирай свет, находи далёкие маяки и отправляйся в путешествие под музыку космоса.',href:'#cosmic',color:'#82bdf8',orbit:6.2,mobileOrbit:3.65,angle:160,mobileAngle:132,radius:1.18,seed:12},
  {id:'micro',index:'02',name:'МИКРО',label:'МИКРО',kind:'alien',tag:'БОЛЬШАЯ ЖИЗНЬ В МАЛОМ',type:'Эволюция клетки',desc:'Начни с одной клетки. Выживай, меняй свой организм и открой удивительный мир, который обычно остаётся незаметным.',href:'micro.html?from=site',color:'#c8adff',orbit:3.15,mobileOrbit:3.65,angle:28,mobileAngle:48,radius:.8,seed:28},
  {id:'spider',index:'03',name:'Паучий уголок',label:'ТЕРРАРИУМ',kind:'forest',tag:'ЗДЕСЬ ТЕБЯ ЖДУТ',type:'Живой террариум',desc:'Уютный мир среди мха и листьев. Покорми паучка, понаблюдай за его охотой и просто побудь рядом.',href:'spider/',color:'#8bd7b4',orbit:6.2,mobileOrbit:3.65,angle:340,mobileAngle:318,radius:1.0,seed:19},
  {id:'labs',index:'04',name:'H3H Labs',label:'H3H LABS',keywords:'камера вебкам webcam утилиты телефон H3H Cam',kind:'rock',tag:'А ЧТО, ЕСЛИ…',type:'Эксперименты и инструменты',desc:'Место, где идеи становятся инструментами. Русский Vivo Office Kit, Студия OriginOS и H3H Cam — загляни в мастерскую.',href:'#projects',external:false,color:'#e7a28b',orbit:3.15,mobileOrbit:2.35,angle:210,mobileAngle:218,radius:.76,seed:36},
  {id:'streams',index:'05',name:'Станция эфира',label:'STREAMS',kind:'gas',tag:'НА ОДНОЙ ВОЛНЕ',type:'Twitch · holy3holy',desc:'Игры, разговоры и моменты, которые лучше разделить. Заходи на канал — увидимся по ту сторону экрана.',href:'https://www.twitch.tv/holy3holy',external:true,color:'#cdb5f4',orbit:4.65,mobileOrbit:4.85,angle:294,mobileAngle:270,radius:.82,seed:7},
  {id:'nomera',index:'06',name:'Номера',label:'НОМЕРА',keywords:'nomera номера машины машинки авто автомобиль гараж гонки заезды трасса 2d 3d коллекция',kind:'circuit',tag:'СОБЕРИ ГАРАЖ. ВЫЙДИ НА СТАРТ.',type:'Машины · номера · гонки',desc:'Собирай автомобильные номера, пополняй гараж и выезжай на трассу. Заезды в 2D и 3D — ещё один мир H3H, в котором решает скорость.',href:'https://holy3holy-dev.github.io/nomera/',external:true,cta:'Играть в Номера',color:'#c9ed86',orbit:4.65,mobileOrbit:4.85,angle:114,mobileAngle:90,radius:.78,seed:47},
];

export const worlds = rawWorlds.map(w => ({
  ...w,
  pos: computeOrbitalPosition(w.orbit, w.angle, ORBIT_TILT_DESKTOP),
  mobile: computeOrbitalPosition(w.mobileOrbit, w.mobileAngle, ORBIT_TILT_MOBILE),
}));

export const worldById = new Map(worlds.map(world => [world.id, world]));

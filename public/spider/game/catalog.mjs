import {normalizeMoltData} from './molt.mjs';
import {normalizeMoodData} from './mood.mjs';
import {normalizeSilkData} from './silk-web.mjs';
import {normalizePetDecor} from './terrarium-custom.mjs';
export const species = [
  {id:'jumper',name:'Скакун',title:'Маленький охотник',badge:'Прыжок и захват',color:'#dea77d',description:'Выслеживает жучка, подкрадывается, танцует и прыгает. Паутину не плетёт.',hint:'Выпусти жучка на мох и наблюдай за охотой.',speed:230},
  {id:'weaver',name:'Кругопряд',title:'Мастер тонких нитей',badge:'Сеть и кокон',color:'#dec779',description:'Плетёт круговую сеть, чувствует колебания нитей и обматывает пойманную добычу.',hint:'Помести жучка прямо на светящуюся сеть. На земле он сначала доберётся до её края.',speed:135},
  {id:'funnel',name:'Воронковый паук',title:'Терпеливый засадник',badge:'Нора и рывок',color:'#bbaa8d',description:'Роет глубокую норку в земле и ждёт в засаде. Добыча касается сигнальных нитей — и начинается рывок.',hint:'Выпусти жучка рядом с земляной норкой справа от пещерки.',speed:340},
];
export const biomes = [
  {id:'forest',name:'Мшистый лес',detail:'Папоротники · светлячки',color:'#99bca0',filter:'none'},
  {id:'amber',name:'Янтарная роща',detail:'Тёплый свет · сухие листья',color:'#d9b072',filter:'sepia(.65) saturate(1.25) hue-rotate(344deg)'},
  {id:'moon',name:'Лунный сад',detail:'Синие тени · светящиеся грибы',color:'#a9b5dc',filter:'hue-rotate(55deg) saturate(.6) brightness(.7)'},
];
export const speciesById = id => species.find(item=>item.id===id)||species[0];
export const biomeById = id => biomes.find(item=>item.id===id)||biomes[0];
export const WEB = {x:760,y:338,rx:218,ry:196};
export const FUNNEL = {x:355,y:550};
export const clamp = (n,min,max)=>Math.max(min,Math.min(max,n));
export function extendPet(pet) {
  pet.species=speciesById(pet.species).id;
  pet.biome=biomeById(pet.biome).id;
  pet.lighting=pet.lighting==='night'?'night':'day';
  pet.observations=Object.fromEntries(species.map(s=>[s.id,Number.isSafeInteger(pet.observations?.[s.id])&&pet.observations[s.id]>=0?pet.observations[s.id]:0]));
  normalizeMoltData(pet);
  normalizeMoodData(pet);
  normalizeSilkData(pet);
  normalizePetDecor(pet);
  pet.schemaVersion=2;
  return pet;
}
export function preyPosition(kind,x,y) {
  return {x:clamp(Number.isFinite(x)?x:750,155,1000),y:clamp(Number.isFinite(y)?y:(kind==='weaver'?350:540),kind==='weaver'?155:480,572)};
}
export const onWeb = (x,y)=>((x-WEB.x)/WEB.rx)**2+((y-WEB.y)/WEB.ry)**2<1;

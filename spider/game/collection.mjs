import {Me,_e,ve} from './store.mjs';
import {spriteFrame,drawSprite} from './sprites.mjs';
import {C} from './runtime.mjs';
import {species,biomes,speciesById} from './catalog.mjs';
import {
  SHELTER_STYLES,
  SUBSTRATE_STYLES,
  SPIDER_MORPHS,
  FRAME_STYLES,
  DECOR_PROPS,
  normalizeDecor
} from './terrarium-custom.mjs';
import {
  BUG_SHOP_PRICES,
  DECOR_SHOP_COSTS,
  MORPH_SHOP_COSTS
} from './tamagotchi.mjs';
import {AMBIENCE_MODES} from './audio-ambience.mjs';
import {
  spiderT,
  spiderPetDisplayName,
  spiderSpecies,
  spiderBiome,
  spiderFood,
  spiderStageName,
  spiderMorph,
  spiderShelter,
  spiderSubstrate,
  spiderFrame,
  spiderDecor,
  spiderAmbience,
  spiderQuest,
  spiderAchievement,
  spiderMood,
  translateSpiderDynamicText
} from './i18n.mjs';

const h=C.createElement;
const FOOD_KEYS=Object.keys(_e);

export function SpiderIcon({kind,className}){
  const ref=C.useRef(null);
  C.useEffect(()=>{
    let stopped=false;
    const image=new Image();
    image.onload=()=>{
      if(stopped||!ref.current)return;
      const p=ref.current.getContext('2d');
      if(!p)return;
      p.clearRect(0,0,120,90);
      p.imageSmoothingEnabled=false;
      if(kind==='jumper')p.drawImage(image,0,0,128,128,0,-18,120,120);
      else drawSprite(p,image,kind,spriteFrame(kind,'idle',null,0),60,78,112);
    };
    image.src=Me('/h3h/assets/'+(kind==='jumper'?'spider-sheet.png':kind+'-v17.png'));
    return()=>{stopped=true;image.onload=null;};
  },[kind]);
  return h('canvas',{ref,width:120,height:90,'aria-hidden':true,className:className||'species-art'});
}

/* ── TAB 1: ПИТОМЕЦ / PET (6 vitals + growth/molt + animation trigger studio) ── */
export function PetTab({pet,lang='ru',busy,hunting,onRename,onTriggerAnim}){
  const stage=pet?ve[pet.stage]:ve[0];
  const sp=spiderSpecies(speciesById(pet?.species),lang);
  const stageName=spiderStageName(pet?.stage||0,stage,lang);
  const moodLoc=spiderMood(pet,lang);
  const vitals=[
    {id:'hunger',label:spiderT(lang,'vitalHunger'),value:pet?.hunger??56,tone:(pet?.hunger??56)<=25?'critical':'amber',warn:(pet?.hunger??56)<=25?spiderT(lang,'warnHungry'):''},
    {id:'hydration',label:spiderT(lang,'vitalHydration'),value:pet?.hydration??78,tone:(pet?.hydration??78)<45?'critical':'aqua',warn:(pet?.hydration??78)<45?spiderT(lang,'warnDry'):''},
    {id:'cleanliness',label:spiderT(lang,'vitalCleanliness'),value:pet?.cleanliness??88,tone:(pet?.cleanliness??88)<55?'critical':'sage',warn:(pet?.cleanliness??88)<55?spiderT(lang,'warnDirty'):''},
    {id:'energy',label:spiderT(lang,'vitalEnergy'),value:pet?.energy??82,tone:'mint',warn:''},
    {id:'mood',label:spiderT(lang,'vitalMood'),value:pet?.moodScore??60,tone:'mood-'+(pet?.moodState||'calm'),warn:moodLoc.short},
    {id:'trust',label:spiderT(lang,'vitalTrust'),value:pet?.trust??25,tone:'rose',warn:''}
  ];

  const animButtons=[
    {id:'dance',label:sp.id==='jumper'?spiderT(lang,'animDanceJumper'):spiderT(lang,'animDance')},
    {id:'groom',label:spiderT(lang,'animGroom')},
    {id:'drink',label:spiderT(lang,'animDrink')},
    {id:'bask',label:spiderT(lang,'animBask')},
    {id:'stretch',label:spiderT(lang,'animStretch')},
    {id:'threat',label:spiderT(lang,'animThreat')},
    {id:'spin_happy',label:spiderT(lang,'animSpin')}
  ];
  if(sp.id==='funnel')animButtons.unshift({id:'dig',label:spiderT(lang,'animDig')});

  return h('div',{className:'console-pane','data-pane':'pet'},
    h('div',{className:'console-section pet-overview'},
      h('div',{className:'pet-head-row'},
        h('div',{className:'pet-avatar','aria-hidden':'true'},
          h(SpiderIcon,{kind:sp.id,className:'species-art'})
        ),
        h('div',{className:'pet-meta'},
          h('div',{className:'pet-name-row'},
            h('h2',{className:'pet-name'},spiderPetDisplayName(pet,lang)),
            h('button',{type:'button',className:'inline-link-btn','aria-label':spiderT(lang,'renameBtnAria'),disabled:!pet,onClick:onRename},spiderT(lang,'renameBtn'))
          ),
          h('div',{className:'pet-subline'},
            h('span',null,sp.name),
            h('span',{className:'sep','aria-hidden':'true'},'·'),
            h('span',null,stageName)
          ),
          h('div',{className:'pet-health-row'},
            h('span',{className:'health-label'},spiderT(lang,'healthLabel')),
            h('strong',{className:'health-num'},(pet?.health??80)+'%')
          )
        )
      ),
      h('p',{className:'pet-thought-line'},
        pet
          ?(moodLoc.thought+(pet.huntStreak>=2?spiderT(lang,'huntStreakSuffix',{n:pet.huntStreak}):''))
          :spiderT(lang,'thoughtLoading')
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerVitals')),
        h('span',{className:'kicker-meta'},translateSpiderDynamicText(pet?.microclimate?.comfort||'Идеальный климат',lang))
      ),
      h('div',{className:'vitals-list'},
        ...vitals.map(v=>h('div',{key:v.id,className:'vital-row'+(v.tone==='critical'?' is-critical':'')},
          h('div',{className:'vital-head'},
            h('span',{className:'vital-name'},v.label,v.warn&&h('em',{className:'vital-note'},v.warn)),
            h('span',{className:'vital-val'},v.value)
          ),
          h('div',{className:'meter '+v.tone,role:'progressbar','aria-label':v.label,'aria-valuenow':v.value,'aria-valuemin':0,'aria-valuemax':100},
            h('i',{style:{width:Math.max(0,Math.min(100,v.value))+'%'}})
          )
        ))
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerGrowth')),
        h('span',{className:'kicker-meta tabular'},spiderT(lang,'moltsSummary',{done:pet?.molts||0,max:pet?.maxMolts||8,size:pet?.sizePercent||100}))
      ),
      h('div',{className:'growth-compact'},
        h('div',{className:'growth-row'},
          h('span',null,spiderT(lang,'growthStageLabel')),
          h('span',{className:'tabular'},(pet?.growthPercent||0)+'%')
        ),
        h('div',{className:'meter mint'},h('i',{style:{width:(pet?.growthPercent||0)+'%'}})),
        h('div',{className:'growth-row molt-row'},
          h('span',null,spiderT(lang,'nextMoltLabel')),
          h('span',{className:'tabular'},(pet?.moltProgress||0)+'%')
        ),
        h('div',{className:'meter amber',role:'progressbar','aria-label':spiderT(lang,'nextMoltAria'),'aria-valuenow':pet?.moltProgress||0,'aria-valuemin':0,'aria-valuemax':100},
          h('i',{style:{width:(pet?.moltProgress||0)+'%'}})
        ),
        h('p',{className:'compact-note'},
          pet?.nextMoltThreshold==null
            ?spiderT(lang,'moltDoneNote')
            :pet?.moltRemaining<=4
              ?spiderT(lang,'moltSoonNote')
              :spiderT(lang,'moltRemainingNote',{n:pet?.moltRemaining??10})
        )
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerAnims')),
        h('span',{className:'kicker-meta'},hunting?spiderT(lang,'animsHunting'):spiderT(lang,'animsReady'))
      ),
      h('div',{className:'anim-grid'},
        ...animButtons.map(btn=>h('button',{
          key:btn.id,
          type:'button',
          className:'anim-btn',
          disabled:!pet||busy||hunting,
          onClick:()=>onTriggerAnim(btn.id)
        },btn.label))
      )
    )
  );
}

/* ── TAB 2: КОРМ / FOOD (Bug Pantry + Dewdrop Shop + Daily Gift) ── */
export function PantryTab({pet,lang='ru',busy,hunting,placing,selectedFood,onSelectFood,onStartFeed,act}){
  const totalBugs=pet?Object.values(pet.inventory).reduce((a,b)=>a+b,0):0;
  const dewdrops=pet?.dewdrops??0;
  const selFood=spiderFood(selectedFood,_e[selectedFood],lang);

  return h('div',{className:'console-pane','data-pane':'pantry'},
    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerJar')),
        h('span',{className:'kicker-meta tabular'},spiderT(lang,'inStockMeta',{n:totalBugs}))
      ),
      h('div',{className:'food-list'},
        ...FOOD_KEYS.map(key=>{
          const item=spiderFood(key,_e[key],lang);
          const qty=pet?.inventory?.[key]||0;
          const isSelected=selectedFood===key;
          return h('button',{
            key,
            type:'button',
            className:'food-item'+(isSelected?' selected':''),
            'aria-pressed':isSelected,
            'aria-label':spiderT(lang,'foodItemAria',{name:item.name,qty}),
            onClick:()=>onSelectFood(key)
          },
            h('img',{src:Me(item.image),alt:'',className:'food-thumb'}),
            h('div',{className:'food-info'},
              h('strong',null,item.short),
              h('span',null,spiderT(lang,'foodStats',{hunger:item.hunger,growth:item.growth}))
            ),
            h('span',{className:'food-qty tabular'},qty)
          );
        })
      ),
      h('button',{
        type:'button',
        className:'primary-cta full-width',
        disabled:!pet||busy||hunting||!(pet?.inventory?.[selectedFood]),
        onClick:onStartFeed
      },hunting?spiderT(lang,'ctaHunting'):placing?spiderT(lang,'ctaChooseSpot'):spiderT(lang,'ctaRelease',{food:selFood?.short||(lang==='en'?'Fly':'Мушка')}))
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerShop')),
        h('span',{className:'kicker-meta tabular'},spiderT(lang,'dewPlural',{n:dewdrops}))
      ),
      h('div',{className:'shop-list'},
        ...FOOD_KEYS.map(key=>{
          const item=spiderFood(key,_e[key],lang);
          const offer=BUG_SHOP_PRICES[key];
          const canBuy=!!pet&&!busy&&dewdrops>=offer.cost;
          return h('div',{key,className:'shop-row'},
            h('div',{className:'shop-left'},
              h('img',{src:Me(item.image),alt:'',className:'shop-thumb'}),
              h('div',null,
                h('strong',null,item.short+' ×'+offer.qty),
                h('span',null,item.detail)
              )
            ),
            h('button',{
              type:'button',
              className:'shop-buy-btn',
              disabled:!canBuy,
              onClick:()=>act('buy_bug',{food:key})
            },offer.cost+' '+spiderT(lang,'dewUnit'))
          );
        })
      )
    ),

    h('div',{className:'console-section daily-box'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerDaily')),
        !!pet?.streak&&h('span',{className:'kicker-meta tabular'},spiderT(lang,'streakMeta',{n:pet.streak}))
      ),
      h('p',{className:'compact-note'},pet&&!pet.dailyAvailable?spiderT(lang,'dailyClaimedNote'):spiderT(lang,'dailyAvailableNote')),
      h('button',{
        type:'button',
        className:'secondary-cta full-width',
        disabled:!pet||busy||!pet.dailyAvailable,
        onClick:()=>act('daily')
      },pet&&!pet.dailyAvailable?spiderT(lang,'dailyClaimedBtn'):spiderT(lang,'dailyClaimBtn'))
    )
  );
}

/* ── TAB 3: ТЕРРАРИУМ / TERRARIUM (Species + Morphs + Biomes + Shelter + Substrate + Frame + 10 Decor Props) ── */
export function CustomizeTab({pet,lang='ru',busy,hunting,act,soundOn,ambienceMode,onSelectAmbience}){
  const current=speciesById(pet?.species);
  const decor=normalizeDecor(pet?.decor);
  const unlockedDecor=pet?.unlockedDecor||['mushrooms','driftwood','ferns','fireflies','waterdish'];
  const unlockedMorphs=pet?.unlockedMorphs||['classic'];
  const dewdrops=pet?.dewdrops??0;
  const disabled=!pet||busy;
  const dewShort=spiderT(lang,'dewShort');

  return h('div',{className:'console-pane','data-pane':'customize'},
    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerSpecies')),
        h('span',{className:'kicker-meta'},hunting?spiderT(lang,'speciesWaitHunt'):spiderT(lang,'speciesSharedProgress'))
      ),
      h('div',{className:'species-compact-list'},
        ...species.map(raw=>{
          const s=spiderSpecies(raw,lang);
          return h('button',{
            key:s.id,
            type:'button',
            className:'species-compact-btn'+(current.id===s.id?' selected':''),
            style:{'--species-color':s.color},
            disabled:disabled||hunting,
            'aria-pressed':current.id===s.id,
            onClick:()=>act('species',{value:s.id})
          },
            h(SpiderIcon,{kind:s.id,className:'species-mini-art'}),
            h('div',{className:'species-compact-copy'},
              h('strong',null,s.name),
              h('span',null,s.badge)
            ),
            h('span',{className:'species-check','aria-hidden':'true'},current.id===s.id?'✓':'')
          );
        })
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerMorph')),
        h('span',{className:'kicker-meta tabular'},dewdrops+' '+spiderT(lang,'dewUnit'))
      ),
      h('div',{className:'morph-grid'},
        ...SPIDER_MORPHS.map(raw=>{
          const m=spiderMorph(raw,lang);
          const owned=unlockedMorphs.includes(m.id);
          const cost=MORPH_SHOP_COSTS[m.id]||0;
          const active=decor.morph===m.id;
          return h('button',{
            key:m.id,
            type:'button',
            className:'choice-btn morph-btn'+(active?' selected':'')+(!owned?' locked':''),
            disabled:disabled||(!owned&&dewdrops<cost),
            'aria-pressed':active,
            title:m.detail,
            onClick:()=>owned?act('decor',{morph:m.id}):act('unlock_morph',{morph:m.id})
          },
            h('span',{className:'swatch-dot',style:{background:m.swatch}}),
            h('span',{className:'choice-name'},m.name),
            !owned&&h('span',{className:'choice-cost tabular'},cost+' '+dewShort)
          );
        })
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},h('span',null,spiderT(lang,'kickerBiome'))),
      h('div',{className:'choice-row-3'},
        ...biomes.map(raw=>{
          const b=spiderBiome(raw,lang);
          return h('button',{
            key:b.id,
            type:'button',
            className:'choice-btn'+(pet?.biome===b.id?' selected':''),
            disabled:disabled||hunting,
            'aria-pressed':pet?.biome===b.id,
            onClick:()=>act('biome',{value:b.id})
          },
            h('span',{className:'swatch-dot',style:{background:b.color}}),
            h('span',null,b.name)
          );
        })
      )
    ),

    onSelectAmbience&&h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerAmbience')),
        h('span',{className:'kicker-meta'},soundOn?spiderT(lang,'ambiencePlaying'):spiderT(lang,'ambienceTapHint'))
      ),
      h('div',{className:'choice-row-4',role:'group','aria-label':spiderT(lang,'ambienceGroupAria')},
        ...AMBIENCE_MODES.map(raw=>{
          const m=spiderAmbience(raw,lang);
          return h('button',{
            key:m.id,
            type:'button',
            className:'choice-btn'+(soundOn&&ambienceMode===m.id?' selected':''),
            'aria-pressed':soundOn&&ambienceMode===m.id,
            title:m.detail,
            onClick:()=>onSelectAmbience(m.id)
          },m.name);
        })
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},h('span',null,spiderT(lang,'kickerShelterSub'))),
      h('div',{className:'choice-sublabel'},spiderT(lang,'labelShelter')),
      h('div',{className:'choice-row-3'},
        ...SHELTER_STYLES.map(raw=>{
          const st=spiderShelter(raw,lang);
          return h('button',{
            key:st.id,
            type:'button',
            className:'choice-btn'+(decor.shelter===st.id?' selected':''),
            disabled,
            'aria-pressed':decor.shelter===st.id,
            title:st.detail,
            onClick:()=>act('decor',{shelter:st.id})
          },st.name);
        })
      ),
      h('div',{className:'choice-sublabel'},spiderT(lang,'labelSubstrate')),
      h('div',{className:'choice-row-3'},
        ...SUBSTRATE_STYLES.map(raw=>{
          const sub=spiderSubstrate(raw,lang);
          return h('button',{
            key:sub.id,
            type:'button',
            className:'choice-btn'+(decor.substrate===sub.id?' selected':''),
            disabled,
            'aria-pressed':decor.substrate===sub.id,
            title:sub.detail,
            onClick:()=>act('decor',{substrate:sub.id})
          },sub.name);
        })
      ),
      h('div',{className:'choice-sublabel'},spiderT(lang,'labelFrame')),
      h('div',{className:'choice-row-4'},
        ...FRAME_STYLES.map(raw=>{
          const fr=spiderFrame(raw,lang);
          return h('button',{
            key:fr.id,
            type:'button',
            className:'choice-btn'+(decor.frame===fr.id?' selected':''),
            disabled,
            'aria-pressed':decor.frame===fr.id,
            title:fr.detail,
            onClick:()=>act('decor',{frame:fr.id})
          },fr.name);
        })
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerDecor')),
        h('span',{className:'kicker-meta tabular'},Object.values(decor.props).filter(Boolean).length+'/'+DECOR_PROPS.length)
      ),
      h('div',{className:'decor-grid'},
        ...DECOR_PROPS.map(raw=>{
          const pr=spiderDecor(raw,lang);
          const cost=DECOR_SHOP_COSTS[pr.id]||0;
          const owned=cost===0||unlockedDecor.includes(pr.id);
          const on=!!decor.props[pr.id];
          return h('button',{
            key:pr.id,
            type:'button',
            className:'choice-btn decor-item'+(owned&&on?' selected':'')+(!owned?' locked':''),
            disabled:disabled||(!owned&&dewdrops<cost),
            'aria-pressed':owned&&on,
            title:pr.detail,
            onClick:()=>owned?act('decor',{prop:pr.id,enabled:!on}):act('unlock_decor',{prop:pr.id})
          },
            h('span',{className:'choice-name'},(owned&&on?'✓ ':'')+pr.name),
            !owned&&h('span',{className:'choice-cost tabular'},cost+' '+dewShort)
          );
        })
      )
    )
  );
}

/* ── TAB 4: ЗАДАНИЯ / QUESTS (3 Daily Quests + 10 Achievements) ── */
export function QuestsTab({pet,lang='ru',busy,act}){
  const quests=pet?.dailyQuests||[];
  const achievements=pet?.achievementList||[];
  const unlockedCount=achievements.filter(a=>a.unlocked).length;
  const dewShort=spiderT(lang,'dewShort');

  return h('div',{className:'console-pane','data-pane':'quests'},
    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerQuests')),
        h('span',{className:'kicker-meta'},spiderT(lang,'questsRewardMeta'))
      ),
      h('div',{className:'quest-list'},
        ...quests.map(raw=>{
          const q=spiderQuest(raw,lang);
          const done=q.progress>=q.target;
          const pct=Math.min(100,Math.round((q.progress/Math.max(1,q.target))*100));
          return h('div',{key:q.id,className:'quest-row'+(q.claimed?' is-claimed':done?' is-ready':'')},
            h('div',{className:'quest-top'},
              h('div',null,
                h('strong',null,q.title),
                h('p',null,q.detail)
              ),
              h('span',{className:'quest-reward tabular'},'+'+q.rewardDew+' '+dewShort)
            ),
            h('div',{className:'quest-foot'},
              h('div',{className:'meter '+(done?'mint':'amber')},h('i',{style:{width:pct+'%'}})),
              q.claimed
                ?h('span',{className:'quest-done-tag'},spiderT(lang,'questClaimed'))
                :done
                  ?h('button',{type:'button',className:'claim-btn',disabled:busy,onClick:()=>act('claim_quest',{questId:q.id})},spiderT(lang,'questClaimBtn'))
                  :h('span',{className:'quest-prog tabular'},q.progress+'/'+q.target)
            )
          );
        })
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerAchievements')),
        h('span',{className:'kicker-meta tabular'},unlockedCount+'/'+achievements.length)
      ),
      h('div',{className:'ach-list'},
        ...achievements.map(raw=>{
          const a=spiderAchievement(raw,lang);
          return h('div',{key:a.id,className:'ach-row'+(a.unlocked?' unlocked':'')},
            h('span',{className:'ach-mark','aria-hidden':'true'},a.unlocked?'★':'◇'),
            h('div',{className:'ach-copy'},
              h('strong',null,a.title),
              h('span',null,a.detail)
            ),
            h('span',{className:'ach-dew tabular'},'+'+a.rewardDew)
          );
        })
      )
    )
  );
}

/* ── TAB 5: ДНЕВНИК / JOURNAL (Field Notes + Care Statistics) ── */
export function JournalTab({pet,lang='ru'}){
  const stats=pet?.stats||{};
  const totalHunts=(pet?.observations?.jumper||0)+(pet?.observations?.weaver||0)+(pet?.observations?.funnel||0);

  return h('div',{className:'console-pane','data-pane':'journal'},
    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},
        h('span',null,spiderT(lang,'kickerStats')),
        h('span',{className:'kicker-meta tabular'},spiderT(lang,'dayLabel',{n:pet?.ageDays||1}))
      ),
      h('div',{className:'stats-grid'},
        h('div',{className:'stat-box'},h('span',null,spiderT(lang,'statHunts')),h('strong',{className:'tabular'},totalHunts)),
        h('div',{className:'stat-box'},h('span',null,spiderT(lang,'statBestMini')),h('strong',{className:'tabular'},stats.bestMiniScore||0)),
        h('div',{className:'stat-box'},h('span',null,spiderT(lang,'statMists')),h('strong',{className:'tabular'},stats.mists||0)),
        h('div',{className:'stat-box'},h('span',null,spiderT(lang,'statCleans')),h('strong',{className:'tabular'},stats.cleans||0))
      )
    ),

    h('div',{className:'console-section'},
      h('div',{className:'section-kicker'},h('span',null,spiderT(lang,'kickerNotes'))),
      h('div',{className:'notes-list'},
        ...species.map(raw=>{
          const s=spiderSpecies(raw,lang);
          return h('div',{key:s.id,className:'note-item'},
            h('div',{className:'note-head'},
              h('span',{className:'swatch-dot',style:{background:s.color}}),
              h('strong',null,s.name),
              h('span',{className:'note-count tabular'},spiderT(lang,'obsCount',{n:pet?.observations?.[s.id]||0}))
            ),
            h('p',null,s.description),
            h('small',null,pet?.observations?.[s.id]?s.hint:spiderT(lang,'obsFallbackHint'))
          );
        })
      )
    )
  );
}

// Legacy exports kept for backwards compatibility with any external import
export function Collection(props){return h(CustomizeTab,props);}
export function Journal(props){return h(JournalTab,props);}

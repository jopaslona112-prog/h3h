import {ZONES} from './config.mjs';
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const clamp01 = (v, fallback) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
export const MUSIC_TRACKS = [
  {id:'dawn', name:'Первый свет', bpm:66, instrument:'sine', notes:[0,7,12,14,12,7,4,7,0,4,9,12,9,7,4,2], chords:[0,5,9,7], drums:false},
  {id:'amber', name:'Тёплая орбита', bpm:78, instrument:'triangle', notes:[0,4,7,12,9,7,4,2,0,7,9,16,14,12,7,4], chords:[0,9,5,7], drums:true},
  {id:'nebula', name:'Внутри туманности', bpm:72, instrument:'sine', notes:[0,3,7,10,14,10,7,3,0,7,12,15,14,10,7,5], chords:[0,8,5,7], minor:true, drums:false},
  {id:'hush', name:'Розовый час', bpm:58, instrument:'sine', notes:[12,9,7,4,2,4,7,9,12,16,14,12,9,7,4,0], chords:[0,5,2,7], drums:false},
  {id:'night', name:'Ночной полёт', bpm:84, instrument:'triangle', notes:[0,7,10,12,15,12,10,7,3,7,10,14,12,10,7,3], chords:[0,5,8,7], minor:true, drums:true},
  {id:'pulse', name:'Пульс дальнего мира', bpm:96, instrument:'sine', notes:[0,12,7,14,3,15,10,17,0,12,5,17,7,19,10,14], chords:[0,8,5,7], minor:true, drums:true}
];
const PREFS = 'h3h.cosmic.audio.v1';
export class CosmicAudio {
  constructor() {
    this.ctx=null;this.enabled=true;this.active=false;this.zone=0;this.voices=[];this.lastNote=-99;this.sequence=0;
    this.volume=.65;this.musicVolume=.65;this.fxVolume=.7;this.preset='auto';this.lastFX={};this.step=0;this.nextBeat=0;
    try { const s=JSON.parse(localStorage.getItem(PREFS)||'{}');this.enabled=s.enabled!==false;this.musicVolume=clamp01(s.music,.65);this.fxVolume=clamp01(s.fx,.7);if(s.preset==='auto'||MUSIC_TRACKS.some(t=>t.id===s.preset))this.preset=s.preset; } catch {}
  }
  get track() { return this.preset==='auto' ? MUSIC_TRACKS[this.zone] : MUSIC_TRACKS.find(t=>t.id===this.preset)||MUSIC_TRACKS[0]; }
  persist() { try { localStorage.setItem(PREFS,JSON.stringify({enabled:this.enabled,music:this.musicVolume,fx:this.fxVolume,preset:this.preset})); } catch {} }
  applyLevels() {
    if(!this.ctx)return;const t=this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.enabled?this.volume:0,t,.08);
    this.music.gain.setTargetAtTime(this.active?this.musicVolume:0,t,.16);
    this.fx.gain.setTargetAtTime(this.fxVolume,t,.06);
  }
  async start() {
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext){this.enabled=false;return false;}
    try {
      if(!this.ctx){
        const c=this.ctx=new AudioContext();this.master=c.createGain();
        const limiter=c.createDynamicsCompressor();limiter.threshold.value=-20;limiter.ratio.value=6;
        this.master.connect(limiter);limiter.connect(c.destination);
        this.music=c.createGain();this.music.connect(this.master);this.fx=c.createGain();this.fx.connect(this.master);
        this.delay=c.createDelay(2);this.delay.delayTime.value=.375;
        const feedback=c.createGain(),wet=c.createGain();feedback.gain.value=.18;wet.gain.value=.14;
        this.delay.connect(feedback);feedback.connect(this.delay);this.delay.connect(wet);wet.connect(this.music);
        this.droneGain=c.createGain();this.droneGain.gain.value=0;
        const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=640;this.droneGain.connect(filter);filter.connect(this.music);
        this.drones=[0,7,12,16].map((interval,i)=>{const o=c.createOscillator(),g=c.createGain();o.type=i%2?'triangle':'sine';o.frequency.value=hz(ZONES[this.zone].note-12+interval);g.gain.value=[1,.3,.15,.08][i];o.connect(g);g.connect(this.droneGain);o.start();return o;});
      }
      await this.ctx.resume();this.active=true;this.nextBeat=this.ctx.currentTime+.08;this.applyLevels();this.retune();return true;
    } catch(error){console.warn('Cosmic audio unavailable',error.name);this.enabled=false;return false;}
  }
  toggle(){this.enabled=!this.enabled;this.applyLevels();this.persist();}
  setVolume(channel,value){if(channel==='music')this.musicVolume=clamp01(value,this.musicVolume);else if(channel==='fx')this.fxVolume=clamp01(value,this.fxVolume);this.applyLevels();this.persist();}
  setPreset(id){if(id!=='auto'&&!MUSIC_TRACKS.some(t=>t.id===id))return;this.preset=id;this.step=0;this.nextBeat=(this.ctx?.currentTime||0)+.12;this.retune();this.persist();}
  pause(){this.active=false;if(this.ctx){this.droneGain.gain.setTargetAtTime(0,this.ctx.currentTime,.15);this.applyLevels();}this.nextBeat=0;}
  retune(){if(!this.ctx)return;[0,7,12,this.track.minor?15:16].forEach((n,i)=>this.drones[i].frequency.setTargetAtTime(hz(ZONES[this.zone].note-12+n),this.ctx.currentTime,.8));this.delay.delayTime.setTargetAtTime(60/this.track.bpm*.75,this.ctx.currentTime,.4);}
  setZone(zone){if(!ZONES[zone])return;this.zone=zone;this.retune();}
  tone(frequency,duration,volume=.06,type='sine',channel='music',glide=null,at=null){
    if(!this.ctx||!this.enabled||this.ctx.state!=='running')return;
    const c=this.ctx,now=c.currentTime,t=Math.max(now,at??now);
    this.voices=this.voices.filter(v=>v.end>now);
    if(this.voices.length>=24||this.voices.filter(v=>v.channel===channel).length>=(channel==='music'?16:8))return;
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(frequency,t);
    if(glide>0)o.frequency.exponentialRampToValueAtTime(glide,t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+Math.min(.025,duration/3));g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(channel==='music'?this.music:this.fx);if(channel==='music')g.connect(this.delay);
    o.start(t);o.stop(t+duration+.03);this.voices.push({end:t+duration,oscillator:o,channel});o.onended=()=>{o.disconnect();g.disconnect();};
  }
  collect(flow,event){
    if(!this.ctx||!this.active||this.ctx.currentTime-this.lastNote<.105)return;
    this.lastNote=this.ctx.currentTime;const scale=this.track.minor?[0,3,5,7,10,12,10,7]:[0,2,4,7,9,12,9,7];
    this.tone(hz(ZONES[this.zone].note+12+scale[this.sequence++%scale.length]+(event?12:0)),.65,.023+flow*.013,'sine','fx');
  }
  update(flow){
    if(!this.ctx||!this.active||!this.enabled)return;
    const now=this.ctx.currentTime,track=this.track,beat=60/track.bpm,root=ZONES[this.zone].note;
    this.droneGain.gain.setTargetAtTime(.014+flow*.008,now,.8);
    // A bounded look-ahead, reset after a suspended tab; no catch-up burst.
    if(this.nextBeat<now-.2)this.nextBeat=now+.04;
    let scheduled=0;
    while(this.nextBeat<now+.12&&scheduled++<3){
      const t=this.nextBeat,i=this.step%16,chord=track.chords[Math.floor(this.step/16)%4];
      if(i%2===0||flow>.45)this.tone(hz(root+12+track.notes[i]),beat*1.25,.018+flow*.008,track.instrument,'music',null,t);
      if(i%8===0){for(const n of [0,track.minor?3:4,7])this.tone(hz(root+chord+n),beat*3,.009,'sine','music',null,t);}
      if(i%4===0)this.tone(hz(root-12+chord),beat*1.7,.026,'sine','music',null,t);
      if(track.drums&&i%4===0)this.tone(95,.15,.023,'sine','music',42,t);
      if(track.drums&&flow>.3&&i%4===2)this.tone(1100,.055,.005,'triangle','music',500,t);
      this.step++;this.nextBeat+=beat/2;
    }
  }
  effect(kind){
    if(!this.ctx||!this.enabled)return;
    const now=this.ctx.currentTime,gap={impact:.09,destroy:.18,block:.2,warning:1.5,chain:1}[kind]??.04;
    if(now-(this.lastFX[kind]??-99)<gap)return;this.lastFX[kind]=now;
    const fx=(f,d,v=.035,type='sine',glide=null)=>this.tone(f,d,v,type,'fx',glide);
    const motifs={level:[0,4,7,12],reward:[7,12,16],discovery:[0,7,12,19],relic:[0,3,7,14],travel:[12,7,0,12],checkpoint:[0,7],chain:[0,4,7],cosmetic:[4,9,12],upgrade:[0,7,12],pulseCaught:[0,7,14],start:[0,7,12]};
    if(motifs[kind])motifs[kind].forEach((n,i)=>this.tone(hz(ZONES[this.zone].note+12+n),.55,.027,'sine','fx',null,now+i*.11));
    if(kind==='laser')fx(520,.17,.038,'triangle',110);
    if(kind==='dash'){fx(90,.42,.04,'sine',250);fx(45,.3,.014,'triangle',110);}
    if(kind==='shield')fx(240,.5,.038,'sine',500);
    if(kind==='wave')fx(420,.72,.042,'sine',85);
    if(kind==='block')fx(880,.3,.026,'sine',380);
    if(kind==='impact')fx(220,.1,.023,'triangle',80);
    if(kind==='destroy')fx(105,.42,.04,'sine',42);
    if(kind==='warning')fx(280,.22,.017,'sine',350);
    if(kind==='hit')fx(80,.3,.03,'sine',55);
    if(kind==='phenomenon'){fx(hz(ZONES[this.zone].note+24),1.4,.025);fx(hz(ZONES[this.zone].note+31),1.6,.017);}
    if(kind==='pulse')fx(160,.75,.03,'sine',70);
  }
  play(frequency,duration,volume){this.tone(frequency,duration,volume);}
}

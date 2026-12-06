import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AMBIENCE_MODES,
  computeAmbienceProfile,
  createAmbienceAudioEngine
} from '../public/spider/game/audio-ambience.mjs';

function createMockAudioContext() {
  const nodes = {sources: [], oscillators: [], gains: [], filters: [], panners: [], buffers: []};
  const makeParam = (initial = 0) => ({
    value: initial,
    targets: [],
    setValueAtTime(v) { this.value = v; },
    setTargetAtTime(v) { this.value = v; this.targets.push(v); },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; }
  });
  return {
    state: 'running',
    sampleRate: 44100,
    currentTime: 1.0,
    destination: {},
    nodes,
    resume() { this.state = 'running'; return Promise.resolve(); },
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      const buf = {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData() { return data; }
      };
      nodes.buffers.push(buf);
      return buf;
    },
    createBufferSource() {
      const s = {
        buffer: null,
        loop: false,
        started: false,
        stopped: false,
        connect() {},
        disconnect() {},
        start() { this.started = true; },
        stop() { this.stopped = true; }
      };
      nodes.sources.push(s);
      return s;
    },
    createOscillator() {
      const o = {
        type: 'sine',
        frequency: makeParam(440),
        started: false,
        stopped: false,
        connect() {},
        disconnect() {},
        start() { this.started = true; },
        stop() { this.stopped = true; }
      };
      nodes.oscillators.push(o);
      return o;
    },
    createGain() {
      const g = {gain: makeParam(1), connect() {}, disconnect() {}};
      nodes.gains.push(g);
      return g;
    },
    createBiquadFilter() {
      const f = {type: 'bandpass', frequency: makeParam(1000), Q: makeParam(1), connect() {}, disconnect() {}};
      nodes.filters.push(f);
      return f;
    },
    createStereoPanner() {
      const p = {pan: makeParam(0), connect() {}, disconnect() {}};
      nodes.panners.push(p);
      return p;
    }
  };
}

test('computeAmbienceProfile differentiates foliage, rain, paw taps, biomes, day/night, and substrates', () => {
  assert.equal(AMBIENCE_MODES.length, 4);

  const auto = computeAmbienceProfile({mode: 'auto', biome: 'forest', lighting: 'day', hydration: 82, substrate: 'moss'});
  const foliage = computeAmbienceProfile({mode: 'foliage', biome: 'forest', lighting: 'day'});
  const rain = computeAmbienceProfile({mode: 'rain', biome: 'forest', lighting: 'day'});
  const taps = computeAmbienceProfile({mode: 'taps', biome: 'forest', lighting: 'day', substrate: 'pebble'});
  const nightAuto = computeAmbienceProfile({mode: 'auto', biome: 'forest', lighting: 'night', hydration: 82});

  assert.ok(auto.foliageGain > 0 && auto.rainGain > 0 && auto.tapGain > 0);
  assert.ok(foliage.foliageGain > auto.foliageGain, 'foliage mode emphasizes leaf rustling');
  assert.ok(rain.rainGain > auto.rainGain && rain.dropRateHz > auto.dropRateHz, 'rain mode emphasizes rain & drops');
  assert.ok(taps.tapGain > auto.tapGain && taps.idleTapRateHz > auto.idleTapRateHz, 'taps mode highlights paw taps');
  assert.ok(nightAuto.foliageGain < auto.foliageGain, 'nighttime ambience softens gently');

  // Substrate acoustic coloration: moss < bark < pebble pitch
  const mossTap = computeAmbienceProfile({mode: 'auto', substrate: 'moss'});
  const barkTap = computeAmbienceProfile({mode: 'auto', substrate: 'bark'});
  const pebbleTap = computeAmbienceProfile({mode: 'auto', substrate: 'pebble'});
  assert.ok(mossTap.tapFreqHz < barkTap.tapFreqHz && barkTap.tapFreqHz < pebbleTap.tapFreqHz);

  // Mist boost temporarily enhances rain/droplet presence
  const withMist = computeAmbienceProfile({mode: 'auto', mistBoost: 1});
  assert.ok(withMist.rainGain > auto.rainGain && withMist.dropRateHz > auto.dropRateHz);
});

test('createAmbienceAudioEngine stays silent while muted, plays foliage/rain/paw taps when active, responds to mist, and disposes cleanly', () => {
  const mockCtx = createMockAudioContext();
  const engine = createAmbienceAudioEngine(() => mockCtx);

  // Muted by default: no Web Audio nodes allocated
  let st = engine.step(60, {speedPxPerSec: 120, mode: 'awake', clip: 'walk', x: 500});
  assert.equal(st.mode, 'off');
  assert.equal(st.active, false);
  assert.equal(mockCtx.nodes.sources.length, 0);

  // Enable ambience in rain mode
  st = engine.setConfig({enabled: true, hidden: false, mode: 'rain', biome: 'forest', substrate: 'pebble'});
  assert.equal(st.active, true);
  assert.equal(st.mode, 'rain');
  assert.equal(mockCtx.nodes.buffers.length, 2, 'foliage and rain buffers allocated once');

  // Step while spider walks -> fires both raindrops and paw taps
  for (let i = 0; i < 20; i++) {
    st = engine.step(80, {speedPxPerSec: 110, mode: 'awake', clip: 'walk', x: 640});
  }
  assert.ok(st.dropCount >= 2, 'rain mode emits water droplet grains');
  assert.ok(st.tapCount >= 2, 'walking spider emits delicate paw taps');

  // Trigger mist drips boosts mistBoost and decays smoothly over time
  const dropsBefore = st.dropCount;
  engine.triggerMistDrips();
  st = engine.getState();
  assert.equal(st.mistBoost, 1);
  assert.ok(st.dropCount > dropsBefore);
  for (let i = 0; i < 90; i++) engine.step(100, {speedPxPerSec: 0, mode: 'awake', clip: 'idle'});
  assert.equal(engine.getState().mistBoost, 0, 'mist boost decays smoothly back to 0');

  // Sleeping spider suppresses paw taps
  const tapsBeforeSleep = engine.getState().tapCount;
  for (let i = 0; i < 15; i++) engine.step(100, {speedPxPerSec: 0, mode: 'sleeping', clip: 'sleep'});
  assert.equal(engine.getState().tapCount, tapsBeforeSleep, 'sleeping spider makes no paw taps');

  // Muting silences all beds immediately
  st = engine.setConfig({enabled: false});
  assert.equal(st.active, false);
  assert.equal(st.foliageGain, 0);
  assert.equal(st.rainGain, 0);

  // Clean disposal stops looping beds and LFO
  engine.dispose();
  assert.equal(mockCtx.nodes.sources[0].stopped, true);
  assert.equal(mockCtx.nodes.sources[1].stopped, true);
  assert.equal(mockCtx.nodes.oscillators[0].stopped, true);
});

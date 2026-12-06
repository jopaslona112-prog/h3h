import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMossRustleProfile,
  createMossAudioEngine
} from '../public/spider/game/audio-moss.mjs';

function createMockAudioContext() {
  const nodes = {sources: [], gains: [], filters: [], panners: [], buffers: []};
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
    createGain() {
      const g = {
        gain: makeParam(1),
        connect() {},
        disconnect() {}
      };
      nodes.gains.push(g);
      return g;
    },
    createBiquadFilter() {
      const f = {
        type: 'bandpass',
        frequency: makeParam(2000),
        Q: makeParam(1),
        connect() {},
        disconnect() {}
      };
      nodes.filters.push(f);
      return f;
    },
    createStereoPanner() {
      const p = {
        pan: makeParam(0),
        connect() {},
        disconnect() {}
      };
      nodes.panners.push(p);
      return p;
    }
  };
}

test('computeMossRustleProfile is silent when resting/sleeping/hiding and intensifies monotonically with spider activity', () => {
  const idle = computeMossRustleProfile({speedPxPerSec: 0, clip: 'idle', mode: 'awake', species: 'jumper'});
  const sleeping = computeMossRustleProfile({speedPxPerSec: 120, clip: 'sleep', mode: 'sleeping', species: 'jumper'});
  const hidingStill = computeMossRustleProfile({speedPxPerSec: 2, hiding: true, clip: 'hide', species: 'jumper'});
  const midJump = computeMossRustleProfile({speedPxPerSec: 210, clip: 'jump', jump: 42, species: 'jumper'});

  assert.equal(idle.active, false);
  assert.equal(idle.tier, 'silent');
  assert.equal(idle.bedGain, 0);
  assert.equal(sleeping.active, false);
  assert.equal(hidingStill.active, false);
  assert.equal(midJump.active, false);
  assert.equal(midJump.surface, 'air');

  const gentleStroll = computeMossRustleProfile({
    speedPxPerSec: 55,
    species: 'jumper',
    biome: 'moss',
    moodState: 'shy',
    clip: 'walk'
  });
  const calmWalk = computeMossRustleProfile({
    speedPxPerSec: 110,
    species: 'jumper',
    biome: 'moss',
    moodState: 'calm',
    clip: 'walk'
  });
  const joyfulExplore = computeMossRustleProfile({
    speedPxPerSec: 150,
    species: 'jumper',
    biome: 'moss',
    moodState: 'joyful',
    clip: 'walk'
  });
  const huntingDash = computeMossRustleProfile({
    speedPxPerSec: 215,
    species: 'funnel',
    biome: 'moss',
    moodState: 'joyful',
    foodPhase: 'dash',
    clip: 'walk'
  });

  assert.equal(gentleStroll.active, true);
  assert.equal(gentleStroll.tier, 'whisper');
  assert.ok(gentleStroll.bedGain > 0 && gentleStroll.bedGain < 0.012, 'calm strolling on moss stays barely audible');

  // Monotonic intensification across activity levels
  assert.ok(gentleStroll.activityLevel < calmWalk.activityLevel);
  assert.ok(calmWalk.activityLevel < joyfulExplore.activityLevel);
  assert.ok(joyfulExplore.activityLevel < huntingDash.activityLevel);

  assert.ok(gentleStroll.bedGain < calmWalk.bedGain);
  assert.ok(calmWalk.bedGain < joyfulExplore.bedGain);
  assert.ok(joyfulExplore.bedGain < huntingDash.bedGain);

  assert.ok(gentleStroll.stepGain < calmWalk.stepGain);
  assert.ok(calmWalk.stepGain < joyfulExplore.stepGain);
  assert.ok(joyfulExplore.stepGain < huntingDash.stepGain);

  assert.ok(gentleStroll.stepRateHz < joyfulExplore.stepRateHz);
  assert.ok(joyfulExplore.stepRateHz < huntingDash.stepRateHz);
  assert.equal(huntingDash.tier, 'burst');
});

test('computeMossRustleProfile differentiates moss biomes, vertical silk web, and spider growth scale', () => {
  const mossForest = computeMossRustleProfile({speedPxPerSec: 115, biome: 'moss', species: 'jumper', scale: 0.7});
  const amberGrove = computeMossRustleProfile({speedPxPerSec: 115, biome: 'amber', species: 'jumper', scale: 0.7});
  const grownSpider = computeMossRustleProfile({speedPxPerSec: 115, biome: 'moss', species: 'jumper', scale: 1.25});
  const webWeaver = computeMossRustleProfile({speedPxPerSec: 115, biome: 'moss', species: 'weaver', y: 310});

  assert.ok(amberGrove.bandpassHz > mossForest.bandpassHz, 'dry amber leaves rustle brighter than damp moss');
  assert.ok(grownSpider.bandpassHz < mossForest.bandpassHz, 'larger molted spider has slightly deeper moss rustle');
  assert.ok(grownSpider.stepGain > mossForest.stepGain, 'larger spider produces slightly fuller footsteps');
  assert.equal(webWeaver.surface, 'silk');
  assert.ok(webWeaver.bandpassHz > amberGrove.bandpassHz, 'silk strand vibrations sit higher than moss');
  assert.ok(webWeaver.bedGain < mossForest.bedGain, 'silk web footsteps are even softer than moss');
});

test('createMossAudioEngine stays silent when muted, synthesizes moss rustle & footsteps when moving, intensifies on activity, and disposes cleanly', () => {
  const mockCtx = createMockAudioContext();
  const engine = createMossAudioEngine(() => mockCtx);

  // Muted by default -> creates no audio nodes
  let st = engine.step(50, {speedPxPerSec: 140, species: 'jumper', clip: 'walk'}, 1000);
  assert.equal(st.mode, 'off');
  assert.equal(st.active, false);
  assert.equal(mockCtx.nodes.sources.length, 0);

  // Enable sound -> calm moss walk initializes noise bed and emits micro-step grains
  engine.setConfig({enabled: true, hidden: false});
  for (let i = 0; i < 8; i++) {
    st = engine.step(60, {speedPxPerSec: 85, species: 'jumper', biome: 'moss', clip: 'walk', x: 420}, 1000 + i * 60);
  }
  assert.equal(st.active, true);
  assert.ok(st.mode === 'whisper' || st.mode === 'active');
  assert.equal(mockCtx.nodes.buffers.length, 1, 'organic moss noise buffer built once');
  assert.ok(st.stepCount >= 1, 'micro-step grains fire while moving across moss');
  const calmGain = st.stepGain;
  const calmSteps = st.stepCount;

  // High-activity hunting dash intensifies gain and fires footsteps faster
  for (let i = 0; i < 8; i++) {
    st = engine.step(60, {
      speedPxPerSec: 210,
      species: 'jumper',
      biome: 'moss',
      moodState: 'joyful',
      foodPhase: 'dash',
      clip: 'walk',
      x: 780
    }, 2000 + i * 60);
  }
  assert.equal(st.mode, 'burst');
  assert.ok(st.stepGain > calmGain, 'step gain intensifies with spider activity');
  assert.ok(st.stepCount > calmSteps + 2, 'more footsteps fire during rapid activity');

  // Landing from a pounce triggers an immediate moss scuff burst
  const beforeLand = st.stepCount;
  engine.step(40, {speedPxPerSec: 180, species: 'jumper', clip: 'jump', jump: 45}, 3000);
  st = engine.step(40, {speedPxPerSec: 10, species: 'jumper', clip: 'idle', jump: 0}, 3040);
  assert.ok(st.stepCount > beforeLand, 'landing on moss triggers tactile scuff grain');

  // Tab hidden or muted silences the moss bed immediately
  st = engine.setConfig({enabled: false});
  assert.equal(st.mode, 'off');
  assert.equal(st.active, false);
  assert.equal(st.bedGain, 0);

  // Clean disposal stops the continuous moss-bed source
  engine.dispose();
  assert.equal(mockCtx.nodes.sources[0].stopped, true);
});

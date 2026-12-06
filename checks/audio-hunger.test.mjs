import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WARNING_HUNGER_THRESHOLD,
  computeHungerAudioProfile,
  createHungerAudioEngine
} from '../public/spider/game/audio-hunger.mjs';

function createMockAudioContext() {
  const nodes = {oscillators: [], gains: [], filters: []};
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
    currentTime: 1.0,
    destination: {},
    nodes,
    resume() { this.state = 'running'; return Promise.resolve(); },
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
        type: 'lowpass',
        frequency: makeParam(200),
        Q: makeParam(1),
        connect() {},
        disconnect() {}
      };
      nodes.filters.push(f);
      return f;
    }
  };
}

test('computeHungerAudioProfile is silent when well-fed and intensifies monotonically at critical hunger', () => {
  const full = computeHungerAudioProfile(90);
  const calmEdge = computeHungerAudioProfile(WARNING_HUNGER_THRESHOLD);
  const warning = computeHungerAudioProfile(30);
  const criticalEdge = computeHungerAudioProfile(25);
  const severe = computeHungerAudioProfile(12);
  const extreme = computeHungerAudioProfile(3);

  assert.equal(full.active, false);
  assert.equal(full.mode, 'calm');
  assert.equal(full.alarmIntensity, 0);
  assert.equal(full.droneGain, 0);
  assert.equal(full.pingIntervalMs, 0);

  assert.equal(calmEdge.active, false);
  assert.equal(warning.active, true);
  assert.equal(warning.mode, 'warning');
  assert.equal(criticalEdge.isCritical, true);
  assert.equal(criticalEdge.mode, 'critical');

  // Monotonic intensification as hunger drops further into critical territory
  assert.ok(warning.alarmIntensity < criticalEdge.alarmIntensity);
  assert.ok(criticalEdge.alarmIntensity < severe.alarmIntensity);
  assert.ok(severe.alarmIntensity < extreme.alarmIntensity);

  assert.ok(warning.droneGain < severe.droneGain);
  assert.ok(severe.droneGain < extreme.droneGain);
  assert.ok(severe.droneFreqHz < warning.droneFreqHz, 'drone pitch deepens at critical hunger');
  assert.ok(severe.pingIntervalMs < warning.pingIntervalMs, 'subtle anxiety pings speed up at critical hunger');
  assert.ok(severe.lfoRateHz > warning.lfoRateHz, 'drone pulse speeds up at critical hunger');
});

test('computeHungerAudioProfile softens slightly when sleeping and clamps invalid values safely', () => {
  const awake = computeHungerAudioProfile(10, false);
  const asleep = computeHungerAudioProfile(10, true);
  assert.ok(asleep.droneGain < awake.droneGain);
  assert.ok(asleep.pingGain < awake.pingGain);

  const neg = computeHungerAudioProfile(-50);
  const over = computeHungerAudioProfile(250);
  const undef = computeHungerAudioProfile(undefined);
  assert.equal(neg.hunger, 0);
  assert.equal(neg.alarmIntensity, 1);
  assert.equal(over.hunger, 100);
  assert.equal(over.active, false);
  assert.equal(undef.hunger, 56);
  assert.equal(undef.active, false);
});

test('createHungerAudioEngine drives low-frequency drone on critical hunger and quiets on feed or mute', () => {
  const mockCtx = createMockAudioContext();
  const engine = createHungerAudioEngine(() => mockCtx);

  // Starts muted -> no oscillators created
  let st = engine.update({enabled: false, hunger: 12});
  assert.equal(st.mode, 'off');
  assert.equal(st.active, false);
  assert.equal(mockCtx.nodes.oscillators.length, 0);

  // Enable sound while critically hungry -> creates drone graph + triggers immediate subtle ping
  st = engine.update({enabled: true, hunger: 12});
  assert.equal(st.mode, 'critical');
  assert.equal(st.active, true);
  assert.ok(st.droneGain > 0.03);
  assert.ok(mockCtx.nodes.oscillators.length >= 3, 'drone oscillators + LFO + initial subtle ping');
  assert.equal(mockCtx.nodes.filters.length, 1);

  // Feeding raises hunger to 85 -> ramps drone silently to calm state
  st = engine.update({enabled: true, hunger: 85});
  assert.equal(st.mode, 'calm');
  assert.equal(st.active, false);
  assert.equal(st.droneGain, 0);

  // Relief tone & clean disposal do not throw
  engine.playReliefTone();
  engine.dispose();
  assert.equal(mockCtx.nodes.oscillators[0].stopped, true);
});

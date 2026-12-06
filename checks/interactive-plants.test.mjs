import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERACTIVE_PLANT_SPECS,
  getInteractivePlantSpec,
  createInteractivePlantsState,
  triggerPlantTouch,
  setPlantHover,
  stepInteractivePlants,
  getInteractivePlantsSummary
} from '../public/spider/game/interactive-plants.mjs';

test('interactive plant specs include folding mimosa, color-shifting bellflower, and hybrid chameleon oxalis', () => {
  assert.equal(INTERACTIVE_PLANT_SPECS.length, 4);
  const kinds = new Set(INTERACTIVE_PLANT_SPECS.map((p) => p.kind));
  assert.ok(kinds.has('mimosa'), 'must include folding mimosa plants');
  assert.ok(kinds.has('chroma'), 'must include color-shifting plants');
  assert.ok(kinds.has('hybrid'), 'must include hybrid fold+color plants');

  for (const spec of INTERACTIVE_PLANT_SPECS) {
    assert.ok(spec.palettes.length >= 2, `plant ${spec.id} should define multiple palettes`);
    assert.equal(getInteractivePlantSpec(spec.id), spec);
  }
});

test('clicking mimosa folds leaflets swiftly, holds shyly, then unfurls automatically and toggles on second tap', () => {
  const st = createInteractivePlantsState();
  const res = triggerPlantTouch(st, 'mimosa-left');
  assert.equal(res.plantId, 'mimosa-left');
  assert.equal(res.folded, true);
  assert.match(res.actionText, /свернула/i);

  // Rapid thigmonastic folding over ~0.45s
  for (let i = 0; i < 15; i++) {
    stepInteractivePlants(st, 0.03, false);
  }
  const p = st.plants['mimosa-left'];
  assert.ok(p.fold > 0.9, `expected mimosa folded > 0.9 quickly, got ${p.fold}`);

  // Second tap while folded unfolds immediately
  const res2 = triggerPlantTouch(st, 'mimosa-left');
  assert.equal(res2.folded, false);
  assert.equal(p.foldTarget, 0);

  // Trigger again and let hold timer expire naturally -> auto-reopens!
  triggerPlantTouch(st, 'mimosa-left');
  for (let i = 0; i < 120; i++) {
    stepInteractivePlants(st, 0.06, false);
  }
  assert.equal(p.foldTarget, 0, 'mimosa hold timer should expire and set foldTarget back to 0');
  assert.ok(p.fold < 0.25, `expected mimosa to reopen smoothly after hold, got ${p.fold}`);
});

test('clicking color-shifting bellflower cycles luminous palettes, pulses emissive glow, and bounces smoothly', () => {
  const st = createInteractivePlantsState();
  const p = st.plants['glowbloom-mid'];
  assert.equal(p.colorIdx, 0);

  const r1 = triggerPlantTouch(st, 'glowbloom-mid');
  assert.equal(r1.colorIdx, 1);
  assert.equal(p.glowPulse, 1);
  assert.equal(p.colorBlend, 0.35);
  assert.ok(p.springVel > 0, 'bloom springs open on touch');

  // Step 0.6s -> color crossfades to 1, glow decays smoothly
  for (let i = 0; i < 20; i++) {
    stepInteractivePlants(st, 0.03, false);
  }
  assert.equal(p.colorBlend, 1);
  assert.ok(p.glowPulse > 0.1 && p.glowPulse < 0.9);

  // Cycling wraps cleanly through all 4 palettes
  triggerPlantTouch(st, 'glowbloom-mid');
  triggerPlantTouch(st, 'glowbloom-mid');
  const wrapped = triggerPlantTouch(st, 'glowbloom-mid');
  assert.equal(wrapped.colorIdx, 0);
});

test('hybrid chameleon oxalis folds AND shifts color, tracks hover, and respects reduced-motion', () => {
  const st = createInteractivePlantsState();
  assert.equal(setPlantHover(st, 'chroma-clover'), true);
  assert.equal(setPlantHover(st, 'chroma-clover'), false);

  stepInteractivePlants(st, 0.05, true);
  assert.equal(st.plants['chroma-clover'].hover, 1, 'reduced motion snaps hover cleanly');

  const res = triggerPlantTouch(st, 'chroma-clover');
  assert.equal(res.folded, true);
  assert.equal(res.colorIdx, 1);

  stepInteractivePlants(st, 0.05, true);
  assert.equal(st.plants['chroma-clover'].fold, 1);
  assert.equal(st.plants['chroma-clover'].colorBlend, 1);
  assert.equal(st.plants['chroma-clover'].springPos, 0, 'reduced motion omits spring bounce');

  const summary = getInteractivePlantsSummary(st);
  assert.equal(summary.totalTouches, 1);
  assert.equal(summary.foldedCount, 1);
  assert.equal(summary.hoveredId, 'chroma-clover');
  assert.equal(summary.lastTouchedId, 'chroma-clover');
  assert.deepEqual(summary.colorIndices, [0, 0, 0, 1]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORNER_IDS,
  normalizeSilkData,
  computeCornerCoverage,
  getSilkStatus,
  applyPassiveSilkGrowth,
  applySilkBurst,
  clearSilkWebs,
  createSilkState,
  resetSilkTrails,
  stepProceduralSilk,
  buildCornerWebGeometryData,
  extractTrailSegments
} from '../public/spider/game/silk-web.mjs';
import {WORLD} from '../public/spider/game/terrarium3d-math.mjs';
import {Se, Ce, Te, Ee} from '../public/spider/game/store.mjs';

test('normalizeSilkData migrates legacy pets cleanly and bounds values to [0, 1]', () => {
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const legacy = Se(now - 3600000, 'UTC');
  const migrated = Ce(legacy, now);

  assert.equal(migrated.schemaVersion, 2);
  assert.ok(migrated.silkCorners && typeof migrated.silkCorners === 'object');
  for (const id of CORNER_IDS) {
    assert.ok(migrated.silkCorners[id] >= 0 && migrated.silkCorners[id] <= 1, `${id} bounded`);
  }
  const view = Te(migrated, now);
  assert.ok(view.silkPercent >= 0 && view.silkPercent <= 100);
  assert.equal(typeof view.silkStageLabel, 'string');
});

test('moving spider lays visible silk trail segments without teleport stretching on species switch', () => {
  const silk = createSilkState({tl: 0.05, tr: 0.05, bl: 0.05, br: 0.05});

  // Walk across the moss from left to right
  for (let i = 0; i < 40; i++) {
    const x = -2.5 + i * 0.14;
    stepProceduralSilk(
      silk,
      {
        species: 'jumper',
        spinneretPos: {x, y: 0.45, z: 0.6},
        onWeb: false,
        isMoving: true,
        isSpinning: false,
        isSleeping: false,
        moodState: 'joyful'
      },
      0.05
    );
  }

  const segs = extractTrailSegments(silk, {x: 3.1, y: 0.45, z: 0.6});
  assert.ok(segs.length >= 10, `expected visible silk trail segments, got ${segs.length}`);
  assert.ok(silk.totalSegments >= 5);

  // Switch species to orb weaver far above on the web -> stroke must break cleanly (no giant stretch segment)
  stepProceduralSilk(
    silk,
    {
      species: 'weaver',
      spinneretPos: {x: 2.0, y: 3.4, z: -0.35},
      onWeb: true,
      isMoving: false,
      isSpinning: true,
      isSleeping: false,
      moodState: 'calm'
    },
    0.05
  );
  const afterSwitch = extractTrailSegments(silk, {x: 2.0, y: 3.4, z: -0.35});
  for (const [ax, ay, az, bx, by, bz] of afterSwitch) {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    assert.ok(len < 2.25, `expected no teleport stretch segment, got length ${len.toFixed(2)}`);
  }
});

test('corner webs grow over time and bias toward the corner closest to the spider', () => {
  const silk = createSilkState({tl: 0.05, tr: 0.05, bl: 0.05, br: 0.05});

  // Spider spends time exploring near the right-lower corner (br)
  for (let i = 0; i < 120; i++) {
    const x = 4.2 + Math.sin(i * 0.25) * 0.7;
    const z = -1.2 + Math.cos(i * 0.2) * 0.5;
    stepProceduralSilk(
      silk,
      {
        species: 'jumper',
        spinneretPos: {x, y: 0.6, z},
        onWeb: false,
        isMoving: true,
        isSpinning: false,
        isSleeping: false,
        moodState: 'joyful'
      },
      0.1
    );
  }

  assert.ok(silk.corners.br > 0.25, `expected br corner to fill noticeably, got ${silk.corners.br}`);
  assert.ok(silk.corners.br > silk.corners.tl, 'nearby lower-right corner should fill faster than far upper-left corner');
  assert.ok(computeCornerCoverage(silk.corners) > 0.2, 'overall corner coverage should increase');
});

test('buildCornerWebGeometryData produces bounded finite 3D silk segments that scale with density', () => {
  for (const id of CORNER_IDS) {
    const sparse = buildCornerWebGeometryData(id, 0.15);
    const dense = buildCornerWebGeometryData(id, 0.92);

    assert.ok(sparse.segments.length > 0, `${id} sparse corner has strands`);
    assert.ok(dense.segments.length > sparse.segments.length * 2, `${id} dense corner has significantly more strands`);
    assert.ok(dense.dewPoints.length > 0, `${id} mature corner includes glistening dew nodes`);

    for (const [ax, ay, az, bx, by, bz, strength] of dense.segments) {
      for (const v of [ax, ay, az, bx, by, bz, strength]) {
        assert.ok(Number.isFinite(v), 'all coordinates must be finite');
      }
      assert.ok(ax >= -WORLD.halfW && ax <= WORLD.halfW, 'ax in X bounds');
      assert.ok(bx >= -WORLD.halfW && bx <= WORLD.halfW, 'bx in X bounds');
      assert.ok(ay >= 0 && ay <= WORLD.height, 'ay in Y bounds');
      assert.ok(by >= 0 && by <= WORLD.height, 'by in Y bounds');
      assert.ok(az >= -WORLD.halfD && az <= WORLD.halfD, 'az in Z bounds');
      assert.ok(bz >= -WORLD.halfD && bz <= WORLD.halfD, 'bz in Z bounds');
    }
  }
});

test('offline passive growth, hunting burst, and clear_web action update store cleanly', () => {
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  let pet = Ce(Se(now - 2 * 86400000, 'UTC'), now);
  pet.silkCorners = {tl: 0.1, tr: 0.1, bl: 0.1, br: 0.1};
  const baseCov = computeCornerCoverage(pet.silkCorners);

  // Passive growth over 6 hours offline
  applyPassiveSilkGrowth(pet, 6 * 3600000, now + 6 * 3600000);
  assert.ok(computeCornerCoverage(pet.silkCorners) > baseCov + 0.1, 'offline time fills corner webs');

  // Hunting silk burst
  const beforeBurst = computeCornerCoverage(pet.silkCorners);
  applySilkBurst(pet, 0.08, now + 7 * 3600000);
  assert.ok(computeCornerCoverage(pet.silkCorners) > beforeBurst, 'hunting burst adds corner silk');

  // clear_web store action resets corner webs cleanly
  const cleared = Ee(pet, {action: 'clear_web', requestId: 'clear-1'}, now + 8 * 3600000);
  assert.ok(Te(cleared.pet, now + 8 * 3600000).silkPercent <= 5, 'clear_web resets corner coverage');
  assert.match(cleared.message, /очищены/);

  // resetSilkTrails clears runtime strokes and syncs corners
  const runtime = createSilkState({tl: 0.8, tr: 0.8, bl: 0.8, br: 0.8});
  resetSilkTrails(runtime, cleared.pet.silkCorners);
  assert.equal(runtime.strokes.length, 0);
  assert.ok(computeCornerCoverage(runtime.corners) <= 0.05);
  assert.equal(clearSilkWebs(pet, now).percent <= 5, true);
  assert.equal(getSilkStatus(pet).percent <= 5, true);
});

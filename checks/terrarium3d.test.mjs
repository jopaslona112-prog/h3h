import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groundHeightAt,
  surfaceHeightAt,
  surfaceNormalAt,
  TERRAIN_MOSS_CUSHIONS,
  TERRAIN_PEBBLES,
  simToWorld3D,
  worldToSim2D,
  clampCameraAngles,
  getBiome3DPalette,
  CAMERA_BOUNDS
} from '../public/spider/game/terrarium3d-math.mjs';

test('groundHeightAt produces gentle clearing floor and elevated perimeter banks', () => {
  const center = groundHeightAt(0, 0);
  const backWall = groundHeightAt(0, -3.9);
  const rightBank = groundHeightAt(6.8, 0);
  assert.ok(center > 0 && center < 0.45);
  assert.ok(backWall > center + 0.5, 'back embankment should rise above center');
  assert.ok(rightBank > center + 0.35, 'side embankment should rise above center');
});

test('surfaceHeightAt elevates over moss cushions and river pebbles and surfaceNormalAt tilts on slopes', () => {
  const cushion = TERRAIN_MOSS_CUSHIONS[0];
  const pebble = TERRAIN_PEBBLES[0];
  assert.ok(
    surfaceHeightAt(cushion.x, cushion.z) > groundHeightAt(cushion.x, cushion.z) + 0.05,
    'moss cushion dome should elevate walkable surface above base terrain'
  );
  assert.ok(
    surfaceHeightAt(pebble.x, pebble.z) > groundHeightAt(pebble.x, pebble.z) + 0.04,
    'river pebble should elevate walkable surface above base terrain'
  );

  // Sloped rear bank normal should point forward (+Z) and upward (+Y)
  const nBank = surfaceNormalAt(0, -3.5);
  assert.ok(Math.abs(Math.hypot(nBank.x, nBank.y, nBank.z) - 1) < 1e-5, 'surface normal must be unit length');
  assert.ok(nBank.y > 0.5 && nBank.z > 0.1, 'rear bank normal should tilt upward and forward toward viewer');
});

test('simToWorld3D and worldToSim2D round-trip ground and web positions accurately', () => {
  const g3 = simToWorld3D(720, 548, 0, 'jumper');
  const g2 = worldToSim2D(g3.x, g3.y, g3.z, 'jumper');
  assert.ok(Math.abs(g2.x - 720) < 1.5);
  assert.ok(Math.abs(g2.y - 548) < 1.5);

  const jumped = simToWorld3D(720, 548, 75, 'jumper');
  assert.ok(jumped.y > g3.y + 1.8, 'jump should elevate spider vertically in 3D Y');

  const w3 = simToWorld3D(760, 338, 0, 'weaver');
  assert.ok(w3.y > 2.0, 'weaver web should sit elevated in 3D space');
  const w2 = worldToSim2D(w3.x, w3.y, w3.z, 'weaver');
  assert.ok(Math.abs(w2.x - 760) < 2);
  assert.ok(Math.abs(w2.y - 338) < 2);
});

test('clampCameraAngles restricts orbit azimuth, polar angle, and zoom distance safely', () => {
  const clamped = clampCameraAngles(5, -2, 99);
  assert.equal(clamped.azimuth, CAMERA_BOUNDS.maxAzimuth);
  assert.equal(clamped.polar, CAMERA_BOUNDS.minPolar);
  assert.equal(clamped.distance, CAMERA_BOUNDS.maxDistance);
});

test('getBiome3DPalette returns distinct PBR lighting rigs for all biomes and lighting modes', () => {
  const fDay = getBiome3DPalette('forest', 'day');
  const fNight = getBiome3DPalette('forest', 'night');
  const aDay = getBiome3DPalette('amber', 'day');
  const mNight = getBiome3DPalette('moon', 'night');
  assert.notEqual(fDay.keyColor, fNight.keyColor);
  assert.notEqual(fDay.mossTint, aDay.mossTint);
  assert.ok(mNight.lanternIntensity > fDay.lanternIntensity, 'house lantern should glow brighter at night');
});

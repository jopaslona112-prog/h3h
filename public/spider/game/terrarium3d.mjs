import * as THREE from '../../cosmic/vendor/three.module.js';
import {clamp, preyPosition} from './catalog.mjs';
import {computeSpiderGrowthScale} from './molt.mjs';
import {
  WORLD,
  CAMERA_PRESETS,
  surfaceHeightAt,
  surfaceNormalAt,
  simToWorld3D,
  worldToSim2D,
  clampCameraAngles,
  getBiome3DPalette
} from './terrarium3d-math.mjs';
import {
  createProceduralEnvironment,
  createBackdropTexture,
  createMossTextures,
  createBarkTextures,
  createSoftGlowTexture,
  createContactShadowTexture,
  createSoilProfileTexture,
  buildVivariumCase,
  buildTerrainAndEnvironment,
  buildSpiderHouse,
  buildWebs3D,
  buildCustomDecor3D,
  buildPreyModel,
  buildVolumetricShafts,
  buildFireflies3D,
  buildHeatLamp3D,
  buildLitter3D,
  buildMiniGameFirefly3D,
  buildInteractivePlants3D
} from './terrarium3d-models.mjs';
import {
  createInteractivePlantsState,
  triggerPlantTouch,
  setPlantHover,
  stepInteractivePlants,
  getInteractivePlantsSummary
} from './interactive-plants.mjs';
import {buildRealisticSpiderModel, buildShedExuviumModel} from './spider-models.mjs';
import {
  createBehaviorState,
  stepSpiderBehavior,
  computeLegPose,
  computeDancePoseMetrics,
  computeGroomPoseMetrics,
  computeCursorReactionMetrics,
  computeDigPoseMetrics,
  computeDrinkPoseMetrics,
  computeBaskPoseMetrics,
  computeThreatPoseMetrics,
  computeSpinHappyMetrics,
  createFootStepperState,
  stepProceduralFeet,
  solveWorldFootToLegPose
} from './spider-rig.mjs';
import {
  normalizeDecor,
  getSubstrate3DStyle,
  getFrameStyle3D,
  getTerrariumObstacles,
  resolveSpiderWorldPosition,
  clampFootWorldPosition,
  WATER_DISH_POS,
  DIG_DIRT_COUNT,
  createDigDirtSystem,
  spawnDigDirtBurst,
  stepDigDirt,
  MIST_DROP_COUNT,
  createMistSystem,
  spawnMistShower,
  stepMist
} from './terrarium-custom.mjs';
import {computeHungerVitality} from './vitality.mjs';
import {
  MOLT_ANIM_DURATION,
  MOLT_DUST_COUNT,
  evaluateMoltAnimation,
  createMoltDustSystem,
  spawnMoltDustBurst,
  stepMoltDust
} from './molt-fx.mjs';

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _vitalTint = new THREE.Color();
const _vitalWarmEmissive = new THREE.Color(0x523e24);
const _teneralTint = new THREE.Color(0xf6ecd6);
const _teneralEmissive = new THREE.Color(0x9a8c62);
const _emissiveScratch = new THREE.Color();
const _vitalAuraCol = new THREE.Color();
const _vitalGlintCol = new THREE.Color();
const _vitalTmpCol = new THREE.Color();
const _dustColorDust = new THREE.Color(0xf6ebd2);
const _dustColorFlake = new THREE.Color(0xe4d2a6);
const _dustColTmp = new THREE.Color();
const _dirtColorBase = new THREE.Color(0x4b3523);
const _dirtColTmp = new THREE.Color();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _colorB = new THREE.Color();

export function detectSoftwareWebGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return {supported: false, isSoftwareGl: true};
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
    };
  } catch {
    return {supported: false, isSoftwareGl: true};
  }
}

export function createTerrarium3D(mountEl, {onContextLost} = {}) {
  const probe = detectSoftwareWebGL();
  if (!probe.supported) throw new Error('WebGL unavailable');
  const isSoftwareGl = probe.isSoftwareGl;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.className = 'terrarium-3d-canvas';
  canvas.tabIndex = 0;
  canvas.dataset.renderer = '3d';
  canvas.setAttribute(
    'aria-label',
    '3D террариум. Перетаскивайте мышью или пальцем, чтобы вращать камеру; колесо мыши — масштаб. Нажмите на мох, домик или паучка. Enter — погладить или выпустить корм.'
  );
  mountEl.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1915);
  scene.fog = new THREE.FogExp2(0x0e201b, 0.028);

  const envTarget = createProceduralEnvironment(renderer);
  scene.environment = envTarget.texture;

  const camera = new THREE.PerspectiveCamera(36, 1152 / 704, 0.25, 80);

  // 3-Point Warm/Cool Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x9bd7b6, 0x263928, 1.05);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff0c8, 2.35);
  keyLight.position.set(-4.5, 11.5, 6.2);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 28;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x8ad8b4, 0.85);
  rimLight.position.set(5.5, 7.2, -7.8);
  scene.add(rimLight);

  // Procedural textures
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const backdropTex = createBackdropTexture(maxAniso);
  const mossTex = createMossTextures(maxAniso);
  const barkTex = createBarkTextures(maxAniso);
  const glowTex = createSoftGlowTexture();
  const shadowTex = createContactShadowTexture();
  const soilTex = createSoilProfileTexture(maxAniso);

  // Optical glass enclosure material (transparent physical sheen without extra transmission pass cost on software GL)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6f4e4,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.FrontSide
  });

  // Build world hierarchy
  const vivarium = buildVivariumCase(soilTex, backdropTex, glassMat);
  scene.add(vivarium.group);

  const env = buildTerrainAndEnvironment(mossTex, barkTex, glowTex);
  scene.add(env.group);

  const house = buildSpiderHouse(barkTex, mossTex, glowTex);
  scene.add(house.group);

  const webs = buildWebs3D();
  scene.add(webs.group);

  const customDecor = buildCustomDecor3D(mossTex, glowTex);
  scene.add(customDecor.group);

  const heatLamp = buildHeatLamp3D(glowTex);
  scene.add(heatLamp.group);

  const litter3D = buildLitter3D();
  scene.add(litter3D.mesh);

  const miniFirefly = buildMiniGameFirefly3D(glowTex);
  scene.add(miniFirefly.root);

  const interactivePlants = buildInteractivePlants3D(glowTex);
  scene.add(interactivePlants.group);
  const plantState = createInteractivePlantsState();
  const _plantColA = new THREE.Color();
  const _plantColB = new THREE.Color();
  const _plantEmisA = new THREE.Color();
  const _plantEmisB = new THREE.Color();
  const _plantAccA = new THREE.Color();
  const _plantAccB = new THREE.Color();

  const spiders = {
    jumper: buildRealisticSpiderModel('jumper', shadowTex, maxAniso),
    weaver: buildRealisticSpiderModel('weaver', shadowTex, maxAniso),
    funnel: buildRealisticSpiderModel('funnel', shadowTex, maxAniso)
  };
  const exuviae = {
    jumper: buildShedExuviumModel('jumper'),
    weaver: buildShedExuviumModel('weaver'),
    funnel: buildShedExuviumModel('funnel')
  };
  for (const key of Object.keys(spiders)) {
    spiders[key].root.visible = false;
    scene.add(spiders[key].root);
    exuviae[key].root.visible = false;
    scene.add(exuviae[key].root);
  }
  const moltHaloMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xf4dca0,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const moltHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), moltHaloMat);
  moltHalo.rotation.x = -Math.PI / 2;
  moltHalo.visible = false;
  moltHalo.renderOrder = 8;
  scene.add(moltHalo);

  // Subtle floating warm-mint mood glints hovering near spider when in joyful high mood (zero loop allocs)
  const moodMoteGroup = new THREE.Group();
  const moodMoteGeo = new THREE.PlaneGeometry(0.32, 0.32);
  const moodMoteMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xcff5b8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const moodMotes = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(moodMoteGeo, moodMoteMat);
    m.renderOrder = 8;
    moodMoteGroup.add(m);
    moodMotes.push(m);
  }
  moodMoteGroup.visible = false;
  scene.add(moodMoteGroup);

  // Subtle vitality aura (soft surrounding glow + moss light pool that dims clearly when hunger is critically low)
  const vitalityAuraMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffecc0,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const vitalityAura = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 2.65), vitalityAuraMat);
  vitalityAura.renderOrder = 5;
  scene.add(vitalityAura);

  const vitalityGroundMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffe8b5,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const vitalityGroundGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.55), vitalityGroundMat);
  vitalityGroundGlow.rotation.x = -Math.PI / 2;
  vitalityGroundGlow.renderOrder = 4;
  scene.add(vitalityGroundGlow);

  // Zero-allocation 3D dust & pale chitin-flake cloud accompanying molting
  const moltDustGeo = new THREE.IcosahedronGeometry(1, 0);
  const moltDustMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe0,
    emissive: 0xdccaa2,
    emissiveIntensity: 0.46,
    roughness: 0.72,
    metalness: 0.02,
    transparent: true,
    opacity: 0.66,
    depthWrite: false
  });
  const moltDustMesh = new THREE.InstancedMesh(moltDustGeo, moltDustMat, MOLT_DUST_COUNT);
  moltDustMesh.count = 0;
  moltDustMesh.frustumCulled = false;
  moltDustMesh.renderOrder = 9;
  moltDustMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOLT_DUST_COUNT * 3), 3);
  scene.add(moltDustMesh);

  const moltDust = createMoltDustSystem(MOLT_DUST_COUNT);

  // Zero-allocation 3D excavated soil clod particles kicked up by the funnel spider while burrowing
  const digDirtGeo = new THREE.DodecahedronGeometry(1, 0);
  const digDirtMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0
  });
  const digDirtMesh = new THREE.InstancedMesh(digDirtGeo, digDirtMat, DIG_DIRT_COUNT);
  digDirtMesh.count = 0;
  digDirtMesh.frustumCulled = false;
  digDirtMesh.castShadow = !isSoftwareGl;
  digDirtMesh.receiveShadow = true;
  digDirtMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DIG_DIRT_COUNT * 3), 3);
  scene.add(digDirtMesh);
  const digDirt = createDigDirtSystem(DIG_DIRT_COUNT);
  let digBurstCooldown = 0;

  // Zero-allocation 3D mist water-droplet shower (triggered on Tamagotchi mist action)
  const mistGeo = new THREE.SphereGeometry(1, 6, 5);
  const mistMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f6ff,
    emissive: 0x62b8d8,
    emissiveIntensity: 0.25,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84
  });
  const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, MIST_DROP_COUNT);
  mistMesh.count = 0;
  mistMesh.frustumCulled = false;
  mistMesh.renderOrder = 10;
  scene.add(mistMesh);
  const mistSys = createMistSystem(MIST_DROP_COUNT);
  let lastSeenMistAt = -1;
  let lastMiniGameActive = false;

  const moltState = {
    initialized: false,
    lastMolts: 0,
    active: false,
    elapsed: 0,
    duration: MOLT_ANIM_DURATION,
    preScale: 1.0,
    postScale: 1.08,
    phase: 'idle',
    lastOpacity: 1,
    burst1Done: false,
    burst2Done: false,
    exuviumPrepared: false,
    exuviumActive: false,
    exuviumSpecies: 'jumper',
    exuviumAge: 0,
    exuviumMaxAge: 28,
    exStart: {x: 0, y: 0, z: 0, yaw: 0, onWeb: false},
    exEnd: {x: 0, y: 0, z: 0, yaw: 0, rx: 0, rz: 0}
  };
  const behavior = createBehaviorState();
  const footStepper = createFootStepperState();
  const _footWorldScratch = {x: 0, y: 0, z: 0};
  let activeDecorKey = '';
  let activeDecor = normalizeDecor(null);
  let activeObstacles = getTerrariumObstacles(activeDecor);
  let smoothVitality = -1;
  let lastVitality = computeHungerVitality(56);

  const prey = buildPreyModel(shadowTex);
  scene.add(prey.root);

  // 3D silk tether line during wrapping
  const tetherPositions = new Float32Array(6);
  const tetherGeo = new THREE.BufferGeometry();
  tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPositions, 3));
  const tetherMat = new THREE.LineBasicMaterial({color: 0xf6f3df, transparent: true, opacity: 0.85});
  const tetherLine = new THREE.Line(tetherGeo, tetherMat);
  tetherLine.visible = false;
  scene.add(tetherLine);

  // 3D placement target reticle hovering cleanly on moss or orb web
  const reticleGeo = new THREE.RingGeometry(0.32, 0.42, 24);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xf4e3b8,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  reticle.visible = false;
  reticle.renderOrder = 9;
  scene.add(reticle);

  const shafts = buildVolumetricShafts();
  scene.add(shafts.group);

  const fireflies = buildFireflies3D(glowTex);
  scene.add(fireflies.points);

  // Pre-warm shaders on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Camera orbit state (smoothly damped; closeup preset smoothly tracks active spider for macro viewing!)
  const camTarget = {
    azimuth: CAMERA_PRESETS.overview.azimuth,
    polar: CAMERA_PRESETS.overview.polar,
    distance: CAMERA_PRESETS.overview.distance,
    targetX: 0,
    targetY: CAMERA_PRESETS.overview.targetY,
    targetZ: -0.2
  };
  const camCurrent = {...camTarget};
  let activePreset = 'overview';
  let lastCloseupSpecies = '';
  const lookBias = {x: 0, y: 0};
  const smoothLook = {x: 0, y: 0};
  const cursorState = {
    active: false,
    nx: 0.5,
    ny: 0.5,
    worldX: 0,
    worldY: 0.9,
    worldZ: 0.5,
    speed: 0,
    lastAt: 0
  };
  const _cursorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.85);
  const _cursorHit = new THREE.Vector3();
  let lastCursorReaction = {tracking: false, attention: 0, frontLegWave: 0};
  let lastGrooming = false;
  let spiderYaw = -0.45;
  let activeBiomeKey = '';
  let activeSpecies = 'jumper';
  let currentLighting = 'day';
  let lost = false;

  function resize() {
    const rect = mountEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 1152));
    const h = Math.max(180, Math.round(rect.height || 704));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mountEl);

  const handleContextLost = (event) => {
    event.preventDefault();
    lost = true;
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  function applyBiome(biome, lighting) {
    const nextKey = `${biome}:${lighting}`;
    if (activeBiomeKey === nextKey) return;
    activeBiomeKey = nextKey;
    currentLighting = lighting;
    const pal = getBiome3DPalette(biome, lighting);

    scene.background.setHex(pal.bg);
    scene.fog.color.setHex(pal.fog);
    scene.fog.density = pal.fogDensity;

    keyLight.color.setHex(pal.keyColor);
    keyLight.intensity = pal.keyIntensity;
    hemiLight.color.setHex(pal.hemiSky);
    hemiLight.groundColor.setHex(pal.hemiGround);
    hemiLight.intensity = pal.hemiIntensity;
    rimLight.color.setHex(pal.rimColor);
    rimLight.intensity = pal.rimIntensity;

    house.lanternLight.intensity = pal.lanternIntensity;
    house.doorSpill.material.opacity = lighting === 'night' ? 0.56 : 0.24;

    env.terrainMat.color.setHex(pal.mossTint);
    env.rockMat.color.setHex(pal.mossTint);
    // Tint the painted botanical backdrop to harmonize with biome & lighting
    const backTint =
      biome === 'amber'
        ? (lighting === 'night' ? 0x866872 : 0xdcb486)
        : biome === 'moon'
          ? (lighting === 'night' ? 0x5c7ec2 : 0x8fb0ea)
          : (lighting === 'night' ? 0x527a9c : 0xcce2cf);
    vivarium.backWallMat.color.setHex(backTint);

    // Retint instanced ferns smoothly per biome
    _color.setHex(pal.fernBase);
    _colorB.setHex(pal.fernTip);
    for (let i = 0; i < env.fernData.length; i++) {
      const t = (i * 0.37) % 1;
      env.ferns.setColorAt(i, _color.clone().lerp(_colorB, t));
    }
    if (env.ferns.instanceColor) env.ferns.instanceColor.needsUpdate = true;

    env.amberLeaves.visible = biome === 'amber';
    env.moonMushrooms.visible = biome === 'moon';

    glassMat.color.setHex(pal.glassTint);
    shafts.mat.color.setHex(pal.rayColor);
    shafts.mat.opacity = pal.rayOpacity;
    fireflies.mat.color.setHex(pal.fireflyColor);
    activeDecorKey = ''; // force substrate tint re-sync with new biome/lighting
  }

  function applyDecor(rawDecor, biome, lighting) {
    const decor = normalizeDecor(rawDecor);
    const key = `${decor.shelter}|${decor.substrate}|${decor.morph}|${decor.frame}|${biome}|${lighting}|${JSON.stringify(decor.props)}`;
    if (activeDecorKey === key) return;
    activeDecorKey = key;
    activeDecor = decor;
    activeObstacles = getTerrariumObstacles(decor);

    // 1. Switch shelter model style (cave / roots / burrow)
    house.setStyle(decor.shelter);

    // 2. Apply vivarium frame finish (walnut / brass / slate / oak)
    const frameSt = getFrameStyle3D(decor.frame);
    if (vivarium.trimMat) {
      vivarium.trimMat.color.setHex(frameSt.color);
      vivarium.trimMat.roughness = frameSt.roughness;
      vivarium.trimMat.metalness = frameSt.metalness;
    }
    if (vivarium.woodMat) {
      vivarium.woodMat.color.setHex(decor.frame === 'oak' ? 0x5c422a : decor.frame === 'brass' ? 0x3b2d1b : decor.frame === 'slate' ? 0x1a1e24 : 0x241d17);
    }

    // 3. Apply spider biological color morph across all 3 species
    for (const sp of Object.values(spiders)) {
      if (typeof sp.applyMorph === 'function') sp.applyMorph(decor.morph);
    }

    // 4. Apply substrate tint & ground scatter props (moss / bark / pebble)
    const sub = getSubstrate3DStyle(decor.substrate, biome, lighting);
    env.terrainMat.color.setHex(sub.terrainTint);
    env.terrainMat.roughness = sub.roughness;
    env.barkChips.visible = sub.showBarkChips;
    env.extraPebbles.visible = sub.showExtraPebbles;
    env.tufts.visible = decor.substrate !== 'pebble';

    // 5. Toggle all 10 customizable 3D decor props
    customDecor.waterdishGroup.visible = !!decor.props.waterdish;
    customDecor.crystalsGroup.visible = !!decor.props.crystals;
    customDecor.mushroomsGroup.visible = !!decor.props.mushrooms;
    customDecor.cairnGroup.visible = !!decor.props.cairn;
    customDecor.succulentsGroup.visible = !!decor.props.succulents;
    customDecor.lanternGroup.visible = !!decor.props.lantern;
    customDecor.shellGroup.visible = !!decor.props.shell;
    env.driftwoodGroup.visible = !!decor.props.driftwood;
    env.ferns.visible = !!decor.props.ferns;
    fireflies.points.visible = !!decor.props.fireflies;
  }

  function updateMistMesh(dtSec, reduced) {
    const active = stepMist(mistSys, dtSec, surfaceHeightAt, reduced);
    if (active <= 0) {
      mistMesh.count = 0;
      return 0;
    }
    let idx = 0;
    for (let i = 0; i < mistSys.particles.length; i++) {
      const pt = mistSys.particles[i];
      if (!pt.active) continue;
      _dummy.position.set(pt.x, pt.y, pt.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(pt.scale, pt.scale * 1.55, pt.scale);
      _dummy.updateMatrix();
      mistMesh.setMatrixAt(idx, _dummy.matrix);
      idx++;
    }
    mistMesh.count = idx;
    mistMesh.instanceMatrix.needsUpdate = true;
    return idx;
  }

  function updateDigDirtMesh(dtSec, reduced) {
    const active = stepDigDirt(digDirt, dtSec, surfaceHeightAt, reduced);
    if (active <= 0) {
      digDirtMesh.count = 0;
      return 0;
    }
    let idx = 0;
    for (let i = 0; i < digDirt.particles.length; i++) {
      const pt = digDirt.particles[i];
      if (!pt.active) continue;
      const lifeFade = clamp(1 - pt.age / Math.max(0.05, pt.life), 0, 1);
      _dummy.position.set(pt.x, pt.y, pt.z);
      _dummy.rotation.set(pt.rot * 0.8, pt.rot, pt.rot * 0.5);
      const sc = pt.scale * (0.55 + lifeFade * 0.55);
      _dummy.scale.set(sc * 1.15, sc * 0.82, sc);
      _dummy.updateMatrix();
      digDirtMesh.setMatrixAt(idx, _dummy.matrix);
      _dirtColTmp.copy(_dirtColorBase).multiplyScalar(0.7 + pt.shade * 0.55);
      digDirtMesh.setColorAt(idx, _dirtColTmp);
      idx++;
    }
    digDirtMesh.count = idx;
    digDirtMesh.instanceMatrix.needsUpdate = true;
    if (digDirtMesh.instanceColor) digDirtMesh.instanceColor.needsUpdate = true;
    return idx;
  }

  function prepareMoltExuvium(species, spiderPos, yaw, onWebNow, shellScale) {
    for (const key of Object.keys(exuviae)) {
      exuviae[key].root.visible = false;
    }
    const ex = exuviae[species];
    if (!ex) return;

    moltState.exStart.x = spiderPos.x;
    moltState.exStart.y = spiderPos.y;
    moltState.exStart.z = onWebNow ? spiderPos.z + 0.14 : spiderPos.z;
    moltState.exStart.yaw = yaw;
    moltState.exStart.onWeb = onWebNow;

    if (onWebNow) {
      moltState.exEnd.x = clamp(spiderPos.x - Math.cos(yaw) * 1.05 + Math.sin(yaw) * 0.42, WORLD.minX + 1.2, WORLD.maxX - 1.2);
      moltState.exEnd.y = clamp(spiderPos.y - Math.sin(yaw) * 1.05 - Math.cos(yaw) * 0.42, 1.35, 5.4);
      moltState.exEnd.z = spiderPos.z + 0.08;
      moltState.exEnd.yaw = yaw + 0.34;
      moltState.exEnd.rx = 1.32;
      moltState.exEnd.rz = 0;
    } else {
      const backX = -Math.cos(yaw);
      const backZ = Math.sin(yaw);
      const sideX = Math.sin(yaw);
      const sideZ = Math.cos(yaw);
      const bx = clamp(spiderPos.x + backX * 1.48 + sideX * 0.54, WORLD.minX + 1.1, WORLD.maxX - 1.1);
      const bz = clamp(spiderPos.z + backZ * 1.48 + sideZ * 0.54, WORLD.minZ + 0.9, WORLD.maxZ - 0.9);
      const by = surfaceHeightAt(bx, bz);
      const nrm = surfaceNormalAt(bx, bz);
      moltState.exEnd.x = bx;
      moltState.exEnd.y = by + 0.03;
      moltState.exEnd.z = bz;
      moltState.exEnd.yaw = yaw + 0.42;
      moltState.exEnd.rx = clamp(Math.asin(clamp(nrm.z, -0.4, 0.4)), -0.35, 0.35);
      moltState.exEnd.rz = clamp(-Math.asin(clamp(nrm.x, -0.4, 0.4)), -0.35, 0.35);
    }

    ex.root.position.set(moltState.exStart.x, moltState.exStart.y, moltState.exStart.z);
    ex.bodyGroup.scale.setScalar(shellScale);
    ex.material.opacity = 0.02;
    ex.root.visible = true;
    moltState.exuviumPrepared = true;
    moltState.exuviumActive = true;
    moltState.exuviumSpecies = species;
    moltState.exuviumAge = 0;
  }

  function updateMoltDustMesh(dtSec, reduced) {
    const active = stepMoltDust(moltDust, dtSec, reduced);
    if (active <= 0) {
      moltDustMesh.count = 0;
      return 0;
    }
    let idx = 0;
    for (let i = 0; i < moltDust.particles.length; i++) {
      const pt = moltDust.particles[i];
      if (!pt.active || pt.scale <= 0.001 || pt.opacity <= 0.01) continue;
      _dummy.position.set(pt.x, pt.y, pt.z);
      _dummy.rotation.set(pt.rot * 0.7, pt.rot, pt.rot * 0.45);
      const fadeMul = 0.55 + pt.opacity * 0.65;
      const sy = (pt.kind === 'flake' ? pt.scale * 0.36 : pt.scale) * fadeMul;
      const sx = pt.scale * (pt.kind === 'flake' ? 1.28 : 1.0) * fadeMul;
      _dummy.scale.set(sx, sy, pt.scale * fadeMul);
      _dummy.updateMatrix();
      moltDustMesh.setMatrixAt(idx, _dummy.matrix);
      _dustColTmp.copy(pt.kind === 'flake' ? _dustColorFlake : _dustColorDust).multiplyScalar(0.62 + pt.opacity * 0.48);
      moltDustMesh.setColorAt(idx, _dustColTmp);
      idx++;
    }
    moltDustMesh.count = idx;
    moltDustMesh.instanceMatrix.needsUpdate = true;
    if (moltDustMesh.instanceColor) moltDustMesh.instanceColor.needsUpdate = true;
    return idx;
  }

  function updateSpiderAnimation(model, s, pet, dt, time, reduced) {
    const dtSec = clamp(dt / 1000, 0.004, 0.085);
    const moodState = pet?.moodState || 'calm';
    const isHidingNow = s.clip === 'hide' || !!s.hiding;
    const isSleepingNow = s.mode === 'sleeping' || s.clip === 'sleep';
    const allowShelterEntry = isHidingNow || isSleepingNow || s.mode === 'going-home';
    const isJoyfulMood = moodState === 'joyful' && !isHidingNow;
    const isShyMood = moodState === 'shy';
    const rawPos3 = simToWorld3D(s.x, s.y, s.jump, s.species);
    const onWebNow = s.species === 'weaver' && s.y < 485;

    // Strict anti-clipping world collision clamp (spiders never clip into rocks, cave walls, decor, or glass!)
    let pos3 = rawPos3;
    if (!onWebNow) {
      const prelimScale = 0.64 + clamp(s.scale, 0.58, 1.42) * 0.62;
      const bodyRadius = (s.species === 'weaver' ? 0.68 : 0.62) * prelimScale;
      const resolved = resolveSpiderWorldPosition(rawPos3.x, rawPos3.z, bodyRadius, activeObstacles, {
        allowShelterEntry
      });
      const resolvedFloor = surfaceHeightAt(resolved.x, resolved.z);
      const jumpHeight = Math.max(0, rawPos3.y - surfaceHeightAt(rawPos3.x, rawPos3.z));
      pos3 = {x: resolved.x, y: resolvedFloor + jumpHeight, z: resolved.z};
    }

    const floorY = onWebNow ? pos3.y : surfaceHeightAt(pos3.x, pos3.z);
    // When sleeping/hiding inside the cave entrance, tuck smoothly into the dark grotto mouth without clipping rear stone
    const hideZOffset = isHidingNow && !onWebNow ? -0.18 : 0;
    model.root.position.set(pos3.x, pos3.y, (onWebNow ? pos3.z + 0.16 : pos3.z) + hideZOffset);

    // Decay cursor movement speed gently and compute 3D cursor curiosity reaction
    cursorState.speed *= Math.exp(-5.5 * dtSec);
    const prelimCursorScale = 0.64 + clamp(s.scale, 0.58, 1.42) * 0.62;
    const cursorReaction = computeCursorReactionMetrics({
      species: s.species,
      cursorActive: cursorState.active,
      dx: cursorState.worldX - pos3.x,
      dy: cursorState.worldY - (pos3.y + 0.42 * prelimCursorScale),
      dz: cursorState.worldZ - pos3.z,
      spiderYaw,
      cursorSpeed: cursorState.speed,
      mode: s.mode,
      clip: s.clip,
      foodPhase: s.food?.phase || null,
      reduced
    });
    lastCursorReaction = cursorReaction;

    // Advance lifelike arachnid behavior state (tetrapod gait clock, grooming, silk-plucking, gaze & cursor reaction)
    stepSpiderBehavior(
      behavior,
      {
        species: s.species,
        worldX: pos3.x,
        worldZ: pos3.z,
        clip: s.clip,
        mode: s.mode,
        foodPhase: s.food?.phase || null,
        web: s.web,
        lookX: smoothLook.x,
        lookY: smoothLook.y,
        cursorReaction,
        moodState,
        reduced
      },
      dtSec
    );

    // Detect newly completed molt after feeding (or fresh molt on load) and trigger 3D ecdysis choreography
    const petMolts = Number.isSafeInteger(pet?.molts) ? pet.molts : 0;
    const baseVisualScale = 0.64 + clamp(s.scale, 0.58, 1.42) * 0.62;
    const targetVisualScale = 0.64 + clamp(computeSpiderGrowthScale(pet), 0.58, 1.42) * 0.62;
    const startMoltSequence = (preSc, postSc) => {
      moltState.active = true;
      moltState.elapsed = reduced ? moltState.duration * 0.25 : 0;
      moltState.preScale = preSc;
      moltState.postScale = Math.max(preSc + 0.04, postSc);
      moltState.phase = 'split';
      moltState.burst1Done = false;
      moltState.burst2Done = false;
      moltState.exuviumPrepared = false;
    };
    if (!moltState.initialized) {
      moltState.initialized = true;
      moltState.lastMolts = petMolts;
      const freshMoltAge = petMolts > 0 && Number.isFinite(pet?.lastMoltAt) ? Date.now() - pet.lastMoltAt : Infinity;
      if (freshMoltAge >= 0 && freshMoltAge < 4500) {
        startMoltSequence(Math.max(0.66, targetVisualScale - 0.06), targetVisualScale);
      }
    } else if (petMolts > moltState.lastMolts) {
      moltState.lastMolts = petMolts;
      startMoltSequence(baseVisualScale, targetVisualScale);
    } else if (petMolts < moltState.lastMolts) {
      moltState.lastMolts = petMolts;
    }

    // Advance active molt choreography: separating exoskeleton, temporary color/transparency shift & dust cloud
    let visualScale = baseVisualScale;
    let moltCrouch = 0;
    let moltShiver = 0;
    let moltSheen = 0;
    let moltSpiderOpacity = 1;
    let moltTeneralMix = 0;
    let moltEmissiveBoost = 0;
    if (moltState.active) {
      if (!moltState.exuviumPrepared) {
        prepareMoltExuvium(s.species, pos3, spiderYaw, onWebNow, moltState.preScale);
      }
      moltState.elapsed += dtSec;
      const p = clamp(moltState.elapsed / moltState.duration, 0, 1);
      const anim = evaluateMoltAnimation(p, moltState.preScale, moltState.postScale, reduced);

      moltState.phase = anim.phase === 'done' ? 'idle' : anim.phase;
      visualScale = anim.visualScale;
      moltCrouch = anim.crouch;
      moltShiver = anim.shiver;
      moltSheen = anim.sheen;
      moltSpiderOpacity = anim.spiderOpacity;
      moltTeneralMix = anim.teneralColorMix;
      moltEmissiveBoost = anim.emissiveBoost;

      // Trigger dust & chitin-flake bursts as the old exoskeleton splits open and slips free
      if (!moltState.burst1Done && p >= 0.14) {
        moltState.burst1Done = true;
        spawnMoltDustBurst(moltDust, pos3, spiderYaw, visualScale, 32);
      }
      if (!moltState.burst2Done && p >= 0.34) {
        moltState.burst2Done = true;
        spawnMoltDustBurst(moltDust, pos3, spiderYaw, visualScale, 22);
      }

      // Smoothly animate old translucent exoskeleton separating backward with hinged carapace lid!
      const ex = exuviae[moltState.exuviumSpecies];
      if (ex && moltState.exuviumActive) {
        const sep = anim.separation;
        const peelLift = Math.sin(sep * Math.PI) * (moltState.exStart.onWeb ? 0.12 : 0.24);
        ex.root.position.set(
          THREE.MathUtils.lerp(moltState.exStart.x, moltState.exEnd.x, sep),
          THREE.MathUtils.lerp(moltState.exStart.y, moltState.exEnd.y, sep) + peelLift,
          THREE.MathUtils.lerp(moltState.exStart.z, moltState.exEnd.z, sep)
        );
        if (moltState.exStart.onWeb) {
          ex.bodyGroup.rotation.order = 'XYZ';
          ex.bodyGroup.rotation.set(
            1.32,
            THREE.MathUtils.lerp(moltState.exStart.yaw, moltState.exEnd.yaw, sep),
            0
          );
        } else {
          ex.bodyGroup.rotation.order = 'YXZ';
          ex.bodyGroup.rotation.set(
            THREE.MathUtils.lerp(0, moltState.exEnd.rx, sep),
            THREE.MathUtils.lerp(moltState.exStart.yaw, moltState.exEnd.yaw, sep),
            THREE.MathUtils.lerp(0, moltState.exEnd.rz, sep) - Math.sin(sep * Math.PI) * 0.14
          );
        }
        if (ex.carapaceLid) {
          ex.carapaceLid.rotation.z = 0.04 + anim.lidLift * 0.92;
          ex.carapaceLid.position.y = (ex.baseLidY || 0.32) + anim.lidLift * 0.22;
        }
        ex.material.opacity = anim.shellOpacity;
      }

      if (p >= 1) {
        moltState.active = false;
        moltState.phase = 'idle';
        moltSheen = 0;
        moltSpiderOpacity = 1;
        moltTeneralMix = 0;
        moltEmissiveBoost = 0;
      }
    } else {
      moltState.phase = 'idle';
    }
    moltState.lastOpacity = moltSpiderOpacity;
    updateMoltDustMesh(dtSec, reduced);

    // Hunger-driven biological vitality indicator (body brightness + subtle surrounding glow)
    const vitalityInfo = computeHungerVitality(pet?.hunger);
    lastVitality = vitalityInfo;
    if (smoothVitality < 0) smoothVitality = vitalityInfo.vitality;
    const dampVital = reduced ? 1 : 1 - Math.exp(-4.5 * dtSec);
    smoothVitality = THREE.MathUtils.lerp(smoothVitality, vitalityInfo.vitality, dampVital);

    const vitalBrightness = 0.44 + smoothVitality * 0.64;
    const vitalEmissive = Math.max(0, (smoothVitality - 0.28) / 0.72) * 0.16;
    const vitalGlint = 0.32 + smoothVitality * 0.68;
    // Slight cool desaturation shift when critically hungry vs warm sunlit vibrancy when well-fed
    const coolShift = clamp((0.36 - smoothVitality) / 0.28, 0, 1);
    _vitalTint.setRGB(
      vitalBrightness * (1 - coolShift * 0.08),
      vitalBrightness * (1 - coolShift * 0.03),
      vitalBrightness * (1 + coolShift * 0.06)
    );
    // Temporary pale opalescent teneral cuticle color shift during active molting
    if (moltTeneralMix > 0.005) {
      _vitalTint.lerp(_teneralTint, moltTeneralMix);
    }

    // Update cuticle gloss, brightness, temporary molt color/transparency & emergence halo
    if (model.materials) {
      const m = model.materials;
      const coatVital = 0.55 + smoothVitality * 0.45;
      m.carapaceMat.clearcoat = clamp(m.baseCarapaceClearcoat * coatVital + moltSheen * 0.55, 0, 1);
      m.abdomenMat.clearcoat = clamp(m.baseAbdomenClearcoat * coatVital + moltSheen * 0.45, 0, 1);

      m.abdomenMat.color.copy(_vitalTint);
      m.carapaceMat.color.copy(_vitalTint);
      m.legMat.color.copy(_vitalTint);

      _emissiveScratch.copy(_vitalWarmEmissive);
      if (moltTeneralMix > 0.005) {
        _emissiveScratch.lerp(_teneralEmissive, moltTeneralMix);
      }
      m.abdomenMat.emissive.copy(_emissiveScratch);
      m.carapaceMat.emissive.copy(_emissiveScratch);
      m.legMat.emissive.copy(_emissiveScratch);
      m.abdomenMat.emissiveIntensity = vitalEmissive + moltEmissiveBoost;
      m.carapaceMat.emissiveIntensity = vitalEmissive * 0.9 + moltEmissiveBoost * 1.08;
      m.legMat.emissiveIntensity = vitalEmissive * 0.65 + moltEmissiveBoost * 0.85;

      // Apply temporary translucency to freshly-molted spider materials, cleanly restoring opaque mode afterward
      const isTranslucent = moltSpiderOpacity < 0.995;
      const bodyMats = [m.abdomenMat, m.carapaceMat, m.legMat, m.jointMat, m.setaeMat, m.palpBaseMat, m.palpTipMat];
      for (let mi = 0; mi < bodyMats.length; mi++) {
        const mat = bodyMats[mi];
        if (!mat) continue;
        if (mat.transparent !== isTranslucent) {
          mat.transparent = isTranslucent;
          mat.needsUpdate = true;
        }
        mat.opacity = isTranslucent ? moltSpiderOpacity : 1;
      }

      if (m.jointMat && m.baseJointColor) {
        m.jointMat.color.copy(m.baseJointColor).multiply(_vitalTint);
      }
      if (m.setaeMat && m.baseSetaeColor) {
        m.setaeMat.color.copy(m.baseSetaeColor).multiply(_vitalTint);
      }
      if (m.palpBaseMat && m.basePalpBaseColor) {
        m.palpBaseMat.color.copy(m.basePalpBaseColor).multiply(_vitalTint);
      }
      if (m.palpTipMat && m.basePalpTipColor) {
        m.palpTipMat.color.copy(m.basePalpTipColor).multiply(_vitalTint);
      }
      if (m.cheliceraMat && m.baseCheliceraColor) {
        m.cheliceraMat.color.copy(m.baseCheliceraColor).multiplyScalar(0.54 + smoothVitality * 0.52);
        if (moltTeneralMix > 0.005) {
          m.cheliceraMat.color.lerp(_teneralTint, moltTeneralMix * 0.55);
        }
        if (m.baseCheliceraEmissiveIntensity > 0) {
          m.cheliceraMat.emissiveIntensity = m.baseCheliceraEmissiveIntensity * vitalGlint + moltEmissiveBoost * 0.4;
        }
      }
      if (m.glintMat) {
        _vitalGlintCol.setRGB(0.96 * vitalGlint, 1.0 * vitalGlint, 0.98 * vitalGlint);
        m.glintMat.color.copy(_vitalGlintCol);
      }
    }
    if (moltSheen > 0.02 && !onWebNow) {
      moltHalo.visible = true;
      moltHalo.position.set(pos3.x, floorY + 0.055, pos3.z);
      moltHalo.scale.setScalar(visualScale * (0.95 + moltSheen * 0.45));
      moltHaloMat.opacity = moltSheen * 0.52;
    } else {
      moltHalo.visible = false;
    }

    // Manage lingering shed exuvium visibility & gentle fade-out (after separation completes)
    if (moltState.exuviumActive && !moltState.active) {
      if (moltState.exuviumSpecies !== s.species) {
        exuviae[moltState.exuviumSpecies].root.visible = false;
        moltState.exuviumActive = false;
      } else {
        moltState.exuviumAge += dtSec;
        const ex = exuviae[moltState.exuviumSpecies];
        const fadeStart = moltState.exuviumMaxAge - 6;
        if (moltState.exuviumAge >= moltState.exuviumMaxAge) {
          ex.root.visible = false;
          moltState.exuviumActive = false;
        } else if (moltState.exuviumAge > fadeStart) {
          const fadeT = (moltState.exuviumAge - fadeStart) / 6;
          ex.material.opacity = 0.78 * (1 - clamp(fadeT, 0, 1));
        } else {
          ex.material.opacity = 0.78;
        }
      }
    }

    model.bodyGroup.scale.setScalar(visualScale);

    // True 3D heading orientation: face prey/waterdish/firefly when active, travel vector when walking, 3/4 portrait otherwise
    let targetYaw;
    if (onWebNow) {
      if (s.food) {
        const f3 = simToWorld3D(s.food.x, s.food.y, 0, s.species);
        targetYaw = Math.atan2(f3.y - pos3.y, f3.x - pos3.x);
      } else {
        targetYaw = -1.32;
      }
    } else if (s.clip === 'drink') {
      targetYaw = Math.atan2(-(WATER_DISH_POS.z - pos3.z), WATER_DISH_POS.x - pos3.x);
    } else if (s.minigame?.active) {
      targetYaw = Math.atan2(-(s.minigame.targetZ - pos3.z), s.minigame.targetX - pos3.x);
    } else if (s.food && ['roam', 'crouch', 'pounce', 'alert', 'dash', 'eat'].includes(s.food.phase)) {
      const f3 = simToWorld3D(s.food.x, s.food.y, 0, s.species);
      targetYaw = Math.atan2(-(f3.z - pos3.z), f3.x - pos3.x);
    } else if (s.clip === 'walk' && behavior.speed > 0.25) {
      const t3 = simToWorld3D(s.target ?? s.x + s.facing * 40, s.targetY ?? s.y, 0, s.species);
      targetYaw = Math.atan2(-(t3.z - pos3.z), t3.x - pos3.x);
    } else if (s.species === 'jumper' && cursorReaction.tracking && s.clip === 'idle' && behavior.speed <= 0.25) {
      // Jumping spider actively pivots its whole body to lock its front eyes onto the user's cursor!
      targetYaw = cursorReaction.targetBodyYaw;
    } else {
      targetYaw = s.facing >= 0 ? -0.52 : Math.PI + 0.52;
    }

    const turnSpeed = s.species === 'jumper' ? (cursorReaction.tracking ? 10.5 : 12) : s.species === 'funnel' ? 14 : 7;
    const dampYaw = reduced ? 1 : 1 - Math.exp(-turnSpeed * dtSec);
    let deltaYaw = targetYaw - spiderYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    spiderYaw += deltaYaw * dampYaw;

    // Body posture pitch & roll (terrain slope conformity + 13+ expressive spider animations!)
    const foodPhase = s.food?.phase || null;
    const isSleeping = s.mode === 'sleeping' || s.clip === 'sleep';
    const isCrouching = foodPhase === 'crouch' || foodPhase === 'alert';
    const isDashing = foodPhase === 'dash' || foodPhase === 'drag';
    const isJumping = s.clip === 'jump' || foodPhase === 'pounce' || s.jump > 4;
    const isWrapping = foodPhase === 'wrap';
    const isEating = foodPhase === 'eat';
    const isJoy = s.clip === 'joy';
    const isDancing = !onWebNow && (s.clip === 'dance' || behavior.idleMode === 'dance');
    const isGrooming = !onWebNow && (s.clip === 'groom' || behavior.idleMode === 'groom');
    const isDigging = !onWebNow && (s.clip === 'dig' || !!s.digging);
    const isDrinking = !onWebNow && s.clip === 'drink';
    const isBasking = !onWebNow && s.clip === 'bask';
    const isThreat = !onWebNow && s.clip === 'threat';
    const isSpinHappy = !onWebNow && s.clip === 'spin_happy';
    const isStretching = s.clip === 'stretch' || behavior.idleMode === 'stretch';
    const isSpinning = isWrapping || (s.species === 'weaver' && s.web < 0.98);
    const tSec = reduced ? 0 : time * 0.001;
    lastGrooming = isGrooming;

    const danceM = isDancing ? computeDancePoseMetrics(behavior.dancePhase, reduced) : null;
    const groomM = isGrooming
      ? computeGroomPoseMetrics(s.clip === 'groom' ? behavior.groomPhase : behavior.idlePhase, behavior.groomSide, reduced)
      : null;
    const digM = isDigging ? computeDigPoseMetrics(behavior.digPhase, reduced) : null;
    const drinkM = isDrinking ? computeDrinkPoseMetrics(behavior.drinkPhase, reduced) : null;
    const baskM = isBasking ? computeBaskPoseMetrics(behavior.baskPhase, reduced) : null;
    const threatM = isThreat ? computeThreatPoseMetrics(behavior.threatPhase, reduced) : null;
    const spinM = isSpinHappy ? computeSpinHappyMetrics(behavior.spinPhase, reduced) : null;

    // Kick up real 3D soil clods whenever the funnel spider is actively digging into its earthen burrow!
    digBurstCooldown = Math.max(0, digBurstCooldown - dtSec);
    if (isDigging && !reduced && digBurstCooldown <= 0) {
      digBurstCooldown = 0.19;
      spawnDigDirtBurst(digDirt, {x: pos3.x + Math.cos(spiderYaw) * 0.25, y: floorY + 0.04, z: pos3.z - Math.sin(spiderYaw) * 0.25}, spiderYaw, 5);
    }
    updateDigDirtMesh(dtSec, reduced);

    // Step world-space procedural uneven-terrain foot planner with strict obstacle & glass clamping!
    stepProceduralFeet(
      footStepper,
      {
        species: s.species,
        bodyPos: pos3,
        bodyYaw: spiderYaw,
        visualScale,
        onWeb: onWebNow,
        airborne: isJumping,
        isSleeping,
        isHiding: isHidingNow,
        isCrouching,
        isDashing,
        reduced,
        surfaceHeightFn: surfaceHeightAt,
        clampFootFn: (fx, fy, fz) => clampFootWorldPosition(fx, fy, fz, activeObstacles, surfaceHeightAt, {allowShelterEntry})
      },
      dtSec
    );

    model.bodyGroup.rotation.order = onWebNow ? 'XYZ' : 'YXZ';
    model.bodyGroup.rotation.y = spiderYaw + (danceM ? danceM.swayX * 1.4 : 0) + (spinM ? spinM.spinYaw : 0);

    const behaviorPitch = onWebNow
      ? 0
      : isThreat
        ? threatM.rearPitch
        : isDrinking
          ? drinkM.pitch
          : isDigging
            ? digM.pitch
            : isDancing
              ? 0.16
              : isGrooming
                ? groomM.bodyPitch
                : isJumping
                  ? 0.24
                  : isCrouching
                    ? -0.14
                    : isEating
                      ? -0.09
                      : isHidingNow
                        ? -0.12
                        : isStretching
                          ? 0.08
                          : cursorReaction.tracking && s.species === 'jumper'
                            ? clamp(cursorReaction.headPitch * 0.28, -0.06, 0.14)
                            : isJoyfulMood
                              ? 0.045
                              : 0;
    const targetPitch = onWebNow ? 0 : clamp(footStepper.bodyPitch + behaviorPitch, -0.48, 0.56);
    const danceRoll = danceM ? danceM.headTilt * 0.65 : 0;
    const groomRoll = groomM ? groomM.headRoll * 0.35 : 0;
    const digRoll = digM ? digM.shiver : 0;
    const targetRoll = onWebNow
      ? 1.32
      : clamp(footStepper.bodyRoll + moltShiver + danceRoll + groomRoll + digRoll + (isJoy && !reduced ? Math.sin(tSec * 14) * 0.07 : 0), -0.42, 0.42);
    const dampBody = reduced ? 1 : 1 - Math.exp(-10 * dtSec);
    model.bodyGroup.rotation.z = THREE.MathUtils.lerp(model.bodyGroup.rotation.z, targetPitch, dampBody);
    model.bodyGroup.rotation.x = THREE.MathUtils.lerp(model.bodyGroup.rotation.x, targetRoll, dampBody);

    const moodLift = isHidingNow ? -0.11 : isJoyfulMood ? 0.035 : isShyMood ? -0.035 : 0;
    const bobTarget = isSleeping
      ? -0.1
      : isThreat
        ? threatM.bodyLift
        : isDrinking
          ? drinkM.bodySink
          : isBasking
            ? baskM.bodySink
            : isSpinHappy
              ? spinM.hopY
              : isDigging
                ? digM.bodySink
                : isDancing
                  ? 0.06 + danceM.bounceY
                  : isCrouching
                    ? -0.08
                    : isStretching
                      ? 0.075
                      : isJoy && !reduced
                        ? Math.abs(Math.sin(tSec * 11)) * 0.14
                        : behavior.speed > 0.25 && !reduced
                          ? Math.sin(behavior.gaitPhase * 2) * (isJoyfulMood ? 0.024 : 0.015)
                          : Math.sin(behavior.breathePhase) * (isJoyfulMood ? 0.018 : 0.011);
    const terrainLift = onWebNow || isJumping ? 0 : footStepper.bodyLiftOffset;
    const minLift = isDigging ? -0.22 : -0.12;
    const desiredLift = Math.max(minLift, terrainLift + bobTarget + moltCrouch + moodLift);
    model.bodyGroup.position.y = THREE.MathUtils.lerp(model.bodyGroup.position.y, desiredLift, dampBody);
    model.bodyGroup.position.x = THREE.MathUtils.lerp(model.bodyGroup.position.x, danceM ? danceM.swayX * 0.85 : 0, dampBody);

    // Subtle surrounding vitality glow around spider (warm & softly luminous when fed, visibly dimmed when critically hungry)
    const auraPulse = reduced ? 1 : 1 + Math.sin(tSec * (1.4 + smoothVitality * 1.1)) * (0.04 + smoothVitality * 0.05);
    const auraOpacityBase = 0.03 + Math.pow(smoothVitality, 1.35) * 0.45;
    const auraScaleBase = (0.70 + smoothVitality * 0.48) * visualScale;
    const sleepDim = isSleeping ? 0.65 : 1.0;
    const biomeAuraHex = pet?.biome === 'amber' ? 0xffe0a8 : pet?.biome === 'moon' ? 0xcce8ff : 0xeef8cc;
    _vitalAuraCol.setHex(biomeAuraHex);
    _vitalTmpCol.setHex(vitalityInfo.auraColorHex);
    _vitalAuraCol.lerp(_vitalTmpCol, vitalityInfo.isCritical ? 0.78 : 0.42);

    vitalityAura.visible = true;
    vitalityAura.position.set(
      model.root.position.x,
      model.root.position.y + model.bodyGroup.position.y + (onWebNow ? 0.02 : 0.36 * visualScale),
      model.root.position.z - (onWebNow ? 0.14 : 0.08)
    );
    vitalityAura.lookAt(camera.position);
    vitalityAura.scale.setScalar(auraScaleBase * auraPulse);
    vitalityAuraMat.color.copy(_vitalAuraCol);
    vitalityAuraMat.opacity = clamp(auraOpacityBase * sleepDim * auraPulse, 0.025, 0.52);

    vitalityGroundGlow.visible = !onWebNow;
    if (!onWebNow) {
      vitalityGroundGlow.position.set(model.root.position.x, floorY + 0.045, model.root.position.z);
      vitalityGroundGlow.scale.setScalar(auraScaleBase * 0.96 * auraPulse);
      vitalityGroundMat.color.copy(_vitalAuraCol);
      vitalityGroundMat.opacity = clamp(auraOpacityBase * 0.66 * sleepDim, 0.015, 0.34);
    }

    // Subtle floating mood glints around spider when in joyful high mood
    if (isJoyfulMood && !isSleeping && !reduced) {
      moodMoteGroup.visible = true;
      moodMoteGroup.position.set(model.root.position.x, model.root.position.y + 0.72 * visualScale, model.root.position.z);
      moodMoteMat.opacity = 0.34 + 0.14 * Math.sin(tSec * 2.8);
      for (let mi = 0; mi < moodMotes.length; mi++) {
        const ang = tSec * 1.15 + mi * ((Math.PI * 2) / 3);
        const rad = 0.56 * visualScale;
        const m = moodMotes[mi];
        m.position.set(Math.cos(ang) * rad, Math.sin(tSec * 2.2 + mi * 2.1) * 0.18, Math.sin(ang) * rad);
        m.lookAt(camera.position);
      }
    } else {
      moodMoteGroup.visible = false;
    }

    // 1. Curious Prosoma Gaze (independent head yaw, pitch & adorable Salticidae head-cocking roll!)
    model.headGroup.rotation.y = behavior.headYaw;
    model.headGroup.rotation.z = behavior.headTilt;
    model.headGroup.rotation.x = behavior.headRoll;

    // 2. Living Abdomen Respiration, Dance Fan/Shimmy & Silk-Spinning Sway
    const pulse = 1 + behavior.abdomenPulse;
    model.abdomenGroup.scale.set(pulse, 1 + behavior.abdomenPulse * 0.85, pulse);
    model.abdomenGroup.rotation.y = danceM
      ? danceM.abdomenYaw
      : isSpinning && !reduced
        ? Math.sin(tSec * 11) * 0.18
        : 0;
    model.abdomenGroup.rotation.z = danceM
      ? danceM.abdomenLift + Math.abs(danceM.abdomenYaw) * 0.22
      : isDigging
        ? 0.16
        : isCrouching
          ? 0.14
          : isSpinning && !reduced
            ? -0.08 + Math.cos(tSec * 9) * 0.1
            : Math.sin(behavior.breathePhase) * 0.02;
    model.spinneretGroup.scale.setScalar(isSpinning && !reduced ? 1.15 + Math.sin(tSec * 20) * 0.12 : 1);

    // 3. Articulated Chelicerae (jaws flex gently when eating/attacking/grooming/digging/threatening/drinking)
    for (const c of model.chelicerae) {
      const chew = isThreat
        ? threatM.fangSpread
        : isDrinking && !reduced
          ? Math.sin(tSec * 9 + c.side) * 0.12
          : isDigging && !reduced
            ? Math.sin(tSec * 18 + c.side) * 0.24
            : isEating && !reduced
              ? Math.sin(tSec * 14 + c.side) * 0.18
              : isCrouching && !reduced
                ? 0.1
                : isGrooming && !reduced
                  ? groomM.jawNibble
                  : 0;
      c.group.rotation.x = c.side * chew;
      c.group.rotation.z = (isEating || isDigging || isThreat || isGrooming) && !reduced ? Math.cos(tSec * 16) * 0.09 : 0;
    }

    // 4. Expressive 2-Segment Fuzzy Pedipalp Choreography
    for (const p of model.palps) {
      let yawOff = 0;
      let lift = 0;
      let tipBend = 0;
      if (isSleeping || isHidingNow || isBasking) {
        lift = -0.22;
        tipBend = -0.18;
      } else if (isThreat) {
        lift = 0.42;
        tipBend = 0.34;
        yawOff = p.side * 0.26;
      } else if (isDrinking) {
        const sip = reduced ? 0.3 : drinkM.sip;
        yawOff = -p.side * 0.22;
        lift = -0.28 - sip * 0.12;
        tipBend = -0.24;
      } else if (isDigging) {
        const rake = reduced ? 0 : Math.sin(behavior.digPhase * 15 + (p.side > 0 ? 0 : Math.PI));
        yawOff = -p.side * 0.16;
        lift = -0.22 + rake * 0.24;
        tipBend = -0.28 + rake * 0.22;
      } else if (isDancing || isSpinHappy) {
        const drum = reduced
          ? 0.35
          : danceM
            ? Math.sin(behavior.dancePhase * 18.4 + (p.side > 0 ? 0 : Math.PI))
            : Math.sin(behavior.spinPhase * 13.2 + (p.side > 0 ? 0 : Math.PI));
        yawOff = p.side * (0.2 + drum * 0.08);
        lift = 0.32 + drum * 0.32;
        tipBend = 0.24 + drum * 0.28;
      } else if (isEating) {
        const chew = reduced ? 0 : Math.sin(tSec * 13 + p.side);
        yawOff = -p.side * 0.24;
        lift = -0.1 + chew * 0.12;
        tipBend = -0.2 + chew * 0.14;
      } else if (isJoy) {
        const wave = reduced ? 0.3 : Math.sin(tSec * 16 + (p.side > 0 ? 0 : 1.2));
        lift = 0.35 + wave * 0.25;
        tipBend = 0.25;
      } else if (isGrooming) {
        // Both fuzzy pedipalps actively stroke & clean the raised front tarsus!
        const isMainSide = p.side === groomM.activeSide;
        const rub = reduced ? 0.2 : groomM.palpStroke * (isMainSide ? 1 : -0.65);
        yawOff = -p.side * (isMainSide ? 0.24 : 0.16);
        lift = (isMainSide ? 0.22 : 0.12) + rub * (isMainSide ? 0.3 : 0.18);
        tipBend = (isMainSide ? 0.18 : 0.1) + rub * 0.34;
      } else if (!reduced) {
        const moodMul = isJoyfulMood ? 1.45 : isShyMood ? 0.6 : 1.0;
        const cursorBoost = cursorReaction.palpExcitement || 0;
        const drumFreq = (s.species === 'jumper' ? 5.6 + cursorBoost * 6.8 : 3.2 + cursorBoost * 2.4) * moodMul;
        const drum = Math.sin(tSec * drumFreq + (p.side > 0 ? 0 : Math.PI));
        const amp = (s.species === 'jumper' ? 0.16 + cursorBoost * 0.14 : 0.07 + cursorBoost * 0.05) * moodMul;
        lift = drum * amp + (isJoyfulMood ? 0.08 : 0) + cursorBoost * 0.14;
        tipBend = drum * (0.14 + cursorBoost * 0.14) * moodMul;
        yawOff = p.side * cursorBoost * 0.12;
      }
      p.root.rotation.y = p.baseYaw + yawOff;
      p.root.rotation.z = lift;
      p.tip.rotation.z = tipBend;
    }

    // 5. Terrain-Conforming World-Space 3-Joint Arachnid Leg IK (blended with expressive poses)
    const dampLeg = reduced ? 1 : 1 - Math.exp(-22 * dtSec);
    const bodyLiftActual = model.bodyGroup.position.y;
    const bodyPitchActual = model.bodyGroup.rotation.z;
    const bodyRollActual = model.bodyGroup.rotation.x;

    for (let li = 0; li < model.legs.length; li++) {
      const leg = model.legs[li];
      const expressiveLeg =
        onWebNow ||
        isJumping ||
        isSleeping ||
        isHidingNow ||
        isDancing ||
        isDigging ||
        isDrinking ||
        isBasking ||
        isThreat ||
        isSpinHappy ||
        isStretching ||
        (isGrooming && leg.idx === 0) ||
        (s.species === 'jumper' &&
          !onWebNow &&
          s.clip === 'idle' &&
          behavior.cursorWave > 0.18 &&
          leg.idx === 0 &&
          leg.side === behavior.cursorWaveSide) ||
        (isWrapping && (leg.idx === 0 || leg.idx === 3)) ||
        (isEating && leg.idx === 0) ||
        (isJoy && leg.idx === 0) ||
        (behavior.idleMode === 'pluck' && leg.idx === 0 && leg.side === behavior.groomSide);

      let pose;
      if (expressiveLeg) {
        pose = computeLegPose(model.spec, leg.legSpec, leg.side, leg.idx, behavior, s, reduced);
      } else {
        const foot = footStepper.feet[li];
        _footWorldScratch.x = foot.worldX;
        _footWorldScratch.y = foot.worldY;
        _footWorldScratch.z = foot.worldZ;
        pose = solveWorldFootToLegPose(
          model.spec,
          leg.legSpec,
          leg.side,
          _footWorldScratch,
          pos3,
          spiderYaw,
          bodyPitchActual,
          bodyRollActual,
          bodyLiftActual,
          visualScale
        );
      }
      const goalYaw = leg.baseYaw + pose.yawDelta;
      leg.hip.rotation.y = THREE.MathUtils.lerp(leg.hip.rotation.y, goalYaw, dampLeg);
      leg.femurPivot.rotation.z = THREE.MathUtils.lerp(leg.femurPivot.rotation.z, pose.femurPitch, dampLeg);
      leg.kneePivot.rotation.z = THREE.MathUtils.lerp(leg.kneePivot.rotation.z, pose.kneeBend, dampLeg);
      leg.anklePivot.rotation.z = THREE.MathUtils.lerp(leg.anklePivot.rotation.z, pose.ankleBend, dampLeg);
    }

    // 6. Ground contact shadow conforms to uneven local surface slope & elevation
    model.shadowDisc.visible = !onWebNow;
    if (!onWebNow) {
      const jumpLift = clamp(s.jump / 75, 0, 1);
      const nrm = surfaceNormalAt(pos3.x, pos3.z);
      model.shadowDisc.position.y = floorY - pos3.y + 0.035;
      model.shadowDisc.rotation.set(-Math.PI / 2 + Math.asin(clamp(nrm.z, -0.45, 0.45)), 0, -Math.asin(clamp(nrm.x, -0.45, 0.45)));
      const shScale = visualScale * (1 - jumpLift * 0.34);
      model.shadowDisc.scale.setScalar(shScale);
      model.shadowDisc.material.opacity = 0.54 * (1 - jumpLift * 0.62);
    }
    return visualScale;
  }

  function updatePrey(s, time, reduced) {
    const f = s.food;
    if (!f) {
      prey.root.visible = false;
      tetherLine.visible = false;
      return;
    }
    prey.root.visible = true;
    const tSec = reduced ? 0 : time * 0.001;
    const trapped = ['trapped', 'approach', 'wrap'].includes(f.phase);
    const hop =
      f.phase === 'roam'
        ? f.kind === 'fly'
          ? 0.45 + Math.sin(tSec * 11) * 0.18
          : f.kind === 'cricket'
            ? Math.max(0, Math.sin(tSec * 6)) * 0.34
            : 0
        : 0;
    const wiggle = trapped ? Math.sin(tSec * 24) * 0.05 : 0;

    const p3 = simToWorld3D(f.x, f.y, 0, s.species);
    prey.root.position.set(p3.x + wiggle, p3.y + hop, p3.z);
    prey.body.rotation.y = (f.direction || 1) >= 0 ? 0 : Math.PI;

    // Distinct 3D insect styling
    if (f.kind === 'fly') {
      prey.bodyMat.color.setHex(0x3a4a5c);
      prey.bodyMat.metalness = 0.25;
      prey.bodyMat.roughness = 0.28;
      prey.wingL.visible = prey.wingR.visible = true;
      const flap = Math.sin(tSec * 48) * 0.65;
      prey.wingL.rotation.x = 0.45 + flap;
      prey.wingR.rotation.x = -0.45 - flap;
    } else if (f.kind === 'cricket') {
      prey.bodyMat.color.setHex(0x6d8f44);
      prey.bodyMat.metalness = 0.05;
      prey.bodyMat.roughness = 0.52;
      prey.wingL.visible = prey.wingR.visible = false;
    } else if (f.kind === 'worm') {
      prey.bodyMat.color.setHex(0xd4a45a);
      prey.bodyMat.metalness = 0.02;
      prey.bodyMat.roughness = 0.62;
      prey.wingL.visible = prey.wingR.visible = false;
      prey.torso.scale.set(1.45, 0.72, 0.72);
    } else {
      prey.bodyMat.color.setHex(0x38664e);
      prey.bodyMat.metalness = 0.35;
      prey.bodyMat.roughness = 0.18;
      prey.wingL.visible = prey.wingR.visible = false;
    }
    if (f.kind !== 'worm') prey.torso.scale.set(1, 1, 1);

    const alpha = f.phase === 'eat' ? clamp(1 - f.elapsed / 2200, 0.2, 1) : 1;
    prey.body.scale.setScalar(0.85 + alpha * 0.25);

    if (f.wrap > 0.02) {
      prey.cocoon.visible = true;
      prey.cocoon.scale.set(1.35 * f.wrap, 0.9 * f.wrap, 0.95 * f.wrap);
    } else {
      prey.cocoon.visible = false;
    }

    const onWebNow = s.species === 'weaver' && f.y < 485;
    prey.shadowDisc.visible = !onWebNow;
    if (!onWebNow) {
      prey.shadowDisc.position.y = -hop + 0.025;
      prey.shadowDisc.material.opacity = 0.45 * clamp(1 - hop * 1.2, 0.2, 1);
    }

    if (f.phase === 'wrap') {
      const sp = spiders[s.species].root.position;
      tetherPositions[0] = sp.x;
      tetherPositions[1] = sp.y + 0.42;
      tetherPositions[2] = sp.z;
      tetherPositions[3] = p3.x + Math.sin(tSec * 16) * 0.22;
      tetherPositions[4] = p3.y + 0.24 + Math.cos(tSec * 16) * 0.14;
      tetherPositions[5] = p3.z;
      tetherGeo.attributes.position.needsUpdate = true;
      tetherLine.visible = true;
    } else {
      tetherLine.visible = false;
    }
  }

  function updateWebs(s, time, reduced) {
    const showOrb = s.species === 'weaver' && s.web > 0.01;
    webs.orbGroup.visible = showOrb;
    if (showOrb) {
      const shake =
        s.food && ['trapped', 'approach'].includes(s.food.phase) && !reduced
          ? Math.sin(time / 38) * 0.055
          : 0;
      webs.orbGroup.scale.setScalar(0.58 + 0.42 * clamp(s.web, 0, 1));
      webs.orbGroup.position.z = WORLD.webZ + shake;
      webs.orbMat.opacity = 0.42 + 0.46 * clamp(s.web, 0, 1);
    }
    const showFunnel = s.species === 'funnel' && s.web > 0.01;
    webs.funnelGroup.visible = showFunnel;
    if (showFunnel) {
      webs.funnelShellMat.opacity = 0.78 * s.web;
      webs.carpetMat.opacity = 0.72 * s.web;
    }
  }

  function updateEnvironmentMotion(time, reduced) {
    const tSec = reduced ? 0 : time * 0.001;
    // Gentle breeze sway on instanced 3D ferns
    if (!reduced) {
      for (let i = 0; i < env.fernData.length; i++) {
        const fd = env.fernData[i];
        _dummy.position.set(fd.x, fd.y, fd.z);
        _dummy.rotation.set(
          fd.rotX + Math.sin(tSec * 1.15 + fd.phase) * 0.045,
          fd.rotY,
          Math.cos(tSec * 0.9 + fd.phase) * 0.03
        );
        _dummy.scale.setScalar(fd.scale);
        _dummy.updateMatrix();
        env.ferns.setMatrixAt(i, _dummy.matrix);
      }
      env.ferns.instanceMatrix.needsUpdate = true;
    }

    // 3D drifting fireflies throughout the glass enclosure
    const posAttr = fireflies.geo.attributes.position;
    for (let i = 0; i < fireflies.count; i++) {
      const sx = fireflies.seeds[i * 3];
      const sy = fireflies.seeds[i * 3 + 1];
      const sz = fireflies.seeds[i * 3 + 2];
      if (reduced) {
        posAttr.setXYZ(i, sx, sy, sz);
      } else {
        posAttr.setXYZ(
          i,
          sx + Math.sin(tSec * 0.45 + i * 1.7) * 0.55,
          sy + Math.cos(tSec * 0.6 + i * 1.3) * 0.28,
          sz + Math.sin(tSec * 0.38 + i * 2.1) * 0.48
        );
      }
    }
    posAttr.needsUpdate = true;

    // Cozy subtle lantern flicker + water dish shimmer + prop lantern pulse
    const pal = getBiome3DPalette(activeBiomeKey.split(':')[0], currentLighting);
    const flicker = reduced ? 1 : 0.93 + 0.07 * Math.sin(tSec * 5.2) + 0.03 * Math.sin(tSec * 13);
    house.lanternLight.intensity = pal.lanternIntensity * flicker;
    if (customDecor.propLanternLight) {
      customDecor.propLanternLight.intensity = (currentLighting === 'night' ? 2.4 : 1.1) * flicker;
    }
    if (customDecor.waterRipple) {
      const rip = reduced ? 0.5 : (tSec * 0.55) % 1;
      customDecor.waterRipple.scale.setScalar(0.55 + rip * 1.45);
      customDecor.waterRippleMat.opacity = (1 - rip) * 0.42;
    }
  }

  function updateInteractivePlants(dtSec, time, reduced) {
    stepInteractivePlants(plantState, dtSec, reduced);
    const tSec = reduced ? 0 : time * 0.001;
    const isNight = currentLighting === 'night';

    for (const [id, meshObj] of Object.entries(interactivePlants.plantsById)) {
      const st = plantState.plants[id];
      const spec = meshObj.spec;
      if (!st || !spec) continue;

      // 1. Smooth botanical color & emissive crossfade (zero GC allocations)
      const prevPal = spec.palettes[st.prevColorIdx] || spec.palettes[0];
      const curPal = spec.palettes[st.colorIdx] || spec.palettes[0];
      const blend = st.colorBlend;

      _plantColA.setHex(prevPal.leafHex);
      _plantColB.setHex(curPal.leafHex);
      meshObj.leafMat.color.copy(_plantColA).lerp(_plantColB, blend);

      _plantEmisA.setHex(prevPal.emissiveHex);
      _plantEmisB.setHex(curPal.emissiveHex);
      meshObj.leafMat.emissive.copy(_plantEmisA).lerp(_plantEmisB, blend);

      _plantAccA.setHex(prevPal.accentHex);
      _plantAccB.setHex(curPal.accentHex);
      meshObj.accentMat.color.copy(_plantAccA).lerp(_plantAccB, blend);
      meshObj.accentMat.emissive.copy(meshObj.leafMat.emissive);

      const baseEmis = spec.kind === 'chroma' ? (isNight ? 0.56 : 0.22) : (isNight ? 0.1 : 0.02);
      const hoverBoost = st.hover * (spec.kind === 'chroma' ? 0.24 : 0.1);
      const pulseBoost = st.glowPulse * (spec.kind === 'chroma' ? 0.56 : 0.22);
      meshObj.leafMat.emissiveIntensity = baseEmis + hoverBoost + pulseBoost;
      meshObj.accentMat.emissiveIntensity = baseEmis * 1.2 + hoverBoost + pulseBoost * 0.9;

      // 2. Stem sway, shy droop, and spring bounce
      const hoverPerk = -st.hover * 0.08;
      for (let i = 0; i < meshObj.stemPivots.length; i++) {
        const sp = meshObj.stemPivots[i];
        const breeze = reduced ? 0 : Math.sin(tSec * 1.45 + sp.azimuth + i) * 0.035;
        const droop = spec.kind === 'mimosa' ? st.fold * 0.44 : spec.kind === 'hybrid' ? st.fold * 0.18 : 0;
        const springKick = st.springPos * (spec.kind === 'chroma' ? -0.22 : 0.28);
        sp.pivot.rotation.x = sp.basePitch + droop + springKick + hoverPerk + breeze;
        sp.pivot.rotation.z = reduced ? 0 : Math.cos(tSec * 1.15 + sp.azimuth) * 0.025 + st.springPos * 0.08 * (i % 2 === 0 ? 1 : -1);
      }

      // 3. Articulated leaflet folding (Mimosa pinnate snap-shut & Oxalis clover umbrella fold)
      if (meshObj.leaflets.length) {
        for (let i = 0; i < meshObj.leaflets.length; i++) {
          const lf = meshObj.leaflets[i];
          if (lf.isClover) {
            const foldAng = -st.fold * 1.08;
            const flutter = reduced ? 0 : st.hover * Math.sin(tSec * 8 + lf.idx * 2.1) * 0.04;
            lf.pivot.rotation.x = -0.14 + foldAng - st.springPos * 0.18 + flutter;
          } else {
            // Cascading thigmonastic close from base pair to tip pair
            const pairFold = clamp(st.fold * 1.18 - lf.idx * 0.035 * (1 - st.fold), 0, 1);
            const hoverFlutter = reduced ? 0 : st.hover * Math.sin(tSec * 9.5 + lf.idx) * 0.06;
            lf.pivot.rotation.z = lf.baseRoll + pairFold * 1.22 + hoverFlutter;
            lf.pivot.rotation.y = lf.baseYaw + pairFold * 0.56;
          }
        }
      }

      // 4. Sculpted bellflower petal opening & radiant dew halo
      if (meshObj.petals.length) {
        const flare = st.glowPulse * 0.26 + st.springPos * 0.34 + st.hover * 0.12;
        for (let i = 0; i < meshObj.petals.length; i++) {
          const pt = meshObj.petals[i];
          const breathe = reduced ? 0 : Math.sin(tSec * 2.1 + pt.idx) * 0.03;
          pt.pivot.rotation.x = pt.baseTilt + flare + breathe;
        }
      }

      if (meshObj.glowHalo && meshObj.glowHaloMat) {
        meshObj.glowHalo.lookAt(camera.position);
        meshObj.glowHaloMat.color.copy(meshObj.leafMat.emissive);
        const haloAlpha = (isNight ? 0.34 : 0.16) + st.glowPulse * 0.32 + st.hover * 0.12;
        meshObj.glowHaloMat.opacity = clamp(haloAlpha, 0.06, 0.56);
        meshObj.glowHalo.scale.setScalar(0.86 + st.glowPulse * 0.38 + st.hover * 0.1);
      }
    }
  }

  function applyCloseupFramingForSpecies(species, isMacro = false) {
    lastCloseupSpecies = `${species}:${isMacro ? 'm' : 'c'}`;
    if (isMacro) {
      camTarget.azimuth = species === 'weaver' ? 0.12 : 0.22;
      camTarget.polar = species === 'weaver' ? 1.42 : 1.28;
      camTarget.distance = species === 'weaver' ? 4.4 : 3.7;
      return;
    }
    if (species === 'weaver') {
      camTarget.azimuth = 0.14;
      camTarget.polar = 1.40;
      camTarget.distance = 6.9;
    } else if (species === 'funnel') {
      camTarget.azimuth = 0.54;
      camTarget.polar = 1.18;
      camTarget.distance = 5.9;
    } else {
      camTarget.azimuth = 0.34;
      camTarget.polar = 1.24;
      camTarget.distance = 5.6;
    }
  }

  function updateCamera(dt, reduced) {
    const isMacro = activePreset === 'macro';
    if ((activePreset === 'closeup' || isMacro) && spiders[activeSpecies]) {
      const expectKey = `${activeSpecies}:${isMacro ? 'm' : 'c'}`;
      if (lastCloseupSpecies !== expectKey) {
        applyCloseupFramingForSpecies(activeSpecies, isMacro);
      }
      const spPos = spiders[activeSpecies].root.position;
      camTarget.targetX = spPos.x;
      camTarget.targetY = activeSpecies === 'weaver' && spPos.y > 1.2 ? spPos.y + 0.04 : spPos.y + (isMacro ? 0.38 : 0.34);
      camTarget.targetZ = spPos.z;
    } else {
      lastCloseupSpecies = '';
      camTarget.targetX = 0;
      camTarget.targetZ = -0.2;
    }

    const k = reduced ? 1 : 1 - Math.exp(-7.5 * (dt / 1000));
    camCurrent.azimuth += (camTarget.azimuth - camCurrent.azimuth) * k;
    camCurrent.polar += (camTarget.polar - camCurrent.polar) * k;
    camCurrent.distance += (camTarget.distance - camCurrent.distance) * k;
    camCurrent.targetX += (camTarget.targetX - camCurrent.targetX) * k;
    camCurrent.targetY += (camTarget.targetY - camCurrent.targetY) * k;
    camCurrent.targetZ += (camTarget.targetZ - camCurrent.targetZ) * k;

    smoothLook.x += ((reduced ? 0 : lookBias.x) - smoothLook.x) * k;
    smoothLook.y += ((reduced ? 0 : lookBias.y) - smoothLook.y) * k;

    const az = camCurrent.azimuth + smoothLook.x * 0.09;
    const pol = clamp(camCurrent.polar + smoothLook.y * 0.05, 0.48, 1.46);
    const r = camCurrent.distance;

    const cx = camCurrent.targetX + Math.sin(pol) * Math.sin(az) * r;
    const cy = camCurrent.targetY + Math.cos(pol) * r;
    const cz = camCurrent.targetZ + Math.sin(pol) * Math.cos(az) * r;
    camera.position.set(cx, Math.max(0.62, cy), cz);
    camera.lookAt(camCurrent.targetX, camCurrent.targetY, camCurrent.targetZ);
  }

  function raycastAt(clientX, clientY, species, placing) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, camera);

    if (lastMiniGameActive && miniFirefly.root.visible) {
      const fHits = _raycaster.intersectObjects([miniFirefly.hitProxy], false);
      if (fHits.length) return {kind: 'firefly', point: fHits[0].point};
    }

    if (placing) {
      const targets = species === 'weaver' ? [webs.webHitPlane, env.terrain] : [env.terrain];
      const hits = _raycaster.intersectObjects(targets, false);
      if (!hits.length) return null;
      const pt = hits[0].point;
      const isWeb = hits[0].object === webs.webHitPlane;
      const sim = worldToSim2D(pt.x, isWeb ? pt.y : 0.2, pt.z, species);
      return {kind: isWeb ? 'web' : 'terrain', point: pt, sim: preyPosition(species, sim.x, sim.y)};
    }

    const activeSpider = spiders[species];
    const targets = [activeSpider.hitProxy, house.hitProxy, ...interactivePlants.hitProxies, env.terrain];
    const hits = _raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    const hit = hits[0];
    if (hit.object.userData.kind === 'spider') return {kind: 'spider', point: hit.point};
    if (hit.object.userData.kind === 'house') return {kind: 'house', point: hit.point};
    if (hit.object.userData.kind === 'plant') {
      return {kind: 'plant', plantId: hit.object.userData.plantId, point: hit.point};
    }
    const sim = worldToSim2D(hit.point.x, 0.2, hit.point.z, species);
    return {kind: 'terrain', point: hit.point, sim};
  }

  function hoverAt(clientX, clientY, placing) {
    if (placing || clientX == null || clientY == null) {
      setPlantHover(plantState, null);
      canvas.style.cursor = '';
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObjects(interactivePlants.hitProxies, false);
    const plantId = hits.length ? hits[0].object.userData.plantId : null;
    setPlantHover(plantState, plantId);
    canvas.style.cursor = plantId ? 'pointer' : '';
    return plantId;
  }

  function touchPlant(plantId) {
    const res = triggerPlantTouch(plantState, plantId);
    if (res) {
      // Curious spider glances toward the rustling/glowing plant!
      cursorState.active = true;
      cursorState.worldX = res.x;
      cursorState.worldY = 0.95;
      cursorState.worldZ = res.z;
      cursorState.speed = 3.2;
      cursorState.lastAt = performance.now();
    }
    return res;
  }

  function updateReticle(clientX, clientY, species, placing) {
    if (!placing || clientX == null || clientY == null) {
      reticle.visible = false;
      return;
    }
    const hit = raycastAt(clientX, clientY, species, true);
    if (!hit) {
      reticle.visible = false;
      return;
    }
    reticle.visible = true;
    if (hit.kind === 'web') {
      reticle.position.set(hit.point.x, hit.point.y, hit.point.z + 0.05);
      reticle.rotation.set(0, 0, 0);
    } else {
      reticle.position.set(hit.point.x, surfaceHeightAt(hit.point.x, hit.point.z) + 0.06, hit.point.z);
      reticle.rotation.set(-Math.PI / 2, 0, 0);
    }
  }

  function projectSpiderOverlay(s) {
    const sp = spiders[s.species]?.root;
    if (!sp) return null;
    _vec3.copy(sp.position);
    _vec3.y += 1.25 * (0.72 + clamp(s.scale, 0.55, 1.3) * 0.42);
    _vec3.project(camera);
    if (_vec3.z > 1) return null;
    return {
      xPct: (_vec3.x * 0.5 + 0.5) * 100,
      yPct: (-_vec3.y * 0.5 + 0.5) * 100
    };
  }

  function setCameraPreset(name) {
    activePreset = CAMERA_PRESETS[name] ? name : 'overview';
    if (activePreset === 'closeup' || activePreset === 'macro') {
      applyCloseupFramingForSpecies(activeSpecies, activePreset === 'macro');
      return;
    }
    const preset = CAMERA_PRESETS[activePreset];
    camTarget.azimuth = preset.azimuth;
    camTarget.polar = preset.polar;
    camTarget.distance = preset.distance;
    camTarget.targetY = preset.targetY;
  }

  function orbitBy(dAzimuth, dPolar) {
    const clamped = clampCameraAngles(camTarget.azimuth + dAzimuth, camTarget.polar + dPolar, camTarget.distance);
    camTarget.azimuth = clamped.azimuth;
    camTarget.polar = clamped.polar;
  }

  function zoomBy(dDist) {
    const clamped = clampCameraAngles(camTarget.azimuth, camTarget.polar, camTarget.distance + dDist);
    camTarget.distance = clamped.distance;
  }

  function setLookBias(nx, ny) {
    const cx = clamp(nx, 0, 1);
    const cy = clamp(ny, 0, 1);
    lookBias.x = clamp((cx - 0.5) * 2, -1, 1);
    lookBias.y = clamp((cy - 0.5) * 2, -1, 1);

    // Project cursor cleanly into 3D vivarium space (zero allocations) for authentic spider eye/body tracking
    _ndc.x = cx * 2 - 1;
    _ndc.y = -(cy * 2 - 1);
    _raycaster.setFromCamera(_ndc, camera);
    let nextX = lookBias.x * 4.4;
    let nextZ = lookBias.y * 2.4;
    if (_raycaster.ray.intersectPlane(_cursorPlane, _cursorHit)) {
      nextX = clamp(_cursorHit.x, -5.6, 5.6);
      nextZ = clamp(_cursorHit.z, -3.2, 3.2);
    }
    const nextY = clamp(0.28 + (1 - cy) * 2.6, 0.28, 2.95);
    const now = performance.now();
    const dtMove = cursorState.lastAt > 0 ? clamp((now - cursorState.lastAt) / 1000, 0.008, 0.25) : 0.016;
    if (cursorState.active) {
      const dist = Math.hypot(nextX - cursorState.worldX, nextY - cursorState.worldY, nextZ - cursorState.worldZ);
      const instSpeed = clamp(dist / dtMove, 0, 24);
      cursorState.speed = cursorState.speed * 0.45 + instSpeed * 0.55;
    } else {
      cursorState.speed = 2.2;
    }
    cursorState.active = true;
    cursorState.nx = cx;
    cursorState.ny = cy;
    cursorState.worldX = nextX;
    cursorState.worldY = nextY;
    cursorState.worldZ = nextZ;
    cursorState.lastAt = now;
  }

  function clearLookBias() {
    lookBias.x = 0;
    lookBias.y = 0;
    cursorState.active = false;
    cursorState.speed = 0;
    cursorState.lastAt = 0;
    setPlantHover(plantState, null);
    canvas.style.cursor = '';
  }

  function afterDraw(cb, setTimerId) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      setTimerId(window.setTimeout(cb, 80));
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (lost) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        setTimerId(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimerId(window.setTimeout(cb, 80));
      }
    };
    setTimerId(window.setTimeout(poll, 5));
  }

  function triggerMistFx() {
    spawnMistShower(mistSys, 44);
  }

  function draw(s, pet, dt, time, reduced, placing) {
    if (lost) return null;
    const dtSec = clamp(dt / 1000, 0.004, 0.085);
    const tSec = reduced ? 0 : time * 0.001;
    applyBiome(pet.biome, pet.lighting);
    applyDecor(pet.decor, pet.biome, pet.lighting);
    activeSpecies = s.species || 'jumper';

    // Detect fresh mist spray from store state & launch 3D water droplet shower!
    const mistAt = Number(pet?.lastMistAt || 0);
    if (lastSeenMistAt < 0) {
      lastSeenMistAt = mistAt;
    } else if (mistAt > lastSeenMistAt) {
      lastSeenMistAt = mistAt;
      spawnMistShower(mistSys, 44);
    }
    updateMistMesh(dtSec, reduced);

    // Update 3D heat lamp & 3D organic litter specks
    heatLamp.setActive(!!pet?.lampOn, tSec);
    litter3D.mesh.count = clamp(Number(pet?.litterCount || 0), 0, litter3D.maxCount);

    // Update interactive Firefly Chase mini-game target orb
    lastMiniGameActive = !!s.minigame?.active;
    miniFirefly.root.visible = lastMiniGameActive;
    if (lastMiniGameActive) {
      const bobX = reduced ? 0 : Math.sin(tSec * 2.8) * 0.42;
      const bobY = reduced ? 0 : Math.cos(tSec * 3.6) * 0.24;
      const bobZ = reduced ? 0 : Math.sin(tSec * 2.1 + 1.2) * 0.36;
      miniFirefly.root.position.set(
        s.minigame.targetX + bobX,
        s.minigame.targetY + bobY,
        s.minigame.targetZ + bobZ
      );
      const flap = reduced ? 0.3 : Math.sin(tSec * 36) * 0.65;
      miniFirefly.wingL.rotation.z = flap;
      miniFirefly.wingR.rotation.z = -flap;
      miniFirefly.halo.lookAt(camera.position);
      const pulse = reduced ? 1 : 0.92 + Math.sin(tSec * 8) * 0.14;
      miniFirefly.halo.scale.setScalar(pulse);
    }

    for (const key of Object.keys(spiders)) {
      spiders[key].root.visible = key === activeSpecies;
    }
    const visualScale = updateSpiderAnimation(spiders[activeSpecies], s, pet, dt, time, reduced);
    updatePrey(s, time, reduced);
    updateWebs(s, time, reduced);
    updateEnvironmentMotion(time, reduced);
    updateInteractivePlants(dtSec, time, reduced);
    updateCamera(dt, reduced);
    if (!placing) reticle.visible = false;

    renderer.render(scene, camera);
    const pSummary = getInteractivePlantsSummary(plantState);
    canvas.dataset.phase = s.food?.phase || (s.hiding ? 'hiding' : s.mode);
    canvas.dataset.clip = s.clip || 'idle';
    canvas.dataset.species = activeSpecies;
    canvas.dataset.shelter = activeDecor.shelter;
    canvas.dataset.substrate = activeDecor.substrate;
    canvas.dataset.morph = activeDecor.morph;
    canvas.dataset.frame = activeDecor.frame;
    canvas.dataset.lamp = pet?.lampOn ? '1' : '0';
    canvas.dataset.mist = String(mistSys.activeCount);
    canvas.dataset.litter = String(litter3D.mesh.count);
    canvas.dataset.minigame = lastMiniGameActive ? '1' : '0';
    canvas.dataset.molts = String(Number.isSafeInteger(pet?.molts) ? pet.molts : 0);
    canvas.dataset.scale = visualScale.toFixed(3);
    canvas.dataset.molting = moltState.active ? '1' : '0';
    canvas.dataset.moltPhase = moltState.phase;
    canvas.dataset.moltOpacity = moltState.lastOpacity.toFixed(2);
    canvas.dataset.moltDust = String(moltDust.activeCount);
    canvas.dataset.digDirt = String(digDirt.activeCount);
    canvas.dataset.exuvium = moltState.exuviumActive ? '1' : '0';
    canvas.dataset.mood = pet?.moodState || 'calm';
    canvas.dataset.moodScore = String(Number.isFinite(pet?.moodScore) ? pet.moodScore : 60);
    canvas.dataset.hiding = s.hiding ? '1' : '0';
    canvas.dataset.trailCount = '0';
    canvas.dataset.vitality = lastVitality.vitality.toFixed(2);
    canvas.dataset.vitalityTier = lastVitality.tier;
    canvas.dataset.hunger = String(lastVitality.hunger);
    canvas.dataset.grooming = lastGrooming ? '1' : '0';
    canvas.dataset.cursorTrack = lastCursorReaction.tracking ? '1' : '0';
    canvas.dataset.cursorAttention = lastCursorReaction.attention.toFixed(2);
    canvas.dataset.cursorWave = lastCursorReaction.frontLegWave.toFixed(2);
    canvas.dataset.plantTouches = String(pSummary.totalTouches);
    canvas.dataset.plantsFolded = String(pSummary.foldedCount);
    canvas.dataset.plantHover = pSummary.hoveredId;
    canvas.dataset.plantLast = pSummary.lastTouchedId;
    canvas.dataset.plantColors = pSummary.colorIndices.join(',');
    return projectSpiderOverlay(s);
  }

  function dispose() {
    resizeObserver.disconnect();
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          if (m.bumpMap) m.bumpMap.dispose();
          m.dispose();
        }
      }
    });
    envTarget.dispose();
    backdropTex.dispose();
    mossTex.map.dispose();
    mossTex.bumpMap.dispose();
    barkTex.map.dispose();
    barkTex.bumpMap.dispose();
    glowTex.dispose();
    shadowTex.dispose();
    soilTex.dispose();
    for (const sp of Object.values(spiders)) {
      if (!sp.textures) continue;
      for (const [k, tex] of Object.entries(sp.textures)) {
        if (k !== 'pal' && tex && typeof tex.dispose === 'function') tex.dispose();
      }
    }
    renderer.dispose();
    if (canvas.parentNode === mountEl) mountEl.removeChild(canvas);
  }

  return {
    canvas,
    isSoftwareGl,
    draw,
    afterDraw,
    raycastAt,
    hoverAt,
    touchPlant,
    updateReticle,
    setCameraPreset,
    orbitBy,
    zoomBy,
    setLookBias,
    clearLookBias,
    triggerMistFx,
    dispose
  };
}

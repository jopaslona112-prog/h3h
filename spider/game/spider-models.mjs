import * as THREE from '../../cosmic/vendor/three.module.js';
import {getLegSpecs} from './spider-rig.mjs';

function makeSeededRandom(seed = 8081) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const MORPH_PALETTES = {
  classic: {
    jumper: {
      base: '#191413', dorsal0: '#ec7c3c', dorsal1: '#bf4c20', dorsal2: '#4e2418',
      mark: '#f7ecda', band: '#efe0c8', furHi: 'rgba(255,226,188,0.28)', furMid: 'rgba(220,104,46,0.24)',
      carBase: '#161212', brow0: '#cd632d', brow1: '#6c331b', cheek: 'rgba(228,208,180,0.44)',
      legBands: ['#241d1b', '#8c6244', '#1f1817', '#b89472', '#261e1c', '#181312'],
      chelHex: 0x107a60, chelEmissive: 0x063a2c, sheenHex: 0xe8b48a, setaeHex: 0xd9c2a6,
      palpBaseHex: 0x3b2d26, palpTipHex: 0xcab395, irisHex: 0x185c4e
    },
    weaver: {
      base0: '#e89b44', base1: '#ae5a22', base2: '#5a2910',
      fleckA: 'rgba(248,188,108,0.28)', fleckB: 'rgba(64,26,10,0.3)',
      folium: 'rgba(54,20,7,0.74)', cross: '#fff9ea', crossStroke: '#56230a',
      car0: '#c47434', car1: '#783c18', car2: '#3c1b0a',
      legBands: ['#4a220c', '#c98642', '#3f1c09', '#b87232', '#3a1a09', '#240f05'],
      chelHex: 0x451e0c, chelEmissive: 0x000000, sheenHex: 0xb8a894, setaeHex: 0x522a14,
      irisHex: 0x542c12
    },
    funnel: {
      base: '#2b2320', stripe: 'rgba(154,126,96,0.6)', chevron: '#cebba0', spot: '#17110f',
      carBase: '#7d6650', carDark: '#241b17', carMid: '#c4aa8a',
      legBands: ['#2c231e', '#866f58', '#29201c', '#745e4a', '#241c18', '#1a1412'],
      chelHex: 0x241a18, chelEmissive: 0x000000, sheenHex: 0xb8a894, setaeHex: 0x5c4e43,
      irisHex: 0x3b2c22
    }
  },
  amber: {
    jumper: {
      base: '#22160c', dorsal0: '#ffb240', dorsal1: '#d96e1c', dorsal2: '#6b3210',
      mark: '#fff3d2', band: '#ffe6b0', furHi: 'rgba(255,236,174,0.32)', furMid: 'rgba(242,146,42,0.28)',
      carBase: '#20140b', brow0: '#f59c2e', brow1: '#8d4614', cheek: 'rgba(255,222,164,0.52)',
      legBands: ['#2e1d10', '#d48d3c', '#26180d', '#f0be72', '#332012', '#1d120a'],
      chelHex: 0xb87616, chelEmissive: 0x4f2c04, sheenHex: 0xffd088, setaeHex: 0xf2cf92,
      palpBaseHex: 0x4c3018, palpTipHex: 0xf0d29c, irisHex: 0x7c480a
    },
    weaver: {
      base0: '#ffc456', base1: '#d67824', base2: '#78340e',
      fleckA: 'rgba(255,224,132,0.34)', fleckB: 'rgba(92,38,10,0.28)',
      folium: 'rgba(84,32,8,0.72)', cross: '#fffbe8', crossStroke: '#722c08',
      car0: '#e89638', car1: '#9c4e18', car2: '#4c2008',
      legBands: ['#5c280a', '#eba446', '#4c2008', '#d68a32', '#441d08', '#2a1205'],
      chelHex: 0x6b2f0e, chelEmissive: 0x1a0b02, sheenHex: 0xf2c986, setaeHex: 0x784018,
      irisHex: 0x824410
    },
    funnel: {
      base: '#342417', stripe: 'rgba(218,162,92,0.68)', chevron: '#f0cf98', spot: '#1f140c',
      carBase: '#a87d4b', carDark: '#362213', carMid: '#e8c488',
      legBands: ['#3c2716', '#ba8a52', '#332113', '#a37644', '#2e1e12', '#1e140c'],
      chelHex: 0x3b2414, chelEmissive: 0x0e0702, sheenHex: 0xdfb982, setaeHex: 0x8c6942,
      irisHex: 0x6b451c
    }
  },
  royal: {
    jumper: {
      base: '#121220', dorsal0: '#7f58e8', dorsal1: '#432d9c', dorsal2: '#1d1946',
      mark: '#d8f8ff', band: '#a6e8f2', furHi: 'rgba(190,238,255,0.32)', furMid: 'rgba(136,96,238,0.26)',
      carBase: '#111120', brow0: '#6446cc', brow1: '#2e2268', cheek: 'rgba(156,226,238,0.46)',
      legBands: ['#18172b', '#4d5c9e', '#141326', '#76c2d6', '#1c1b33', '#10101e'],
      chelHex: 0x4c28b8, chelEmissive: 0x220f68, sheenHex: 0x9ec6ff, setaeHex: 0xb2c8e8,
      palpBaseHex: 0x222042, palpTipHex: 0x9cd2e6, irisHex: 0x3866c4
    },
    weaver: {
      base0: '#6e64c8', base1: '#3c3186', base2: '#1b1644',
      fleckA: 'rgba(164,196,255,0.3)', fleckB: 'rgba(24,18,56,0.34)',
      folium: 'rgba(22,14,52,0.76)', cross: '#e8f6ff', crossStroke: '#241b58',
      car0: '#584eaa', car1: '#31296c', car2: '#161238',
      legBands: ['#211a48', '#6862b8', '#1b153c', '#5898b8', '#1a153a', '#110d26'],
      chelHex: 0x2d2464, chelEmissive: 0x0e0a2e, sheenHex: 0xa4b8f0, setaeHex: 0x646ea8,
      irisHex: 0x4252b0
    },
    funnel: {
      base: '#1a1c2a', stripe: 'rgba(116,138,196,0.6)', chevron: '#b8d0f2', spot: '#0e101c',
      carBase: '#4b557a', carDark: '#161829', carMid: '#96b2e4',
      legBands: ['#1b1e30', '#546492', '#171a2b', '#48708c', '#151826', '#0e101a'],
      chelHex: 0x1e2444, chelEmissive: 0x0a1026, sheenHex: 0x98b4e4, setaeHex: 0x6a7ca6,
      irisHex: 0x32589c
    }
  },
  frost: {
    jumper: {
      base: '#202832', dorsal0: '#b6d8ea', dorsal1: '#6e98b6', dorsal2: '#334c62',
      mark: '#f6fcff', band: '#e4f4fc', furHi: 'rgba(240,250,255,0.36)', furMid: 'rgba(148,202,228,0.26)',
      carBase: '#1d2630', brow0: '#8cc0dc', brow1: '#446884', cheek: 'rgba(228,244,252,0.56)',
      legBands: ['#293440', '#96b8cc', '#222c36', '#d6ebf6', '#2a3642', '#1b222a'],
      chelHex: 0x2a9db8, chelEmissive: 0x0e4c62, sheenHex: 0xd8f0ff, setaeHex: 0xdcebf4,
      palpBaseHex: 0x3c4d5c, palpTipHex: 0xe2f2fa, irisHex: 0x2c8ca8
    },
    weaver: {
      base0: '#cde4f2', base1: '#7fa4be', base2: '#3c566c',
      fleckA: 'rgba(244,252,255,0.36)', fleckB: 'rgba(42,64,82,0.3)',
      folium: 'rgba(34,54,72,0.7)', cross: '#ffffff', crossStroke: '#324e66',
      car0: '#9cc2da', car1: '#5a7e98', car2: '#2d4456',
      legBands: ['#354a5c', '#a8cce0', '#2b3d4c', '#8cb4ca', '#293a48', '#1c2832'],
      chelHex: 0x385468, chelEmissive: 0x0c2432, sheenHex: 0xe0f2ff, setaeHex: 0xaac4d6,
      irisHex: 0x3a7c9c
    },
    funnel: {
      base: '#27313b', stripe: 'rgba(176,204,224,0.62)', chevron: '#e4f2fa', spot: '#171e26',
      carBase: '#7892a8', carDark: '#232e38', carMid: '#cfe4f2',
      legBands: ['#2a3642', '#8aa8be', '#242f3a', '#7c9ab0', '#212b35', '#171e26'],
      chelHex: 0x2c4252, chelEmissive: 0x0a1c28, sheenHex: 0xcce4f4, setaeHex: 0x9eb6c8,
      irisHex: 0x347090
    }
  }
};

function getMorphPalette(species, morph = 'classic') {
  const family = MORPH_PALETTES[morph] || MORPH_PALETTES.classic;
  return family[species] || family.jumper;
}

/**
 * Generates high-detail 512x512 procedural PBR albedo + micro-hair bump textures for
 * abdomen, carapace, and banded legs for each biological spider species & color morph.
 */
function createSpiderPBRTextures(species, maxAniso = 4, morph = 'classic') {
  const rand = makeSeededRandom(species === 'jumper' ? 1041 : species === 'weaver' ? 2083 : 3097);
  const pal = getMorphPalette(species, morph);
  const S = 512;

  // 1. Abdomen albedo + directional micro-setae bump (512x512)
  const abdCol = document.createElement('canvas');
  abdCol.width = S; abdCol.height = S;
  const ac = abdCol.getContext('2d');
  const abdBmp = document.createElement('canvas');
  abdBmp.width = S; abdBmp.height = S;
  const ab = abdBmp.getContext('2d');
  ab.fillStyle = '#787878';
  ab.fillRect(0, 0, S, S);
  ac.save(); ac.scale(2, 2);
  ab.save(); ab.scale(2, 2);

  if (species === 'jumper') {
    ac.fillStyle = pal.base;
    ac.fillRect(0, 0, 256, 256);
    const dorsal = ac.createRadialGradient(128, 122, 16, 128, 122, 110);
    dorsal.addColorStop(0, pal.dorsal0);
    dorsal.addColorStop(0.45, pal.dorsal1);
    dorsal.addColorStop(0.74, pal.dorsal2);
    dorsal.addColorStop(1, pal.base);
    ac.fillStyle = dorsal;
    ac.fillRect(0, 0, 256, 256);

    // Pale anterior basal crescent band (classic Salticidae marking)
    ac.strokeStyle = pal.band;
    ac.lineWidth = 11.5;
    ac.lineCap = 'round';
    ac.beginPath();
    ac.arc(128, 118, 86, Math.PI * 1.18, Math.PI * 1.82);
    ac.stroke();

    // Central dorsal diamond & posterior twin spots + subtle dark rim contrast
    ac.fillStyle = pal.mark;
    ac.beginPath(); ac.ellipse(128, 115, 15, 10.5, 0, 0, Math.PI * 2); ac.fill();
    ac.beginPath(); ac.ellipse(97, 152, 12.5, 8.2, -0.45, 0, Math.PI * 2); ac.fill();
    ac.beginPath(); ac.ellipse(159, 152, 12.5, 8.2, 0.45, 0, Math.PI * 2); ac.fill();
    ac.beginPath(); ac.ellipse(128, 184, 16, 7.2, 0, 0, Math.PI * 2); ac.fill();

    // Dense velvety directional micro-setae strokes
    for (let i = 0; i < 1900; i++) {
      const x = rand() * 256, y = rand() * 256;
      const len = 4.5 + rand() * 8.5;
      const ang = Math.PI * 0.5 + (x - 128) * 0.003 + (rand() - 0.5) * 0.28;
      const bright = rand();
      ac.strokeStyle = bright > 0.85 ? pal.furHi : bright > 0.45 ? pal.furMid : 'rgba(14,10,12,0.32)';
      ac.lineWidth = 0.95;
      ac.beginPath();
      ac.moveTo(x, y);
      ac.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ac.stroke();

      ab.strokeStyle = bright > 0.5 ? 'rgba(238,238,238,0.44)' : 'rgba(28,28,28,0.44)';
      ab.lineWidth = 1.05;
      ab.beginPath();
      ab.moveTo(x, y);
      ab.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ab.stroke();
    }
  } else if (species === 'weaver') {
    const base = ac.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, pal.base0);
    base.addColorStop(0.5, pal.base1);
    base.addColorStop(1, pal.base2);
    ac.fillStyle = base;
    ac.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 460; i++) {
      const x = rand() * 256, y = rand() * 256, r = 1.8 + rand() * 7.5;
      ac.fillStyle = rand() > 0.5 ? pal.fleckA : pal.fleckB;
      ac.beginPath(); ac.arc(x, y, r, 0, Math.PI * 2); ac.fill();
    }

    ac.strokeStyle = pal.folium;
    ac.lineWidth = 13;
    ac.beginPath();
    ac.moveTo(68, 52);
    ac.bezierCurveTo(38, 118, 60, 188, 128, 228);
    ac.bezierCurveTo(196, 188, 218, 118, 188, 52);
    ac.stroke();

    ac.fillStyle = pal.cross;
    ac.strokeStyle = pal.crossStroke;
    ac.lineWidth = 2.4;
    const spots = [
      [128, 68, 13, 24, 0],
      [128, 122, 12, 22, 0],
      [128, 170, 9, 15, 0],
      [128, 202, 7, 10, 0],
      [90, 98, 23, 12, -0.16],
      [166, 98, 23, 12, 0.16],
      [98, 144, 15, 7, -0.22],
      [158, 144, 15, 7, 0.22]
    ];
    for (const [sx, sy, rx, ry, rot] of spots) {
      ac.beginPath(); ac.ellipse(sx, sy, rx, ry, rot, 0, Math.PI * 2); ac.fill(); ac.stroke();
    }

    for (let i = 0; i < 820; i++) {
      const x = rand() * 256, y = rand() * 256, r = 0.9 + rand() * 2.2;
      ab.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.36)' : 'rgba(50,50,50,0.36)';
      ab.beginPath(); ab.arc(x, y, r, 0, Math.PI * 2); ab.fill();
    }
  } else {
    ac.fillStyle = pal.base;
    ac.fillRect(0, 0, 256, 256);

    const midGrad = ac.createLinearGradient(96, 0, 160, 0);
    midGrad.addColorStop(0, 'rgba(138,112,86,0)');
    midGrad.addColorStop(0.5, pal.stripe);
    midGrad.addColorStop(1, 'rgba(138,112,86,0)');
    ac.fillStyle = midGrad;
    ac.fillRect(86, 16, 84, 224);

    for (let i = 0; i < 6; i++) {
      const y = 52 + i * 29;
      const spread = 56 - i * 5;
      ac.strokeStyle = pal.chevron;
      ac.lineWidth = 6.5 - i * 0.4;
      ac.lineCap = 'round';
      ac.beginPath();
      ac.moveTo(128 - spread, y + 14);
      ac.lineTo(128, y);
      ac.lineTo(128 + spread, y + 14);
      ac.stroke();

      ac.fillStyle = pal.spot;
      ac.beginPath(); ac.ellipse(128 - spread - 12, y + 6, 8, 5, -0.3, 0, Math.PI * 2); ac.fill();
      ac.beginPath(); ac.ellipse(128 + spread + 12, y + 6, 8, 5, 0.3, 0, Math.PI * 2); ac.fill();
    }

    for (let i = 0; i < 1450; i++) {
      const x = rand() * 256, y = rand() * 256;
      const len = 4.5 + rand() * 8;
      ac.strokeStyle = rand() > 0.6 ? 'rgba(224,214,200,0.22)' : 'rgba(16,14,14,0.32)';
      ac.lineWidth = 0.9;
      ac.beginPath(); ac.moveTo(x, y); ac.lineTo(x + (rand() - 0.5) * 2, y + len); ac.stroke();
      ab.strokeStyle = rand() > 0.5 ? 'rgba(228,228,228,0.42)' : 'rgba(36,36,36,0.42)';
      ab.beginPath(); ab.moveTo(x, y); ab.lineTo(x, y + len); ab.stroke();
    }
  }
  ac.restore();
  ab.restore();

  // 2. Carapace albedo + radial striae bump (512x512)
  const carCol = document.createElement('canvas');
  carCol.width = S; carCol.height = S;
  const cc = carCol.getContext('2d');
  const carBmp = document.createElement('canvas');
  carBmp.width = S; carBmp.height = S;
  const cb = carBmp.getContext('2d');
  cb.fillStyle = '#787878';
  cb.fillRect(0, 0, S, S);
  cc.save(); cc.scale(2, 2);
  cb.save(); cb.scale(2, 2);

  if (species === 'jumper') {
    cc.fillStyle = pal.carBase;
    cc.fillRect(0, 0, 256, 256);
    const brow = cc.createLinearGradient(0, 14, 0, 94);
    brow.addColorStop(0, pal.brow0);
    brow.addColorStop(0.55, pal.brow1);
    brow.addColorStop(1, 'rgba(22,18,18,0)');
    cc.fillStyle = brow;
    cc.fillRect(34, 14, 188, 82);
    cc.fillStyle = pal.cheek;
    cc.fillRect(8, 36, 30, 178);
    cc.fillRect(218, 36, 30, 178);
    for (let i = 0; i < 1100; i++) {
      const x = rand() * 256, y = rand() * 256;
      const len = 3.5 + rand() * 6.5;
      cc.strokeStyle = rand() > 0.72 ? pal.furHi : 'rgba(10,8,8,0.36)';
      cc.lineWidth = 0.95;
      cc.beginPath(); cc.moveTo(x, y); cc.lineTo(x + (rand() - 0.5) * 2, y + len); cc.stroke();
    }
  } else if (species === 'weaver') {
    const g = cc.createRadialGradient(128, 126, 14, 128, 126, 124);
    g.addColorStop(0, pal.car0);
    g.addColorStop(0.65, pal.car1);
    g.addColorStop(1, pal.car2);
    cc.fillStyle = g;
    cc.fillRect(0, 0, 256, 256);
  } else {
    cc.fillStyle = pal.carBase;
    cc.fillRect(0, 0, 256, 256);
    cc.fillStyle = pal.carDark;
    cc.fillRect(42, 0, 56, 256);
    cc.fillRect(158, 0, 56, 256);
    cc.fillStyle = pal.carMid;
    cc.fillRect(112, 0, 32, 256);
    for (let i = 0; i < 620; i++) {
      const x = rand() * 256, y = rand() * 256;
      cc.fillStyle = rand() > 0.5 ? 'rgba(228,214,196,0.18)' : 'rgba(18,12,10,0.24)';
      cc.fillRect(x, y, 1.4, 6.5);
    }
  }
  for (let i = 0; i < 920; i++) {
    const x = rand() * 256, y = rand() * 256;
    cb.fillStyle = rand() > 0.5 ? 'rgba(232,232,232,0.42)' : 'rgba(34,34,34,0.42)';
    cb.fillRect(x, y, 1.8, 5.5);
  }
  cc.restore();
  cb.restore();

  // 3. Banded annulated leg texture (256x512, V runs along leg length)
  const legCol = document.createElement('canvas');
  legCol.width = 256; legCol.height = 512;
  const lc = legCol.getContext('2d');
  const legBmp = document.createElement('canvas');
  legBmp.width = 256; legBmp.height = 512;
  const lb = legBmp.getContext('2d');
  lb.fillStyle = '#787878';
  lb.fillRect(0, 0, 256, 512);
  lc.save(); lc.scale(2, 2);
  lb.save(); lb.scale(2, 2);

  const bands = pal.legBands;
  const lg = lc.createLinearGradient(0, 0, 0, 256);
  for (let i = 0; i < bands.length; i++) {
    lg.addColorStop(i / (bands.length - 1), bands[i]);
  }
  lc.fillStyle = lg;
  lc.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 480; i++) {
    const x = rand() * 128, y = rand() * 256;
    lc.fillStyle = rand() > 0.5 ? 'rgba(255,244,224,0.18)' : 'rgba(10,8,8,0.24)';
    lc.fillRect(x, y, 1.8, 9);
    lb.fillStyle = rand() > 0.5 ? 'rgba(228,228,228,0.42)' : 'rgba(32,32,32,0.42)';
    lb.fillRect(x, y, 1.8, 9);
  }
  lc.restore();
  lb.restore();

  const wrap = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };

  return {
    abdomenMap: wrap(abdCol, true),
    abdomenBump: wrap(abdBmp, false),
    carapaceMap: wrap(carCol, true),
    carapaceBump: wrap(carBmp, false),
    legMap: wrap(legCol, true),
    legBump: wrap(legBmp, false),
    pal
  };
}

/**
 * Sculpted anatomical cephalothorax / prosoma geometry (+X = anterior face, +Y = dorsal).
 */
function createCarapaceGeometry(species) {
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Clean dorsal planar UV projection (top of canvas = anterior +X, left/right = ±Z) — eliminates pole pinch!
    const u = THREE.MathUtils.clamp(0.5 + z * 0.48, 0.02, 0.98);
    const v = THREE.MathUtils.clamp(0.5 + x * 0.48, 0.02, 0.98);
    uv.setXY(i, u, v);

    if (species === 'jumper') {
      // Iconic Salticidae broad flat-topped boxy ocular head tapering gently to rear thorax
      const frontBox = x > 0 ? Math.pow(x, 0.78) : x;
      const flatFace = x > 0.72 ? 0.72 + (x - 0.72) * 0.28 : frontBox;
      const flatCrown = y > 0.56 ? 0.56 + (y - 0.56) * 0.24 : y;
      const ocularPlateau = x > -0.15 && y > 0 ? 0.085 * THREE.MathUtils.smoothstep(x, -0.15, 0.35) : 0;
      const widthMod = x > 0 ? 1.09 - x * 0.06 : 1.09 + x * 0.32;
      const ventralFlat = flatCrown < -0.2 ? -0.2 + (flatCrown + 0.2) * 0.45 : flatCrown;
      x = flatFace * 0.37;
      y = (ventralFlat * 0.27 + ocularPlateau);
      z = z * 0.32 * widthMod;
    } else if (species === 'weaver') {
      // Pear-shaped Araneus prosoma: narrower cephalic front, broad rounded thorax with dorsal fovea dent
      const widthMod = x > 0 ? 1.0 - x * 0.44 : 1.0 + x * 0.12;
      const fovea = Math.exp(-((x + 0.18) ** 2 * 14 + z * z * 18)) * (y > 0 ? -0.14 : 0);
      const ventralFlat = y < -0.18 ? -0.18 + (y + 0.18) * 0.4 : y;
      x = x * 0.33;
      y = (ventralFlat * 0.2 + fovea) * 0.95;
      z = z * 0.27 * widthMod;
    } else {
      // Streamlined elongated Agelena funnel-weaver prosoma
      const widthMod = x > 0 ? 1.0 - x * 0.42 : 1.0 + x * 0.16;
      const fovea = Math.exp(-((x + 0.12) ** 2 * 12 + z * z * 20)) * (y > 0 ? -0.1 : 0);
      const ventralFlat = y < -0.18 ? -0.18 + (y + 0.18) * 0.42 : y;
      x = x * 0.40;
      y = (ventralFlat * 0.18 + fovea);
      z = z * 0.27 * widthMod;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted anatomical opisthosoma / abdomen geometry (pivoted near anterior pedicel, extending in -X!).
 */
function createAbdomenGeometry(species) {
  const geo = new THREE.SphereGeometry(1, 26, 20);
  // Rotate UVs so dorsal texture center sits cleanly on the upper dorsal surface!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Planar dorsal UV: +X (anterior shoulders) maps to top of canvas (v≈1), -X (spinnerets) maps to bottom (v≈0)!
    const u = THREE.MathUtils.clamp(0.5 + z * 0.46, 0.02, 0.98);
    const v = THREE.MathUtils.clamp(0.5 + x * 0.46, 0.02, 0.98);
    uv.setXY(i, u, v);

    if (species === 'jumper') {
      // Plump fuzzy teardrop ovate tapering smoothly toward rear spinnerets (-X)
      const taper = x < 0 ? Math.max(0.28, 1 + x * 0.56) : 1 - x * 0.16;
      const ventral = y < -0.25 ? -0.25 + (y + 0.25) * 0.55 : y;
      x = x * 0.46 - 0.40;
      y = ventral * 0.34 * taper + 0.03;
      z = z * 0.36 * taper;
    } else if (species === 'weaver') {
      // Broad-shouldered heart/triangular Araneus diadematus abdomen with twin anterior shoulder tubercles!
      const taper = x < 0 ? Math.max(0.18, 1 + x * 0.72) : 1 - x * 0.12;
      const shoulderHump =
        Math.exp(-((x - 0.35) ** 2 * 9 + (Math.abs(z) - 0.58) ** 2 * 10)) * (y > 0 ? 0.16 : 0);
      const dorsalArch = y > 0 ? 1.12 : 0.78;
      x = x * 0.56 - 0.48;
      y = (y * 0.44 * dorsalArch + shoulderHump) * (0.45 + taper * 0.55) + 0.08;
      z = z * 0.52 * (x > 0 ? 1.06 : taper);
    } else {
      // Elongated velvety funnel-weaver abdomen tapering gently to long rear spinnerets
      const taper = x < 0 ? Math.max(0.24, 1 + x * 0.58) : 1 - x * 0.24;
      const ventral = y < -0.22 ? -0.22 + (y + 0.22) * 0.5 : y;
      x = x * 0.60 - 0.52;
      y = ventral * 0.31 * (0.55 + taper * 0.45) + 0.02;
      z = z * 0.35 * taper;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organically tapered arachnid leg segment lying along local +X from 0 to `length`
 * with realistic muscle-belly swell and pinched chitin condyles at both ends.
 */
function createOrganicSegmentGeometry(length, rStart, rMid, rEnd, radialSegs = 8) {
  const pts = [
    new THREE.Vector2(Math.max(0.005, rStart * 0.68), 0),
    new THREE.Vector2(rStart, length * 0.08),
    new THREE.Vector2(rMid, length * 0.42),
    new THREE.Vector2(THREE.MathUtils.lerp(rMid, rEnd, 0.55), length * 0.78),
    new THREE.Vector2(rEnd, length * 0.94),
    new THREE.Vector2(Math.max(0.004, rEnd * 0.65), length)
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  // Rotate so the lathe axis (+Y) maps cleanly onto +X (0 -> length)!
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a lightweight merged BufferGeometry of fine 3D tactile bristles / setae
 * (macrosetae spines on legs, "eyebrow" hair tufts on jumping spider, abdominal fuzz).
 */
function createSetaeClusterGeometry(hairs) {
  const positions = [];
  const indices = [];
  let offset = 0;

  const vA = new THREE.Vector3();
  const vDir = new THREE.Vector3();
  const vSide = new THREE.Vector3();
  const vUp = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (const h of hairs) {
    vA.set(h.x, h.y, h.z);
    vDir.set(h.dx, h.dy, h.dz).normalize();
    const ref = Math.abs(vDir.y) > 0.9 ? refAlt : refUp;
    vSide.crossVectors(vDir, ref).normalize().multiplyScalar(h.w);
    vUp.crossVectors(vSide, vDir).normalize().multiplyScalar(h.w);

    const tipX = vA.x + vDir.x * h.len;
    const tipY = vA.y + vDir.y * h.len;
    const tipZ = vA.z + vDir.z * h.len;

    // 3-sided needle hair pyramid (ultra light, crisp silhouette at every angle!)
    positions.push(
      vA.x + vSide.x, vA.y + vSide.y, vA.z + vSide.z,
      vA.x - vSide.x * 0.5 + vUp.x * 0.86, vA.y - vSide.y * 0.5 + vUp.y * 0.86, vA.z - vSide.z * 0.5 + vUp.z * 0.86,
      vA.x - vSide.x * 0.5 - vUp.x * 0.86, vA.y - vSide.y * 0.5 - vUp.y * 0.86, vA.z - vSide.z * 0.5 - vUp.z * 0.86,
      tipX, tipY, tipZ
    );
    indices.push(
      offset, offset + 1, offset + 3,
      offset + 1, offset + 2, offset + 3,
      offset + 2, offset, offset + 3
    );
    offset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addLegSpines(parent, length, baseRadius, count, seed, mat) {
  const rand = makeSeededRandom(seed);
  const hairs = [];
  for (let i = 0; i < count; i++) {
    const t = 0.22 + (i / count) * 0.66;
    const ang = (i * 2.15 + rand() * 0.6) % (Math.PI * 2);
    const x = t * length;
    const y = Math.cos(ang) * baseRadius * 0.85;
    const z = Math.sin(ang) * baseRadius * 0.85;
    hairs.push({
      x, y, z,
      dx: 0.72,
      dy: Math.cos(ang) * 0.68,
      dz: Math.sin(ang) * 0.68,
      len: 0.06 + rand() * 0.055,
      w: 0.0085
    });
  }
  const mesh = new THREE.Mesh(createSetaeClusterGeometry(hairs), mat);
  parent.add(mesh);
}

/**
 * Builds an anatomically accurate, hyper-realistic 3D arachnid model with:
 * - Sculpted carapace + ventral sternum + constricted pedicel + sculpted species abdomen
 * - Species-accurate 8 glossy optical eyes with specular corneas
 * - Articulated chelicerae (iridescent emerald on Phidippus!) + curved obsidian fangs
 * - 2-segment fuzzy pedipalps + 3D sensory brow/body/leg setae
 * - 8 articulated 4-segment tapered legs (coxa, femur, patella+tibia, metatarsus+tarsus+claw)
 * - Articulated posterior spinnerets
 */
export function buildRealisticSpiderModel(species, shadowTex, maxAniso = 4, initialMorph = 'classic') {
  const spec = getLegSpecs(species);
  let activeMorph = initialMorph || 'classic';
  const textures = createSpiderPBRTextures(species, maxAniso, activeMorph);
  const pal = textures.pal;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials with deliberate biological PBR roughness & sheen contrast
  const abdomenMat = new THREE.MeshPhysicalMaterial({
    map: textures.abdomenMap,
    bumpMap: textures.abdomenBump,
    bumpScale: species === 'weaver' ? 0.06 : 0.11,
    color: 0xffffff,
    roughness: species === 'weaver' ? 0.54 : 0.82,
    metalness: 0.02,
    clearcoat: species === 'weaver' ? 0.36 : 0.04,
    clearcoatRoughness: 0.3,
    sheen: species === 'weaver' ? 0.2 : 0.66,
    sheenRoughness: 0.64,
    sheenColor: new THREE.Color(pal.sheenHex)
  });

  const carapaceMat = new THREE.MeshPhysicalMaterial({
    map: textures.carapaceMap,
    bumpMap: textures.carapaceBump,
    bumpScale: 0.085,
    color: 0xffffff,
    roughness: species === 'jumper' ? 0.7 : 0.42,
    metalness: 0.04,
    clearcoat: species === 'jumper' ? 0.18 : 0.44,
    clearcoatRoughness: 0.24,
    sheen: species === 'jumper' ? 0.58 : 0.2,
    sheenColor: new THREE.Color(pal.sheenHex)
  });

  const legMat = new THREE.MeshPhysicalMaterial({
    map: textures.legMap,
    bumpMap: textures.legBump,
    bumpScale: 0.07,
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.05,
    clearcoat: 0.3,
    clearcoatRoughness: 0.26
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: species === 'weaver' ? 0x3b1a09 : 0x1b1514,
    roughness: 0.36,
    metalness: 0.1
  });

  const cheliceraMat =
    species === 'jumper'
      ? new THREE.MeshPhysicalMaterial({
          color: pal.chelHex,
          emissive: pal.chelEmissive,
          emissiveIntensity: 0.52,
          roughness: 0.1,
          metalness: 0.84,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          iridescence: 1.0,
          iridescenceIOR: 1.52
        })
      : new THREE.MeshPhysicalMaterial({
          color: pal.chelHex,
          emissive: pal.chelEmissive,
          emissiveIntensity: 0.12,
          roughness: 0.22,
          metalness: 0.16,
          clearcoat: 0.88,
          clearcoatRoughness: 0.1
        });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x030506,
    roughness: 0.015,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: pal.irisHex,
    emissive: pal.irisHex,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.35
  });
  const glintMat = new THREE.MeshBasicMaterial({color: 0xf8fffd});
  const setaeMat = new THREE.MeshStandardMaterial({
    color: pal.setaeHex,
    roughness: 0.86,
    metalness: 0.0
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x16100e,
    roughness: 0.38,
    metalness: 0.12
  });

  // ── 1. PROSOMA / CEPHALOTHORAX GROUP ──
  const headGroup = new THREE.Group();
  headGroup.position.set(0.14, spec.bodyHeight, 0);
  bodyGroup.add(headGroup);

  const carapace = new THREE.Mesh(createCarapaceGeometry(species), carapaceMat);
  carapace.position.set(0.08, 0.05, 0);
  carapace.castShadow = true;
  carapace.receiveShadow = true;
  headGroup.add(carapace);

  // Ventral sternum plate beneath carapace
  const sternum = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), jointMat);
  sternum.scale.set(1.25, 0.42, 0.92);
  sternum.position.set(0.04, -0.05, 0);
  headGroup.add(sternum);

  // ── 2. SPECIES-ACCURATE 8 MULTI-LAYERED GLOSSY OPTICAL EYES ──
  const addEye = (x, y, z, r, addGlint = true, addIris = false) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), eyeMat);
    e.position.set(x, y, z);
    headGroup.add(e);
    if (addIris) {
      // Subtle recessed optical lens bezel catching key light in macro view
      const irisRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, r * 0.11, 6, 14), irisMat);
      irisRing.position.set(x + r * 0.62, y, z);
      irisRing.rotation.y = Math.PI / 2;
      headGroup.add(irisRing);
    }
    if (addGlint) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(r * 0.27, 6, 6), glintMat);
      g.position.set(x + r * 0.8, y + r * 0.36, z + (z >= 0 ? 1 : -1) * r * 0.18);
      headGroup.add(g);
      // Secondary micro catchlight for realistic twin corneal specular reflections
      if (r >= 0.048) {
        const g2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 5, 5), glintMat);
        g2.position.set(x + r * 0.82, y - r * 0.26, z - (z >= 0 ? 1 : -1) * r * 0.22);
        headGroup.add(g2);
      }
    }
  };

  if (species === 'jumper') {
    for (const s of [-1, 1]) {
      addEye(0.39, 0.125, s * 0.094, 0.098, true, true);   // AME (giant binocular cameras)
      addEye(0.355, 0.135, s * 0.222, 0.056, true, true);  // ALE
      addEye(0.24, 0.20, s * 0.265, 0.025, false, false);  // PME
      addEye(0.10, 0.195, s * 0.275, 0.045, true, false);  // PLE
    }
  } else if (species === 'weaver') {
    for (const s of [-1, 1]) {
      addEye(0.38, 0.075, s * 0.042, 0.034, true, true);
      addEye(0.35, 0.115, s * 0.048, 0.029, false, false);
      addEye(0.33, 0.085, s * 0.125, 0.026, true, false);
      addEye(0.30, 0.105, s * 0.132, 0.022, false, false);
    }
  } else {
    for (const s of [-1, 1]) {
      addEye(0.45, 0.062, s * 0.040, 0.032, true, true);
      addEye(0.42, 0.072, s * 0.105, 0.029, true, false);
      addEye(0.41, 0.108, s * 0.052, 0.027, false, false);
      addEye(0.37, 0.112, s * 0.120, 0.026, false, false);
    }
  }

  // ── 3. ARTICULATED CHELICERAE (JAWS) & CURVED OBSIDIAN FANGS ──
  const chelicerae = [];
  const chelGeo = new THREE.CapsuleGeometry(species === 'jumper' ? 0.066 : 0.045, species === 'jumper' ? 0.118 : 0.098, 5, 8);
  const fangGeo = new THREE.ConeGeometry(0.019, 0.088, 6);
  const chelX = species === 'funnel' ? 0.43 : species === 'weaver' ? 0.37 : 0.405;
  for (const s of [-1, 1]) {
    const cGrp = new THREE.Group();
    cGrp.position.set(chelX, species === 'jumper' ? 0.005 : 0.015, s * (species === 'jumper' ? 0.064 : 0.058));
    const jaw = new THREE.Mesh(chelGeo, cheliceraMat);
    jaw.position.y = -0.052;
    jaw.rotation.z = 0.14;
    cGrp.add(jaw);

    const fang = new THREE.Mesh(fangGeo, spineMat);
    fang.position.set(-0.015, -0.13, -s * 0.018);
    fang.rotation.z = Math.PI - 0.32;
    fang.rotation.x = -s * 0.45;
    cGrp.add(fang);

    headGroup.add(cGrp);
    chelicerae.push({group: cGrp, side: s});
  }

  // ── 4. 2-SEGMENT ARTICULATED FUZZY PEDIPALPS ──
  const palps = [];
  const palpLen1 = species === 'jumper' ? 0.17 : 0.24;
  const palpLen2 = species === 'jumper' ? 0.175 : 0.22;
  const palpR = species === 'jumper' ? 0.048 : 0.028;
  const palpSeg1Geo = createOrganicSegmentGeometry(palpLen1, palpR * 0.85, palpR, palpR * 0.8, 7);
  const palpSeg2Geo = createOrganicSegmentGeometry(palpLen2, palpR * 0.9, palpR * 1.15, palpR * 0.62, 7);
  const palpBaseMat = species === 'jumper'
    ? new THREE.MeshPhysicalMaterial({color: pal.palpBaseHex, roughness: 0.86, sheen: 0.58, sheenColor: new THREE.Color(pal.sheenHex)})
    : legMat;
  const palpTipMat = species === 'jumper'
    ? new THREE.MeshPhysicalMaterial({color: pal.palpTipHex, roughness: 0.9, sheen: 0.76, sheenColor: new THREE.Color(0xf6ead6)})
    : legMat;

  for (const s of [-1, 1]) {
    const pRoot = new THREE.Group();
    pRoot.position.set(chelX - 0.05, -0.01, s * (species === 'jumper' ? 0.145 : 0.125));
    pRoot.rotation.y = -s * (species === 'jumper' ? 0.36 : 0.28);

    const pSeg1 = new THREE.Mesh(palpSeg1Geo, palpBaseMat);
    pSeg1.rotation.z = -0.42;
    pRoot.add(pSeg1);

    const pTip = new THREE.Group();
    pTip.position.set(Math.cos(-0.42) * palpLen1, Math.sin(-0.42) * palpLen1, 0);
    const pSeg2 = new THREE.Mesh(palpSeg2Geo, palpTipMat);
    pSeg2.rotation.z = -1.08;
    pTip.add(pSeg2);
    pRoot.add(pTip);

    headGroup.add(pRoot);
    palps.push({root: pRoot, tip: pTip, side: s, baseYaw: -s * (species === 'jumper' ? 0.36 : 0.28)});
  }

  // Iconic 3D "eyebrow", clypeus mustache & carapace setae tufts (makes macro close-ups look alive!)
  const browHairs = [];
  const hRand = makeSeededRandom(species === 'jumper' ? 401 : 409);
  const browCount = species === 'jumper' ? 38 : 18;
  for (let i = 0; i < browCount; i++) {
    const z = (hRand() - 0.5) * 0.46;
    const x = (species === 'jumper' ? 0.22 : 0.16) + hRand() * 0.17;
    const y = (species === 'jumper' ? 0.22 : 0.13) + (0.22 - Math.abs(z)) * 0.15;
    browHairs.push({
      x, y, z,
      dx: 0.35 + hRand() * 0.35,
      dy: 0.85,
      dz: z * 0.9,
      len: species === 'jumper' ? 0.085 + hRand() * 0.075 : 0.05 + hRand() * 0.045,
      w: 0.011
    });
  }
  if (species === 'jumper') {
    // Facial clypeus setae ("mustache" fringe beneath the giant anterior eyes)
    for (let i = 0; i < 16; i++) {
      const z = ((i / 15) - 0.5) * 0.36;
      browHairs.push({
        x: 0.40, y: 0.045 + (hRand() - 0.5) * 0.02, z,
        dx: 0.78, dy: -0.32, dz: z * 1.1,
        len: 0.055 + hRand() * 0.03,
        w: 0.009
      });
    }
  }
  headGroup.add(new THREE.Mesh(createSetaeClusterGeometry(browHairs), setaeMat));

  // ── 5. CONSTRICTED PEDICEL (ANATOMICAL WAIST) ──
  const pedicel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.14, 8), jointMat);
  pedicel.rotation.z = Math.PI / 2;
  pedicel.position.set(-0.08, spec.bodyHeight + 0.01, 0);
  bodyGroup.add(pedicel);

  // ── 6. SCULPTED OPISTHOSOMA / ABDOMEN GROUP + ARTICULATED SPINNERETS ──
  const abdomenGroup = new THREE.Group();
  abdomenGroup.position.set(-0.11, spec.bodyHeight + 0.02, 0);
  bodyGroup.add(abdomenGroup);

  const abdomen = new THREE.Mesh(createAbdomenGeometry(species), abdomenMat);
  abdomen.castShadow = true;
  abdomen.receiveShadow = true;
  abdomenGroup.add(abdomen);

  // Fine tactile dorsal fringe hairs on abdomen silhouette
  const abdHairs = [];
  const abdHairCount = species === 'weaver' ? 22 : 44;
  for (let i = 0; i < abdHairCount; i++) {
    const a = (i / abdHairCount) * Math.PI * 2;
    const tx = -0.16 - hRand() * 0.70;
    const r = (species === 'weaver' ? 0.36 : 0.30) * (1 - Math.abs(tx + 0.45) * 0.65);
    const y = Math.abs(Math.sin(a)) * r * 0.88 + 0.04;
    const z = Math.cos(a) * r;
    abdHairs.push({
      x: tx, y, z,
      dx: -0.55,
      dy: 0.65,
      dz: Math.cos(a) * 0.65,
      len: species === 'jumper' ? 0.09 + hRand() * 0.055 : 0.055 + hRand() * 0.038,
      w: 0.01
    });
  }
  abdomenGroup.add(new THREE.Mesh(createSetaeClusterGeometry(abdHairs), setaeMat));

  // Posterior spinnerets (extra long and prominent on the Funnel Spider)
  const spinneretGroup = new THREE.Group();
  const spinX = species === 'funnel' ? -1.04 : species === 'weaver' ? -0.98 : -0.82;
  spinneretGroup.position.set(spinX, 0.0, 0);
  const spinLen = species === 'funnel' ? 0.24 : 0.11;
  const spinR = species === 'funnel' ? 0.032 : 0.028;
  const spinGeo = createOrganicSegmentGeometry(spinLen, spinR, spinR * 0.85, spinR * 0.32, 6);
  for (const s of [-1, 1]) {
    const spMesh = new THREE.Mesh(spinGeo, jointMat);
    spMesh.position.set(0, 0.01, s * 0.048);
    spMesh.rotation.y = Math.PI + s * 0.24;
    spMesh.rotation.z = -0.18;
    spinneretGroup.add(spMesh);
  }
  abdomenGroup.add(spinneretGroup);

  // ── 7. EIGHT ARTICULATED 4-SEGMENT TAPERED ARACHNID LEGS (WITH MACRO-SPINES & SCOPULAE TUFTS) ──
  const legs = [];
  const coxaGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const patellaGeo = new THREE.SphereGeometry(0.052, 8, 6);
  const tuftGeo = new THREE.SphereGeometry(0.022, 6, 5);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const h = spec.hips[i];
      const th = h.thickness;

      const hip = new THREE.Group();
      hip.position.set(h.x, spec.hipY, side * h.z);
      const baseYaw = side > 0 ? -Math.PI / 2 + h.yaw : Math.PI / 2 - h.yaw;
      hip.rotation.y = baseYaw;

      const coxa = new THREE.Mesh(coxaGeo, jointMat);
      coxa.scale.set(1.15 * th, 0.82 * th, 0.88 * th);
      hip.add(coxa);

      const femurPivot = new THREE.Group();
      femurPivot.position.set(0.04, 0, 0);
      const femurR = 0.054 * th;
      const femurGeo = createOrganicSegmentGeometry(h.femur, femurR * 0.86, femurR * 1.15, femurR * 0.72, 8);
      const femurMesh = new THREE.Mesh(femurGeo, legMat);
      femurMesh.castShadow = true;
      femurPivot.add(femurMesh);
      addLegSpines(femurPivot, h.femur, femurR, species === 'funnel' ? 7 : 5, 1000 + i * 31 + (side > 0 ? 7 : 0), spineMat);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(h.femur, 0, 0);
      const patella = new THREE.Mesh(patellaGeo, jointMat);
      patella.scale.setScalar(th * 0.88);
      kneePivot.add(patella);

      const tibiaR = 0.038 * th;
      const tibiaGeo = createOrganicSegmentGeometry(h.tibia, tibiaR * 1.0, tibiaR * 0.92, tibiaR * 0.56, 7);
      const tibiaMesh = new THREE.Mesh(tibiaGeo, legMat);
      tibiaMesh.castShadow = true;
      kneePivot.add(tibiaMesh);
      addLegSpines(kneePivot, h.tibia, tibiaR, species === 'funnel' ? 8 : 6, 2000 + i * 43 + (side > 0 ? 11 : 0), spineMat);

      const anklePivot = new THREE.Group();
      anklePivot.position.set(h.tibia, 0, 0);
      const tarsusR = 0.022 * th;
      const tarsusGeo = createOrganicSegmentGeometry(h.tarsus, tarsusR * 1.0, tarsusR * 0.74, tarsusR * 0.28, 6);
      const tarsusMesh = new THREE.Mesh(tarsusGeo, jointMat);
      tarsusMesh.castShadow = true;
      anklePivot.add(tarsusMesh);

      // Delicate adhesive scopulae paw tuft + curved tarsal claw
      const scopula = new THREE.Mesh(tuftGeo, setaeMat);
      scopula.position.set(h.tarsus * 0.94, -0.004, 0);
      scopula.scale.set(1.25 * th, 0.75 * th, 0.95 * th);
      anklePivot.add(scopula);

      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 5), spineMat);
      claw.position.set(h.tarsus + 0.01, -0.01, 0);
      claw.rotation.z = -Math.PI / 2 - 0.55;
      anklePivot.add(claw);

      kneePivot.add(anklePivot);
      femurPivot.add(kneePivot);
      hip.add(femurPivot);
      bodyGroup.add(hip);

      legs.push({
        hip,
        femurPivot,
        kneePivot,
        anklePivot,
        side,
        idx: i,
        baseYaw,
        legSpec: h
      });
    }
  }

  // Soft radial contact shadow grounded beneath legs
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(species === 'weaver' ? 2.45 : 2.15, species === 'weaver' ? 2.0 : 1.68),
    new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, opacity: 0.54, depthWrite: false})
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // Invisible raycast proxy sphere for reliable petting clicks
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 8, 8),
    new THREE.MeshBasicMaterial({visible: false})
  );
  hitProxy.position.set(0, 0.42, 0);
  hitProxy.userData.kind = 'spider';
  bodyGroup.add(hitProxy);

  const materials = {
    abdomenMat,
    carapaceMat,
    legMat,
    jointMat,
    cheliceraMat,
    irisMat,
    glintMat,
    setaeMat,
    palpBaseMat,
    palpTipMat,
    baseCarapaceClearcoat: carapaceMat.clearcoat,
    baseAbdomenClearcoat: abdomenMat.clearcoat,
    baseCheliceraColor: cheliceraMat.color.clone(),
    baseCheliceraEmissiveIntensity: cheliceraMat.emissiveIntensity || 0,
    baseJointColor: jointMat.color.clone(),
    baseSetaeColor: setaeMat.color.clone(),
    basePalpBaseColor: palpBaseMat !== legMat ? palpBaseMat.color.clone() : null,
    basePalpTipColor: palpTipMat !== legMat ? palpTipMat.color.clone() : null
  };

  const modelObj = {
    root,
    bodyGroup,
    headGroup,
    abdomenGroup,
    spinneretGroup,
    chelicerae,
    palps,
    legs,
    shadowDisc,
    hitProxy,
    spec,
    textures,
    materials,
    applyMorph(nextMorph) {
      const target = nextMorph || 'classic';
      if (target === activeMorph) return;
      activeMorph = target;
      const oldTex = modelObj.textures;
      const next = createSpiderPBRTextures(species, maxAniso, target);
      modelObj.textures = next;

      abdomenMat.map = next.abdomenMap;
      abdomenMat.bumpMap = next.abdomenBump;
      abdomenMat.sheenColor.setHex(next.pal.sheenHex);
      abdomenMat.needsUpdate = true;

      carapaceMat.map = next.carapaceMap;
      carapaceMat.bumpMap = next.carapaceBump;
      carapaceMat.sheenColor.setHex(next.pal.sheenHex);
      carapaceMat.needsUpdate = true;

      legMat.map = next.legMap;
      legMat.bumpMap = next.legBump;
      legMat.needsUpdate = true;

      cheliceraMat.color.setHex(next.pal.chelHex);
      cheliceraMat.emissive.setHex(next.pal.chelEmissive);
      materials.baseCheliceraColor.setHex(next.pal.chelHex);

      irisMat.color.setHex(next.pal.irisHex);
      irisMat.emissive.setHex(next.pal.irisHex);

      setaeMat.color.setHex(next.pal.setaeHex);
      materials.baseSetaeColor.setHex(next.pal.setaeHex);

      if (materials.basePalpBaseColor && next.pal.palpBaseHex !== undefined) {
        palpBaseMat.color.setHex(next.pal.palpBaseHex);
        materials.basePalpBaseColor.setHex(next.pal.palpBaseHex);
      }
      if (materials.basePalpTipColor && next.pal.palpTipHex !== undefined) {
        palpTipMat.color.setHex(next.pal.palpTipHex);
        materials.basePalpTipColor.setHex(next.pal.palpTipHex);
      }

      if (oldTex) {
        for (const [k, t] of Object.entries(oldTex)) {
          if (k !== 'pal' && t && typeof t.dispose === 'function') t.dispose();
        }
      }
    }
  };

  return modelObj;
}

/**
 * Builds a lightweight, anatomically faithful translucent pale chitin shed
 * exoskeleton (exuvium) left behind on the moss or orb web after a molt:
 * lifted dorsal carapace lid, slightly deflated hollow opisthosoma, and
 * eight curled pale chitin legs.
 */
export function buildShedExuviumModel(species) {
  const spec = getLegSpecs(species);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: species === 'weaver' ? 0xf2e4c8 : 0xede5d4,
    emissive: 0x524632,
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Slightly lifted dorsal carapace lid (authentic arachnid ecdysis split!)
  const carapaceLid = new THREE.Mesh(createCarapaceGeometry(species), shellMat);
  carapaceLid.position.set(0.22, spec.bodyHeight * 0.68 + 0.06, 0);
  carapaceLid.rotation.z = 0.28;
  carapaceLid.scale.set(0.96, 0.72, 0.94);
  bodyGroup.add(carapaceLid);

  // Deflated hollow shed abdomen skin
  const shedAbdomen = new THREE.Mesh(createAbdomenGeometry(species), shellMat);
  shedAbdomen.position.set(-0.1, spec.bodyHeight * 0.56, 0);
  shedAbdomen.scale.set(0.84, 0.56, 0.78);
  shedAbdomen.rotation.z = -0.14;
  bodyGroup.add(shedAbdomen);

  // Eight curled translucent exuvium legs resting lightly on the substrate
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const h = spec.hips[i];
      const th = h.thickness * 0.86;
      const hip = new THREE.Group();
      hip.position.set(h.x, spec.hipY * 0.62, side * h.z);
      hip.rotation.y = side > 0 ? -Math.PI / 2 + h.yaw * 0.85 : Math.PI / 2 - h.yaw * 0.85;

      const femurGeo = createOrganicSegmentGeometry(h.femur * 0.92, 0.042 * th, 0.05 * th, 0.032 * th, 6);
      const femur = new THREE.Mesh(femurGeo, shellMat);
      femur.rotation.z = 0.48;
      hip.add(femur);

      const knee = new THREE.Group();
      knee.position.set(Math.cos(0.48) * h.femur * 0.92, Math.sin(0.48) * h.femur * 0.92, 0);
      const tibiaGeo = createOrganicSegmentGeometry(h.tibia * 0.9, 0.03 * th, 0.026 * th, 0.016 * th, 5);
      const tibia = new THREE.Mesh(tibiaGeo, shellMat);
      tibia.rotation.z = -1.18;
      knee.add(tibia);

      const tarsusGeo = createOrganicSegmentGeometry(h.tarsus * 0.88, 0.015 * th, 0.012 * th, 0.006 * th, 5);
      const tarsus = new THREE.Mesh(tarsusGeo, shellMat);
      tarsus.position.set(Math.cos(-1.18) * h.tibia * 0.9, Math.sin(-1.18) * h.tibia * 0.9, 0);
      tarsus.rotation.z = -1.78;
      knee.add(tarsus);

      hip.add(knee);
      bodyGroup.add(hip);
    }
  }

  root.visible = false;
  return {
    root,
    bodyGroup,
    carapaceLid,
    shedAbdomen,
    baseLidY: spec.bodyHeight * 0.68 + 0.06,
    material: shellMat
  };
}


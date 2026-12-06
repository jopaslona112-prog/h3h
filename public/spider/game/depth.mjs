import {clamp} from './catalog.mjs';

export const STAGE_W = 1152;
export const STAGE_H = 704;
export const OVERSCAN_X = 28;
export const OVERSCAN_Y = 18;

const ATMOSPHERES = {
  forest: {
    day: {
      mistTop: 'rgba(136, 198, 162, 0)',
      mistMid: 'rgba(116, 178, 142, 0.17)',
      mistLow: 'rgba(22, 56, 42, 0.22)',
      rayColor: '246, 239, 196',
      rayBaseAlpha: 0.16,
      moteCore: '#fff7cf',
      moteGlow: 'rgba(244, 224, 146, 0.46)',
      rimLight: 'rgba(248, 238, 186, 0.18)',
      fgSilhouette: '#071510',
      fgHighlight: 'rgba(98, 152, 108, 0.25)',
      floorPool: 'rgba(236, 228, 172, 0.16)',
      glassTint: 'rgba(222, 248, 232, 0.08)',
      dewColor: 'rgba(234, 252, 242, 0.36)',
      vignetteEdge: 'rgba(4, 14, 11, 0.72)'
    },
    night: {
      mistTop: 'rgba(34, 62, 86, 0)',
      mistMid: 'rgba(62, 104, 126, 0.18)',
      mistLow: 'rgba(10, 22, 34, 0.28)',
      rayColor: '164, 210, 244',
      rayBaseAlpha: 0.13,
      moteCore: '#e2f9d0',
      moteGlow: 'rgba(164, 238, 178, 0.54)',
      rimLight: 'rgba(156, 210, 238, 0.17)',
      fgSilhouette: '#040c12',
      fgHighlight: 'rgba(78, 122, 138, 0.22)',
      floorPool: 'rgba(148, 202, 232, 0.12)',
      glassTint: 'rgba(180, 218, 248, 0.09)',
      dewColor: 'rgba(210, 236, 255, 0.34)',
      vignetteEdge: 'rgba(4, 9, 18, 0.80)'
    }
  },
  amber: {
    day: {
      mistTop: 'rgba(228, 176, 106, 0)',
      mistMid: 'rgba(214, 156, 88, 0.19)',
      mistLow: 'rgba(62, 36, 20, 0.22)',
      rayColor: '255, 220, 148',
      rayBaseAlpha: 0.19,
      moteCore: '#ffefc4',
      moteGlow: 'rgba(252, 196, 108, 0.50)',
      rimLight: 'rgba(255, 218, 142, 0.20)',
      fgSilhouette: '#160d07',
      fgHighlight: 'rgba(174, 118, 62, 0.27)',
      floorPool: 'rgba(252, 206, 126, 0.18)',
      glassTint: 'rgba(255, 238, 204, 0.08)',
      dewColor: 'rgba(255, 242, 216, 0.34)',
      vignetteEdge: 'rgba(14, 8, 4, 0.72)'
    },
    night: {
      mistTop: 'rgba(70, 52, 64, 0)',
      mistMid: 'rgba(122, 88, 80, 0.17)',
      mistLow: 'rgba(22, 15, 24, 0.30)',
      rayColor: '226, 190, 158',
      rayBaseAlpha: 0.12,
      moteCore: '#ffe4ac',
      moteGlow: 'rgba(244, 178, 98, 0.54)',
      rimLight: 'rgba(228, 188, 146, 0.16)',
      fgSilhouette: '#0c070a',
      fgHighlight: 'rgba(132, 96, 74, 0.22)',
      floorPool: 'rgba(218, 174, 124, 0.11)',
      glassTint: 'rgba(236, 208, 196, 0.08)',
      dewColor: 'rgba(242, 224, 208, 0.32)',
      vignetteEdge: 'rgba(9, 6, 12, 0.80)'
    }
  },
  moon: {
    day: {
      mistTop: 'rgba(146, 178, 228, 0)',
      mistMid: 'rgba(132, 168, 222, 0.19)',
      mistLow: 'rgba(22, 36, 66, 0.24)',
      rayColor: '196, 222, 255',
      rayBaseAlpha: 0.16,
      moteCore: '#e8f4ff',
      moteGlow: 'rgba(154, 206, 255, 0.52)',
      rimLight: 'rgba(192, 224, 255, 0.20)',
      fgSilhouette: '#060c18',
      fgHighlight: 'rgba(108, 142, 198, 0.26)',
      floorPool: 'rgba(168, 208, 255, 0.15)',
      glassTint: 'rgba(204, 228, 255, 0.09)',
      dewColor: 'rgba(224, 242, 255, 0.38)',
      vignetteEdge: 'rgba(5, 9, 20, 0.74)'
    },
    night: {
      mistTop: 'rgba(56, 84, 142, 0)',
      mistMid: 'rgba(86, 126, 192, 0.21)',
      mistLow: 'rgba(10, 18, 42, 0.32)',
      rayColor: '170, 210, 255',
      rayBaseAlpha: 0.15,
      moteCore: '#ecf7ff',
      moteGlow: 'rgba(148, 204, 255, 0.60)',
      rimLight: 'rgba(174, 218, 255, 0.20)',
      fgSilhouette: '#040814',
      fgHighlight: 'rgba(96, 138, 202, 0.24)',
      floorPool: 'rgba(148, 198, 255, 0.15)',
      glassTint: 'rgba(190, 222, 255, 0.10)',
      dewColor: 'rgba(220, 240, 255, 0.38)',
      vignetteEdge: 'rgba(3, 6, 16, 0.82)'
    }
  }
};

export function getBiomeAtmosphere(biome, lighting = 'day') {
  const family = ATMOSPHERES[biome] || ATMOSPHERES.forest;
  return lighting === 'night' ? family.night : family.day;
}

export function computeParallaxOffset(look, reduced = false, maxX = 16, maxY = 10) {
  if (reduced || !look || !Number.isFinite(look.x) || !Number.isFinite(look.y)) {
    return {x: 0, y: 0};
  }
  const nx = clamp((look.x - 0.5) * 2, -1, 1);
  const ny = clamp((look.y - 0.5) * 2, -1, 1);
  return {
    x: -nx * maxX,
    y: -ny * maxY
  };
}

export function lerpParallax(current, target, factor = 0.14) {
  const f = clamp(factor, 0, 1);
  const cx = current && Number.isFinite(current.x) ? current.x : 0;
  const cy = current && Number.isFinite(current.y) ? current.y : 0;
  const tx = target && Number.isFinite(target.x) ? target.x : 0;
  const ty = target && Number.isFinite(target.y) ? target.y : 0;
  return {
    x: cx + (tx - cx) * f,
    y: cy + (ty - cy) * f
  };
}

export function computeShadowMetrics(y, jump = 0, scale = 1) {
  const safeScale = Math.max(0.25, Number.isFinite(scale) ? scale : 1);
  const height = Math.max(0, Number.isFinite(jump) ? jump : 0);
  const lift = clamp(height / 150, 0, 1);
  const floorFactor = clamp(((Number.isFinite(y) ? y : 540) - 430) / 90, 0.35, 1);
  return {
    coreRx: 36 * safeScale * (1 - lift * 0.38),
    coreRy: 9 * safeScale * (1 - lift * 0.34),
    outerRx: 62 * safeScale * (1 + lift * 0.16),
    outerRy: 16 * safeScale * (1 + lift * 0.12),
    coreAlpha: clamp(0.46 * (1 - lift * 0.62) * floorFactor, 0.06, 0.54),
    outerAlpha: clamp(0.26 * (1 - lift * 0.5) * floorFactor, 0.04, 0.32)
  };
}

export function computeRayIntensity(baseAlpha, time = 0, index = 0, reduced = false) {
  const safeBase = clamp(Number.isFinite(baseAlpha) ? baseAlpha : 0.12, 0, 1);
  if (reduced) return safeBase;
  const wave = Math.sin(time / (2800 + index * 520) + index * 1.85);
  return safeBase * (0.8 + 0.2 * ((wave + 1) / 2));
}

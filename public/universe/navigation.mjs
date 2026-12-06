export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** One pending startup, including when visibility changes during import. */
export function createSceneLifecycle(load, ready, failed) {
  let pending = null, scene = null, stopped = false;
  return {
    start() {
      if (stopped || scene) return Promise.resolve(scene);
      if (!pending) pending = Promise.resolve().then(load).then(value => {
        if (stopped) { value.dispose(); return null; }
        scene = value; ready(value); return value;
      }).catch(error => { if (!stopped) { stopped = true; failed(error); } return null; });
      return pending;
    },
    dispose() { stopped = true; scene?.dispose(); scene = null; },
  };
}

/** Pointer state is independent of DOM capture; pinch never becomes a click. */
export function createGestureState({rotate, zoom, tap}) {
  const points = new Map();
  let moved = false, start = null, distance = 0;
  const separation = () => { const [a,b] = [...points.values()]; return b ? Math.hypot(a.x-b.x,a.y-b.y) : 0; };
  return {
    get active() { return points.size > 0; },
    down(id,x,y) {
      points.set(id,{x,y});
      if (points.size === 1) { start={x,y}; moved=false; }
      if (points.size > 1) { moved=true; distance=separation(); }
    },
    move(id,x,y) {
      const previous=points.get(id); if (!previous) return false;
      if (start && Math.hypot(x-start.x,y-start.y)>5) moved=true;
      points.set(id,{x,y});
      if (points.size===2) { const next=separation(); if(distance)zoom((distance-next)*.025); distance=next; }
      else if(points.size===1 && moved)rotate(x-previous.x,y-previous.y);
      return true;
    },
    end(id,x,y,cancel=false) {
      if (!points.has(id)) return;
      points.delete(id);
      if (!cancel && !moved && !points.size) tap(x,y);
      if (cancel) moved=true;
      distance=0;
      if(!points.size)start=null;
    },
    clear() { points.clear(); moved=true; start=null; distance=0; },
  };
}

export function createCameraState() {
  const current={yaw:0,pitch:.08,radius:18,x:0,y:0,z:0};
  const target={...current};
  let overviewRadius=18;
  return {
    current,target,
    fit(aspect,mobile) {
      overviewRadius=Math.max((mobile?3.8:7.35)/Math.max(.35,aspect),mobile?5.65:5.05)/Math.tan(22*Math.PI/180)+1.4;
      this.overview();
    },
    overview() { Object.assign(target,{yaw:0,pitch:.08,radius:overviewRadius,x:0,y:0,z:0}); },
    focus(position,radius) { Object.assign(target,{yaw:-.09,pitch:.1,radius:Math.max(6.5,radius*6.8),x:position[0],y:position[1],z:position[2]}); },
    rotate(dx,dy) { target.yaw=clamp(target.yaw-dx*.004,-1.0,1.0); target.pitch=clamp(target.pitch+dy*.003,-.5,.6); },
    zoom(delta) { target.radius=clamp(target.radius+delta,5,overviewRadius*1.45); },
    step(dt,instant=false) {
      let moving=false;const mix=instant?1:1-Math.exp(-dt*7);
      for(const key of Object.keys(current)){const diff=target[key]-current[key];if(Math.abs(diff)>.0005){current[key]+=diff*mix;moving=true;}else current[key]=target[key];}
      return moving;
    },
  };
}

/** Pure keyboard world resolution for digit shortcuts and cyclic marker navigation. */
export function stepWorldId(worldList, currentId, delta) {
  if (!Array.isArray(worldList) || !worldList.length) return null;
  const currentIndex = Math.max(0, worldList.findIndex(w => w.id === currentId));
  const nextIndex = (currentIndex + delta + worldList.length) % worldList.length;
  return worldList[nextIndex]?.id ?? null;
}

export function resolveKeyboardWorld(worldList, currentId, key, {allowArrows = false} = {}) {
  if (!Array.isArray(worldList) || !worldList.length) return null;
  if (/^[0-9]$/.test(String(key))) {
    const idx = Number(key);
    return idx >= 0 && idx < worldList.length ? worldList[idx].id : null;
  }
  if (!allowArrows) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return stepWorldId(worldList, currentId, 1);
  if (key === 'ArrowLeft' || key === 'ArrowUp') return stepWorldId(worldList, currentId, -1);
  if (key === 'Home') return worldList[0].id;
  if (key === 'End') return worldList[worldList.length - 1].id;
  return null;
}

/** Computes a point on an inclined circular orbit around [0,0,0]. */
export function computeOrbitalPosition(radius, angleDeg, tiltDeg = 32) {
  if (!radius) return [0, 0, 0];
  const a = (angleDeg * Math.PI) / 180;
  const t = (tiltDeg * Math.PI) / 180;
  const x = radius * Math.cos(a);
  const s = radius * Math.sin(a);
  const y = s * Math.sin(t);
  const z = -s * Math.cos(t);
  return [
    Number(x.toFixed(3)) || 0,
    Number(y.toFixed(3)) || 0,
    Number(z.toFixed(3)) || 0,
  ];
}

/** Generates closed-loop [x,y,z] vertices for a structured circular orbit ring. */
export function buildOrbitRingPoints(radius, tiltDeg = 32, segments = 128) {
  const count = Math.max(16, segments);
  const points = [];
  for (let i = 0; i <= count; i++) {
    points.push(computeOrbitalPosition(radius, (i / count) * 360, tiltDeg));
  }
  return points;
}

/** Wheel zooms the 3D orbit only when interactive mode is unlocked or Ctrl/Cmd (pinch) is held. */
export function shouldConsumeOrbitWheel({interactive = false, ctrlKey = false, metaKey = false} = {}) {
  return Boolean(interactive || ctrlKey || metaKey);
}

/** Determines whether a stage pointerdown may drag-rotate or only tap-select to keep Vision Pro / touch scrolling free. */
export function resolveStagePointerMode({interactive = false, pointerType = 'mouse', button = 0} = {}) {
  if (pointerType === 'mouse') {
    return button === 0 ? 'drag' : 'ignore';
  }
  return interactive ? 'drag' : 'tap-only';
}


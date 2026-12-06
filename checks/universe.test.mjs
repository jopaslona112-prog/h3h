import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const html=await readFile(new URL('public/index.html',root),'utf8');
const css=await readFile(new URL('public/universe/universe.css',root),'utf8');
const js=await readFile(new URL('public/universe/universe.mjs',root),'utf8');
const config=await readFile(new URL('public/universe/worlds.mjs',root),'utf8');
const {worlds}=await import('../public/universe/worlds.mjs');
const {createCameraState,createGestureState,createSceneLifecycle,resolveStagePointerMode,shouldConsumeOrbitWheel}=await import('../public/universe/navigation.mjs');
const {disposeScene}=await import('../public/universe/scene.mjs');
const THREE=await import('../public/cosmic/vendor/three.module.js');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'unique HTML element IDs');
for(const asset of ['public/cosmic/main.mjs','public/micro.html','public/spider/index.html','public/admin/index.html','public/universe/universe.css','public/universe/universe.mjs'])await access(new URL(asset,root));
for(const link of ['#cosmic','micro.html?from=site','spider/','#projects','https://www.twitch.tv/holy3holy','https://holy3holy-dev.github.io/nomera/'])assert.ok(worlds.some(w=>w.href===link),`Missing world link ${link}`);
for(const id of ['universeShell','universeStage','universeCanvas','universeControl','universeQuality','universeWorldTitle','universeWorldText','universeOpen','universeZoomIn','universeZoomOut','universeReset'])assert.ok(html.includes(`id="${id}"`),`Missing ${id}`);
for(const name of ['cosmic','micro','spider','labs','streams','home','nomera']){
 assert.ok(html.includes(`data-world="${name}"`),`Missing marker ${name}`);
 assert.ok(config.includes(`id:'${name}'`),`Missing world data ${name}`);
}
assert.ok(js.includes('IntersectionObserver'),'lazy Three.js initialization');
assert.ok((await readFile(new URL('public/universe/scene.mjs',root),'utf8')).includes('webglcontextlost'),'WebGL fallback');
assert.ok(js.includes('pointercancel'),'touch cleanup');
assert.ok(js.includes('localStorage.setItem(qualityKey'),'graphics preference');
assert.ok(css.includes('max-width:650px'),'mobile presentation');
assert.ok(css.includes('touch-action:pan-x pan-y'),'scroll-safe default touch-action for Vision Pro and touch devices');
assert.ok(css.includes('.universe-shell.is-orbit-control .universe-stage{touch-action:none}'),'explicit 3D control unlocks full touch gestures');
assert.ok(html.includes('id="c3canvas"')&&html.includes('id="letterForm"'),'existing Cosmic and letter preserved');
// Two observer callbacks while import is pending must share exactly one startup.
let release,loads=0,ready=0,disposed=0;
const pending=new Promise(resolve=>release=resolve);
const lifecycle=createSceneLifecycle(()=>{loads++;return pending;},()=>ready++,()=>assert.fail('unexpected startup failure'));
const a=lifecycle.start(),b=lifecycle.start();assert.equal(a,b);await Promise.resolve();assert.equal(loads,1);
release({dispose(){disposed++;}});await a;assert.equal(ready,1);await lifecycle.start();assert.equal(loads,1);
lifecycle.dispose();lifecycle.dispose();assert.equal(disposed,1);
let releaseLate,lateDisposed=0;
const late=createSceneLifecycle(()=>new Promise(resolve=>releaseLate=resolve),()=>assert.fail('disposed mount became ready'),()=>assert.fail('unexpected error'));
const lateStart=late.start();await Promise.resolve();late.dispose();releaseLate({dispose(){lateDisposed++;}});await lateStart;assert.equal(lateDisposed,1);
let failures=0;const failed=createSceneLifecycle(()=>{throw Error('No WebGL');},()=>assert.fail('invalid scene'),()=>failures++);
await failed.start();await failed.start();assert.equal(failures,1,'failed init does not loop');

let taps=0,rotations=0,zoom=0;
const gestures=createGestureState({rotate(){rotations++;},zoom(value){zoom+=value;},tap(){taps++;}});
gestures.down(1,30,30);gestures.end(1,30,30);assert.equal(taps,1);
gestures.down(1,30,30);gestures.move(1,60,30);gestures.end(1,60,30);assert.equal(taps,1);assert.equal(rotations,1);
gestures.down(2,30,30);gestures.down(3,100,30);gestures.end(2,30,30);gestures.end(3,100,30);assert.equal(taps,1,'two-finger tap never selects a planet');
gestures.down(4,30,30);gestures.down(5,100,30);gestures.move(5,130,30);assert.ok(zoom<0);gestures.end(4,30,30,true);gestures.end(5,130,30,true);assert.equal(gestures.active,false);
gestures.down(6,0,0);gestures.clear();assert.equal(gestures.move(6,30,30),false);assert.equal(taps,1);
assert.equal(shouldConsumeOrbitWheel({interactive:false,ctrlKey:false,metaKey:false}),false,'normal wheel scrolls page instead of zooming orbit');
assert.equal(shouldConsumeOrbitWheel({interactive:false,ctrlKey:true}),true,'Ctrl/pinch wheel zooms orbit');
assert.equal(shouldConsumeOrbitWheel({interactive:false,metaKey:true}),true,'Meta+wheel zooms orbit');
assert.equal(shouldConsumeOrbitWheel({interactive:true,ctrlKey:false}),true,'interactive 3D mode allows wheel zoom');
assert.equal(resolveStagePointerMode({interactive:false,pointerType:'touch',button:0}),'tap-only','touch/Vision Pro drag yields to page scrolling by default');
assert.equal(resolveStagePointerMode({interactive:true,pointerType:'touch',button:0}),'drag','touch/Vision Pro drags orbit when 3D-control mode is active');
assert.equal(resolveStagePointerMode({interactive:false,pointerType:'mouse',button:0}),'drag','desktop mouse left-drag rotates orbit');
assert.equal(resolveStagePointerMode({interactive:false,pointerType:'mouse',button:2}),'ignore','non-primary mouse button ignored');

const camera=createCameraState();camera.fit(.6,true);const overview=camera.target.radius;camera.focus([2,3,1],1);camera.step(1,true);assert.deepEqual([camera.current.x,camera.current.y,camera.current.z],[2,3,1]);camera.zoom(-100);assert.equal(camera.target.radius,5);camera.overview();assert.equal(camera.target.radius,overview);camera.step(1,true);assert.equal(camera.current.x,0);
assert.equal(new Set(worlds.map(w=>w.id)).size,7);
// Nomera keeps its existing origin and is reachable outside the WebGL map too.
const nomera=worlds.find(w=>w.id==='nomera');assert.equal(nomera.external,true);
const launches=[...html.matchAll(/<a\b[^>]*href="https:\/\/holy3holy-dev\.github\.io\/nomera\/"[^>]*>/g)];
assert.equal(launches.length,3,'header, game card and workshop launch Nomera');
for(const [anchor] of launches){assert.match(anchor,/target="_blank"/);assert.match(anchor,/rel="noopener noreferrer"/);}
for(const mobile of [false,true]){
 const position=new THREE.Vector3(...(mobile?nomera.mobile:nomera.pos));
 for(const other of worlds.filter(w=>w!==nomera))assert.ok(position.distanceTo(new THREE.Vector3(...(mobile?other.mobile:other.pos)))>nomera.radius+other.radius+.25,'Nomera is separate from '+other.id);
}
for(const [w,h] of [[320,520],[390,560],[844,528],[1280,558]]){
 const rig=createCameraState();rig.fit(w/h,w<600);rig.step(1,true);const c=rig.current;
 const view=new THREE.PerspectiveCamera(44,w/h,.1,1000);view.position.set(0,c.radius*Math.sin(c.pitch),c.radius*Math.cos(c.pitch));view.lookAt(0,0,0);view.updateMatrixWorld();
 const label=new THREE.Vector3(...(w<600?nomera.mobile:nomera.pos));label.y-=nomera.radius+.38;label.project(view);
 assert.ok(Math.abs(label.x)<.9&&Math.abs(label.y)<.9&&label.z>-1&&label.z<1,'Nomera label in overview at '+w+'px');
}
const gpuScene=new THREE.Scene(),geometry=new THREE.SphereGeometry(),texture=new THREE.Texture(),material=new THREE.MeshBasicMaterial({map:texture});
const shader=new THREE.ShaderMaterial({uniforms:{map:{value:texture}}});let geometryDisposals=0,textureDisposals=0,materialDisposals=0;
geometry.addEventListener('dispose',()=>geometryDisposals++);texture.addEventListener('dispose',()=>textureDisposals++);material.addEventListener('dispose',()=>materialDisposals++);
gpuScene.add(new THREE.Mesh(geometry,material),new THREE.Mesh(geometry,material),new THREE.Mesh(geometry,shader));disposeScene(gpuScene);
assert.equal(geometryDisposals,1);assert.equal(textureDisposals,1);assert.equal(materialDisposals,1);assert.equal(gpuScene.children.length,0);
console.log('PASS: Universe routes/UI; single-flight startup, late disposal and failure; drag/tap/pinch/cancel isolation; camera focus/reset/zoom; shared GPU resources disposed once. Real-device touch remains a separate check.');

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const build=spawnSync(process.execPath,['scripts/build-pages.mjs'],{cwd:root,encoding:'utf8',env:{...process.env,H3H_BACKEND_URL:'https://iridescent-lolly-73cae4.netlify.app',PAGES_BASE_PATH:'/h3h/'}});
assert.equal(build.status,0,build.stderr);
const {Me,_e}=await import('../dist-pages/spider/game/store.mjs');
globalThis.document={baseURI:'https://jopaslona112-prog.github.io/h3h/spider/'};
globalThis.window={};
try {
 for(const item of Object.values(_e)){
  const url=new URL(Me(item.image));
  assert.equal(url.pathname,'/h3h/spider/'+item.image);
  assert.ok(existsSync(new URL('../dist-pages/'+url.pathname.slice('/h3h/'.length),import.meta.url)),url.pathname);
 }
 for(const name of ['collection.mjs','habitat.mjs']){
  const text=readFileSync(new URL('../dist-pages/spider/game/'+name,import.meta.url),'utf8');
  assert.ok(!text.includes("Me('/h3h/assets/"),name+' must pass game-relative assets');
 }
}finally{delete globalThis.document;delete globalThis.window;}
console.log('PASS: generated Pages food images resolve to existing terrarium assets under /h3h/spider/.');

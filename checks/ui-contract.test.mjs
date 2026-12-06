import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
for(const [htmlPath,jsPath] of [['public/index.html','public/cosmic/main.mjs'],['public/admin/index.html','public/admin/admin.mjs']]){
 const html=await readFile(new URL(htmlPath,root),'utf8'),js=await readFile(new URL(jsPath,root),'utf8');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,`Duplicate ids in ${htmlPath}`);
 const dynamic=new Set(['c3quality','c3export','c3import','c3hudMode','c3flightZoom','c3mouseMode','c3musicSelect','c3musicVolume','c3fxVolume','c3listen','c3testFx','c3soundToggle','c3musicPercent','c3fxPercent']);
 for(const match of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(match[1])||dynamic.has(match[1]),`Missing ${match[1]}`);
 for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)){
  const href=match[1];if(/^(?:https?:|\/|mailto:)/.test(href))continue;
  await access(new URL(href,new URL(htmlPath,root)));
 }
}
console.log('PASS: UI IDs are unique; wired controls and relative assets exist.');

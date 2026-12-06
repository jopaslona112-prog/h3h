import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readStoredZip,checkArchive,uploadRelease,netlifyClient} from '../tools/deploy-client.mjs';
const release=JSON.parse(await readFile(new URL('../VERSION.json',import.meta.url),'utf8'));
const major=release.version.split('.')[0];
const bytes=await readFile(new URL(`../../deliverables/H3H_Netlify_v${major}.zip`,import.meta.url));
const files=readStoredZip(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const expectedFunctions=['admin-auth','content','health','letter','media','visit'];
const manifest=await checkArchive(files);assert.deepEqual(manifest.functions.map(item=>item.name).sort(),expectedFunctions);assert.ok(manifest.assets.length>30);
const calls=[],uploads=[];
const api=async(path,options={})=>{
  calls.push(path);
  if(options.method==='POST'){
    assert.equal(options.json.draft,false);assert.deepEqual(Object.keys(options.json.functions).sort(),expectedFunctions);
    assert.equal(options.json.functions_config.letter.build_data.runtimeAPIVersion,2);
    assert.deepEqual(options.json.functions_config.letter.traffic_rules.action.config.aggregate.keys,[{type:'ip'}]);
    assert.ok(!Object.keys(options.json.files).some(p=>p.includes('bot-config')||p.includes('/netlify/')));
    return {id:'test-deploy',state:'uploading',required:manifest.assets.map(a=>a.sha),required_functions:manifest.functions.map(f=>f.sha)};
  }
  if(options.method==='PUT'){uploads.push(path);assert.ok(options.body.byteLength>0);return {};}
  return {id:'test-deploy',state:'ready',ssl_url:'https://example.netlify.app'};
};
const result=await uploadRelease(api,'test-site',manifest,files,()=>{},async()=>{});
assert.equal(result.state,'ready');assert.equal(uploads.filter(p=>p.includes('/functions/')).length,expectedFunctions.length);assert.ok(uploads.filter(p=>p.includes('/functions/')).every(p=>p.includes('runtime=nodejs22.x')&&p.includes('invocation_mode=stream')));
let authorization;const request=netlifyClient('fake-token',async(url,options)=>{assert.ok(url.startsWith('https://api.netlify.com/api/v1/'));authorization=options.headers.Authorization;return new Response('{"id":"test"}');});
assert.equal((await request('/sites')).id,'test');assert.equal(authorization,'Bearer fake-token');await assert.rejects(()=>request('https://evil.test'),/адрес/);
const damaged=new Map(files);damaged.set('public/app.mjs',new TextEncoder().encode('damaged'));await assert.rejects(()=>checkArchive(damaged),/Повреждён/);
console.log(`PASS: complete ZIP parsing, checksums for ${manifest.assets.length} public assets + ${expectedFunctions.length} modern functions, Netlify upload contract, IP limits and no server source in public upload. Deployment API mocked.`);

import {zipFunctions} from '@netlify/zip-it-and-ship-it';
import {mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=process.cwd(), dest=root+'/.netlify/pages-backend';
await mkdir(dest+'/functions',{recursive:true});
const result=await zipFunctions(root+'/netlify/functions',dest+'/functions',{config:{'*':{nodeBundler:'esbuild',nodeVersion:'22'}},basePath:root});
const check=spawnSync(process.env.PYTHON||'python',[root+'/scripts/check_function_bundles.py',dest+'/functions'],{encoding:'utf8'});
if(check.status!==0)throw Error(check.stderr||check.stdout);console.log(check.stdout.trim());
const files={};const assets=[];const functions=[];
const hash=(data,type)=>createHash(type).update(data).digest('hex');
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const file=dir+'/'+e.name;if(e.isDirectory()){await walk(file);continue;}const source=file.slice(root.length+1);files[source]=Buffer.from(await readFile(file)).toString('base64');assets.push({source,path:'/'+source.slice(7),sha:hash(Buffer.from(files[source],'base64'),'sha1')});}}
await walk(root+'/public');
for(const f of result){const source='release/functions/'+f.name+'.zip';const bytes=await readFile(f.path);files[source]=bytes.toString('base64');const config={build_data:f.buildData,priority:f.priority};if(f.trafficRules){const t=f.trafficRules.action;config.traffic_rules={action:{type:t.type,config:{rate_limit_config:{algorithm:t.config.rateLimitConfig.algorithm,window_size:t.config.rateLimitConfig.windowSize,window_limit:t.config.rateLimitConfig.windowLimit},aggregate:t.config.aggregate}}};}functions.push({name:f.name,source,sha:hash(bytes,'sha256'),runtime:f.runtimeVersion||f.runtime,invocationMode:f.invocationMode,config});}
const manifest={format:'h3h-netlify-1',version:'H3H v19 - GitHub Pages public API',assets,functions};
await writeFile(dest+'/upload.json',JSON.stringify({manifest,files}));
console.log('Backend prepared; public assets:',assets.length,'functions:',functions.length);

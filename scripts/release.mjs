import {zipFunctions} from '@netlify/zip-it-and-ship-it';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {BOT_TOKEN} from '../netlify/lib/bot-config.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const sourcePath=file=>relative(root,file).split(sep).join('/');
const releaseInfo=JSON.parse(await readFile(root+'/VERSION.json','utf8'));
const version=releaseInfo.label; const archiveName='H3H_Netlify_v'+releaseInfo.version.split('.')[0]+'.zip';
const reuse=process.argv.includes('--reuse-functions');
const results=reuse?[]:await zipFunctions(root+'/netlify/functions',root+'/release/functions',{config:{'*':{nodeBundler:'esbuild',nodeVersion:'22'}},basePath:root});
const startupCheck=spawnSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),[root+'/scripts/check_function_bundles.py',root+'/release/functions'],{encoding:'utf8'});
if(startupCheck.status!==0)throw Error('Compiled function startup verification failed: '+startupCheck.stderr);
console.log(startupCheck.stdout.trim());
const files=async dir=>{const out=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isSymbolicLink())throw Error('Symlink in release');out.push(...(e.isDirectory()?await files(dir+'/'+e.name):[dir+'/'+e.name]));}return out.sort();};
const hash=(bytes,algorithm)=>createHash(algorithm).update(bytes).digest('hex');
const assets=[];
for(const file of await files(root+'/public')){const bytes=await readFile(file);if(BOT_TOKEN&&bytes.includes(Buffer.from(BOT_TOKEN)))throw Error('Server token found in public assets');const source=sourcePath(file);assets.push({source,path:'/'+source.slice(7),sha:hash(bytes,'sha1')});}
const functions=reuse?JSON.parse(await readFile(root+'/deploy-manifest.json','utf8')).functions:[];
if(reuse){
  const baseline=JSON.parse(await readFile(root+'/release/backend-sources.json','utf8'));
  const actual=await files(root+'/netlify');
  if(actual.length!==Object.keys(baseline).length)throw Error('Backend source inventory changed; rebuild functions');
  for(const file of actual)if(hash(await readFile(file),'sha256')!==baseline[sourcePath(file)])throw Error('Backend source changed; rebuild functions');
  for(const f of functions)if(hash(await readFile(root+'/'+f.source),'sha256')!==f.sha)throw Error('Function bundle changed; rebuild functions');
}
else await writeFile(root+'/release/backend-sources.json',JSON.stringify(Object.fromEntries(await Promise.all((await files(root+'/netlify')).map(async file=>[sourcePath(file),hash(await readFile(file),'sha256')]))),null,2));
for(const f of results){
  const config={build_data:f.buildData,priority:f.priority};
  if(f.trafficRules){const t=f.trafficRules.action;config.traffic_rules={action:{type:t.type,config:{rate_limit_config:{algorithm:t.config.rateLimitConfig.algorithm,window_size:t.config.rateLimitConfig.windowSize,window_limit:t.config.rateLimitConfig.windowLimit},aggregate:t.config.aggregate}}};}
  functions.push({name:f.name,source:sourcePath(f.path),sha:hash(await readFile(f.path),'sha256'),runtime:f.runtimeVersion||f.runtime,invocationMode:f.invocationMode,config});
}
await writeFile(root+'/deploy-manifest.json',JSON.stringify({format:'h3h-netlify-1',version,assets,functions},null,2));
const out=resolve(root,'../deliverables');await mkdir(out,{recursive:true});
const include=['public','netlify','checks','tools','scripts','AGENTS.md','PROJECT_VISION.md','ROADMAP.md','TASKS.md','CODEX_HANDOFF.md','AUDIT_REPORT.md','V16_REPORT.md','V17_REPORT.md','V18_REPORT.md','V19_REPORT.md','START_HERE.md','NETLIFY_REDEPLOY.md','README_RU.md','CHANGELOG.md','PROJECT_RULES.md','VERSION.json','netlify.toml','.env.example','package.json','package-lock.json','deploy-manifest.json','release/functions','release/backend-sources.json'];
const result=spawnSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),['-c',`import sys,json,zipfile,pathlib
d=json.load(sys.stdin);root=pathlib.Path(d['root']);out=pathlib.Path(d['out'])
with zipfile.ZipFile(out/d['archiveName'],'w',compression=zipfile.ZIP_STORED) as z:
 for entry in d['include']:
  p=root/entry
  for f in sorted(p.rglob('*')) if p.is_dir() else [p]:
   if f.is_file(): z.write(f,f.relative_to(root))
print('Archive built')`],{input:JSON.stringify({root,out,include,archiveName}),encoding:'utf8'});
if(result.status!==0)throw Error(result.stderr);
console.log(JSON.stringify({version,publicFiles:assets.length,functions:functions.length,output:out}));

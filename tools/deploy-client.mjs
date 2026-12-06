const API='https://api.netlify.com/api/v1';
export function readStoredZip(buffer) {
  const view=new DataView(buffer),bytes=new Uint8Array(buffer),decoder=new TextDecoder();let end=-1;
  for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
  if(end<0)throw Error('Не удалось прочитать ZIP');
  const count=view.getUint16(end+10,true);let offset=view.getUint32(end+16,true);const files=new Map();
  if(count>5000)throw Error('Слишком много файлов');
  for(let i=0;i<count;i++){
    if(view.getUint32(offset,true)!==0x02014b50)throw Error('Повреждён ZIP');
    const method=view.getUint16(offset+10,true),size=view.getUint32(offset+20,true),nameLen=view.getUint16(offset+28,true),extra=view.getUint16(offset+30,true),comment=view.getUint16(offset+32,true),local=view.getUint32(offset+42,true);
    const name=decoder.decode(bytes.subarray(offset+46,offset+46+nameLen));
    if(name.includes('..')||name.startsWith('/')||name.includes('\\')||files.has(name))throw Error('Недопустимый путь в архиве');
    if(method!==0)throw Error('Нужен исходный ZIP H3H, без повторного сжатия');
    if(view.getUint32(local,true)!==0x04034b50)throw Error('Повреждён файл в ZIP');
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    if(start+size>buffer.byteLength)throw Error('ZIP обрезан');
    files.set(name,bytes.subarray(start,start+size));offset+=46+nameLen+extra+comment;
  }
  return files;
}
const hex=buffer=>[...new Uint8Array(buffer)].map(n=>n.toString(16).padStart(2,'0')).join('');
export async function checkArchive(files) {
  if(!files.has('deploy-manifest.json'))throw Error('Это не архив H3H для загрузчика');
  const manifest=JSON.parse(new TextDecoder().decode(files.get('deploy-manifest.json')));
  if(manifest.format!=='h3h-netlify-1'||!Array.isArray(manifest.assets)||!Array.isArray(manifest.functions))throw Error('Неверный формат H3H');
  for(const item of [...manifest.assets,...manifest.functions]){
    const bytes=files.get(item.source);if(!bytes)throw Error('В ZIP не хватает файла: '+item.source);
    const isFunction=manifest.functions.includes(item);
    if(isFunction?!/^release\/functions\/[a-z-]+\.zip$/.test(item.source):!item.source.startsWith('public/')||!item.path.startsWith('/')||item.path.slice(1)!==item.source.slice(7))throw Error('Неверный путь загрузки');
    const digest=hex(await crypto.subtle.digest(isFunction?'SHA-256':'SHA-1',bytes));if(digest!==item.sha)throw Error('Повреждён файл: '+item.source);
  }
  if(!manifest.assets.some(a=>a.path==='/index.html')||!['visit','letter','health','admin-auth','content','media'].every(name=>manifest.functions.some(f=>f.name===name)))throw Error('Неполный сайт');
  return manifest;
}
export function netlifyClient(token, transport=fetch) {
  return async (path,options={})=>{
    if(!path.startsWith('/')||path.includes('://'))throw Error('Недопустимый адрес API');
    const headers={Authorization:`Bearer ${token}`,...options.headers};
    if(options.json!==undefined){headers['Content-Type']='application/json';options.body=JSON.stringify(options.json);delete options.json;}
    const response=await transport(API+path,{...options,headers,signal:AbortSignal.timeout(60000),redirect:'error'});
    const raw=await response.text();let value;try{value=raw?JSON.parse(raw):{};}catch{value={};}
    if(!response.ok)throw Error(`Netlify: HTTP ${response.status}${response.status===401?' — проверь токен':response.status===403?' — нет доступа к этому проекту':response.status===429?' — слишком частые запросы':''}`);
    return value;
  };
}
export async function uploadRelease(api,siteId,manifest,files,onProgress=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms))) {
  const config={};for(const f of manifest.functions)config[f.name]=f.config;
  onProgress('Создаём публикацию…');
  let deploy=await api(`/sites/${encodeURIComponent(siteId)}/deploys`,{method:'POST',json:{files:Object.fromEntries(manifest.assets.map(a=>[a.path,a.sha])),functions:Object.fromEntries(manifest.functions.map(f=>[f.name,f.sha])),functions_config:config,draft:false,title:manifest.version}});
  if(!deploy.id)throw Error('Netlify не вернул номер публикации');
  const id=encodeURIComponent(deploy.id);
  for(let i=0;deploy.state==='preparing'&&i<60;i++){await pause(2000);deploy=await api(`/deploys/${id}`);}
  if(deploy.state==='error')throw Error('Netlify отклонил подготовку публикации');
  if(deploy.state==='preparing')throw Error('Подготовка не завершилась. Проверь раздел Deploys в Netlify.');
  const required=new Set(deploy.required||[]),functions=new Set(deploy.required_functions||[]);
  const uploads=[];
  for(const asset of manifest.assets)if(required.has(asset.sha)){required.delete(asset.sha);uploads.push({url:`/deploys/${id}/files${asset.path.split('/').map(encodeURIComponent).join('/')}`,source:asset.source});}
  for(const f of manifest.functions)if(functions.has(f.sha)){functions.delete(f.sha);uploads.push({url:`/deploys/${id}/functions/${encodeURIComponent(f.name)}?runtime=${encodeURIComponent(f.runtime)}&invocation_mode=${encodeURIComponent(f.invocationMode)}`,source:f.source});}
  if(required.size||functions.size)throw Error('Netlify запросил неизвестные файлы');
  let completed=0;
  for(const item of uploads){onProgress(`Загрузка ${++completed} / ${uploads.length}`);let lastError;for(let attempt=0;attempt<3;attempt++){try{await api(item.url,{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:files.get(item.source)});lastError=null;break;}catch(e){lastError=e;if(attempt<2)await pause(1500);}}if(lastError)throw lastError;}
  for(let i=0;i<120;i++){
    deploy=await api(`/deploys/${id}`);onProgress('Netlify публикует сайт… '+(deploy.state||''));
    if(deploy.state==='ready')return deploy;
    if(deploy.state==='error')throw Error('Ошибка публикации. Открой Deploys в Netlify для диагностики.');
    await pause(2500);
  }
  throw Error('Ожидание истекло. Публикация может продолжаться — проверь Deploys в Netlify перед повтором.');
}

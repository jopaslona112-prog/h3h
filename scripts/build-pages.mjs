import {cp, mkdir, readdir, readFile, writeFile, rm} from 'node:fs/promises';
import {resolve, join, extname} from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = join(root, 'dist-pages');
const prefix = process.env.PAGES_BASE_PATH || '/h3h/';
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(prefix)) throw Error('PAGES_BASE_PATH must start and end with /');
const api = new URL(process.env.H3H_BACKEND_URL || 'http://missing.invalid');
if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
  throw Error('Set H3H_BACKEND_URL to the HTTPS origin of the deployed backend');
}
const backend = api.origin;
const buildId = String(process.env.GITHUB_SHA || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
await rm(out, {recursive:true, force:true});
await cp(join(root,'public'), out, {recursive:true});
const names = (await readdir(join(root,'public'))).filter(n => !n.startsWith('_'));
const escaped = names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
const roots = new RegExp('(["\'`(=])/(' + escaped + ')(?=[/"\'`?#)\\s])', 'g');
async function visit(dir) {
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    const file=join(dir,entry.name);
    if(entry.isDirectory()){ await visit(file); continue; }
    if(!['.html','.mjs','.js','.css'].includes(extname(file)))continue;
    let text=await readFile(file,'utf8');
    text=text.replace(/(["'`])\/api\//g, '$1'+backend+'/api/');
    text=text.replace(/(["'`])\/media\//g, '$1'+backend+'/media/');
    text=text.replace(roots, '$1'+prefix+'$2');
    // Refresh the whole ES module graph after each deployment, including cached game modules.
    text=text.replace(/(from\s*['"]|import\s*\(\s*['"]|import\s*['"])([^'"]+\.mjs)(['"])/g,
      (all, lead, path, quote) => /^https?:/.test(path) ? all : lead + path + '?v=' + buildId + quote);
    text=text.replace(/(src=["'])([^"']+\.(?:mjs|js))(["'])/g,
      (all, lead, path, quote) => /^https?:/.test(path) ? all : lead + path + '?v=' + buildId + quote);
    text=text.replace(/(href=["'])\/(?=["'#?])/g, '$1'+prefix);
    await writeFile(file,text);
  }
}
await visit(out);
// The editor runs on the backend origin so its HttpOnly session remains first party.
await mkdir(join(out,'admin'),{recursive:true});
await writeFile(join(out,'admin/index.html'), `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Р РµРґР°РєС‚РѕСЂ H3H</title><meta http-equiv="refresh" content="0;url=${backend}/admin/"><a href="${backend}/admin/">РћС‚РєСЂС‹С‚СЊ СЂРµРґР°РєС‚РѕСЂ</a></html>`);
await writeFile(join(out,'.nojekyll'),'');
console.log('Pages artifact prepared:',out,'base:',prefix,'backend:',backend);

import http from 'node:http';
import {readFile, stat, realpath} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = await realpath(fileURLToPath(new URL('../public', import.meta.url)));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const types = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const withinRoot = path => path === root || path.startsWith(root + sep);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
      res.writeHead(503, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false,error:'LOCAL_PREVIEW_BACKEND_DISABLED'})); return;
    }
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405); res.end(); return;}
    let file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!withinRoot(file)) {res.writeHead(403); res.end(); return;}
    file = await realpath(file);
    if (!withinRoot(file)) {res.writeHead(403); res.end(); return;}
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {res.writeHead(301, {Location:url.pathname + '/' + url.search}); res.end(); return;}
      file = await realpath(resolve(file, 'index.html'));
      if (!withinRoot(file)) {res.writeHead(403); res.end(); return;}
    }
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {res.writeHead(404); res.end('Not found');}
});
server.on('error', error => {console.error(`Preview failed: ${error.code}`); process.exitCode=1;});
server.listen(port, host, () => console.log(`H3H local preview: http://${host}:${port} (backend disabled)`));

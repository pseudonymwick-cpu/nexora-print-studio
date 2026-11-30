import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(fileURLToPath(new URL('./dist/', import.meta.url)));
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.json':'application/json', '.ttf':'font/ttf', '.png':'image/png', '.jpeg':'image/jpeg', '.jpg':'image/jpeg', '.txt':'text/plain' };
const server = http.createServer(async (req,res) => {
  if (req.headers.host !== '127.0.0.1:4328' && req.headers.host !== 'localhost:4328') { res.writeHead(403); return res.end(); }
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
  if (req.url === '/health') { res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({app:'nexora-print-studio',version:'0.1.0'})); }
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) throw Error();
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type':mime[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-cache', 'Cross-Origin-Resource-Policy':'same-origin', 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end('Nicht gefunden'); }
});
server.on('error',e => { console.error(e.code === 'EADDRINUSE' ? 'Port 4328 ist bereits belegt. Eventuell läuft Print Studio bereits.' : e.message); process.exit(1); });
server.listen(4328,'127.0.0.1',()=>console.log('Nexora Print Studio: http://127.0.0.1:4328'));

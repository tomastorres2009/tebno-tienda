const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { handler } = require('./lib/store-handler');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8888);

const MIME = {
  '.html':'text/html; charset=utf-8',
  '.js':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml',
  '.json':'application/json; charset=utf-8',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.webp':'image/webp',
  '.ico':'image/x-icon',
  '.txt':'text/plain; charset=utf-8'
};

function safeJoin(root, pathname){
  const target = path.normalize(path.join(root, pathname.replace(/^\/+/, '')));
  return target.startsWith(root) ? target : null;
}

function readRequestBody(req){
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if(raw.length > 2 * 1024 * 1024){
        reject(new Error('Solicitud demasiado grande'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

async function sendFunction(req, res, url){
  const body = await readRequestBody(req).catch((error) => null);
  const result = await handler({
    httpMethod:req.method,
    body:body || '',
    headers:req.headers,
    queryStringParameters:Object.fromEntries(url.searchParams.entries())
  });
  res.writeHead(result.statusCode || 200, result.headers || {});
  res.end(result.body || '');
}

async function serveFile(res, filePath, fallbackToIndex){
  try {
    let stats = await fsp.stat(filePath);
    if(stats.isDirectory()){
      filePath = path.join(filePath, 'index.html');
      stats = await fsp.stat(filePath);
    }
    const ext = path.extname(filePath).toLowerCase();
    const content = await fsp.readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
    });
    res.end(content);
  } catch (error) {
    if(fallbackToIndex){
      return serveFile(res, path.join(ROOT, 'index.html'), false);
    }
    res.writeHead(404, { 'content-type':'text/plain; charset=utf-8' });
    res.end('No encontrado');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if(url.pathname === '/.netlify/functions/store' || url.pathname === '/api/store'){
      return await sendFunction(req, res, url);
    }

    let pathname = decodeURIComponent(url.pathname || '/');
    if(pathname === '/') pathname = '/index.html';
    const target = safeJoin(ROOT, pathname);
    if(!target){
      res.writeHead(403, { 'content-type':'text/plain; charset=utf-8' });
      return res.end('Ruta no permitida');
    }
    const fallbackToIndex = !path.extname(target);
    return await serveFile(res, target, fallbackToIndex);
  } catch (error) {
    res.writeHead(500, { 'content-type':'text/plain; charset=utf-8' });
    res.end(error.message || 'Error interno');
  }
});

server.listen(PORT, () => {
  console.log(`TeBno listo en http://localhost:${PORT}`);
});

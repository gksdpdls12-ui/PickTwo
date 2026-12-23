import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {createHandler} from '../server/handler.js';
import {memoryStore} from './memory.mjs';
import '../public/designs.js';
const handle = createHandler({store:memoryStore(),config:globalThis.PickTwoPoll});
const mime = {'.jpeg':'image/jpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff':'font/woff','.svg':'image/svg+xml','.txt':'text/plain'};
const args = process.argv.slice(2);
const param = (name, fallback) => args.includes(name) ? args[args.indexOf(name)+1] : fallback;
const port = Number(param('--port',process.env.PORT || 3000));
const host = param('--host',process.env.HOST || '127.0.0.1');
createServer(async(req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname === '/api/poll') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const response = await handle(new Request(url, {method:req.method,headers:req.headers,body:chunks.length ? Buffer.concat(chunks) : undefined}));
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!/^\/[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(path)) throw Error();
    const file = await readFile(new URL('../public'+path,import.meta.url));
    res.writeHead(200,{'Content-Type':mime[extname(path)] || 'application/octet-stream','Cache-Control':'no-store'});
    res.end(file);
  } catch {res.writeHead(404);res.end('Not found');}
}).listen(port,host,()=>console.log('PickTwo dev — http://'+host+':'+port));

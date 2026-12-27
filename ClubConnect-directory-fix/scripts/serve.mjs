import './proxy.mjs';
// Loopback-only dev server. It never serves repository files or the live discovery route.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import demo from '../netlify/functions/demo.mjs';
import './build.mjs';
process.env.CONTEXT = 'dev';
const files = new Set([
  'index.html',
  'demo.html',
  'demo.js',
  'demo.css',
  'app.js',
  'styles.css',
  'clubs.json',
  'config.js',
  'ClubConnect-Demo.html',
]);
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
};
createServer(async (req, res) => {
  try {
    const path = req.url;
    if (path === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    if (path === '/.netlify/functions/demo' && req.method === 'POST') {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 512) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const response = await demo(
        new Request('http://localhost' + path, {
          method: 'POST',
          headers: req.headers,
          body: Buffer.concat(chunks),
        }),
      );
      res
        .writeHead(response.status, Object.fromEntries(response.headers))
        .end(await response.text());
      return;
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (req.method !== 'GET' || !files.has(file)) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile('.site/' + file);
    res
      .writeHead(200, {
        'Content-Type': types[file.split('.').pop()] + '; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      .end(data);
  } catch {
    res.writeHead(500).end();
  }
}).listen(Number(process.env.PORT || 8080), '127.0.0.1', () =>
  console.log('ClubConnect demo ready'),
);

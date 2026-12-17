// Read-only loopback origin for real-network-cut tests. Each server is independent of the user's game.
// The first branch destroys the socket before any status, headers or payload while disconnected.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
export async function frozenOrigin26(root) {
  const mime = {
    '.html': 'text/html;charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
  };
  let serving = true,
    blocked = [];
  const sent = [];
  const server = http.createServer((q, s) => {
    const url = new URL(q.url, 'http://127.0.0.1').pathname;
    if (!serving) {
      blocked.push(url);
      s.destroy();
      return;
    }
    try {
      assert(q.method === 'GET' && !url.startsWith('/.netlify/'));
      const p = path.resolve(root, '.' + (url === '/' ? '/index.html' : decodeURIComponent(url)));
      assert(p.startsWith(root + path.sep) && fs.statSync(p).isFile());
      const data = fs.readFileSync(p);
      s.writeHead(200, {
        'Content-Type': mime[path.extname(p)] ?? 'application/octet-stream',
        'Content-Length': data.length,
        'Cache-Control': 'no-cache',
      });
      s.end(data);
      sent.push([url, data.length]);
    } catch {
      s.writeHead(404);
      s.end();
    }
  });
  await new Promise((y, n) => server.once('error', n).listen(0, '127.0.0.1', y));
  const port = server.address().port;
  assert(port < 4100 || port > 4108);
  return {
    origin: 'http://127.0.0.1:' + port,
    servedPaths() {
      return sent.map((x) => x[0]);
    },
    cut() {
      serving = false;
      blocked = [];
      return sent.length;
    },
    restore(previous) {
      const responses = sent.slice(previous);
      serving = true;
      return {
        socketRefusals: blocked.slice(),
        servedDuringCut: responses,
        sentBytes: responses.reduce((n, x) => n + x[1], 0),
      };
    },
    close: () => new Promise((y) => server.close(y)),
  };
}

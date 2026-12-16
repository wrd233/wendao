import { cloudHandler, memoryCloudStore } from './server.ts';

// The Vite adapter owns only the transport. This keeps validation, CAS and
// wire responses identical to the function without creating a Netlify client.
// Install runs before Vite's own host checks. Never trust a forwarded address
// or let an arbitrary Host turn the local preview into a public cloud endpoint.
const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\]|\[::ffff:(?:127\.0\.0\.1|7f00:1)\])(?::([1-9]\d{0,4}))?$/i;
const loopbackPeer = /^(?:::1|127\.0\.0\.1|::ffff:(?:127\.0\.0\.1|7f00:1))$/i;

function install(server) {
  const store = memoryCloudStore();
  const handle = cloudHandler();
  server.middlewares.use(async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/cloud-save') return next();
    try {
      const host = loopbackHost.exec(req.headers.host ?? '');
      if (!host || Number(host[1] ?? 0) > 65535 || !loopbackPeer.test(req.socket.remoteAddress ?? '')) {
        res.writeHead(403, { 'cache-control': 'no-store', 'content-type': 'application/json' });
        res.end(req.method === 'HEAD' ? '' : '{"error":"loopback-only"}');
        return;
      }
      const scheme = req.socket.encrypted ? 'https' : 'http';
      const url = scheme + '://' + req.headers.host + req.url;
      const init = { method: req.method, headers: req.headers };
      if (req.method === 'PUT') {
        // Cancelling a too-large upload must not destroy the response socket.
        const iterator = req.iterator({ destroyOnReturn: false });
        init.duplex = 'half';
        init.body = new ReadableStream({
          async pull(controller) {
            const chunk = await iterator.next();
            if (chunk.done) controller.close();
            else controller.enqueue(chunk.value);
          },
          async cancel() { await iterator.return(); },
        }, { highWaterMark: 0 });
      }
      const response = await handle(new Request(url, init), req.socket.remoteAddress, () => store);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch {
      if (!res.headersSent) res.writeHead(503, { 'cache-control': 'no-store', 'content-type': 'application/json' });
      res.end('{"error":"unavailable"}');
    } finally {
      req.resume();
    }
  });
}

export function localCloud() {
  return { name: 'wendao-local-cloud', configureServer: install, configurePreviewServer: install };
}

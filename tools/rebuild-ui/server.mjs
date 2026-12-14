import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build, createServer as createVite, normalizePath } from 'vite';

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
const host = '127.0.0.1';
const html = 'rebuild/index.html';
const ui = 'src/rebuild/ui/';
const home = '/rebuild/';
const entry = join(root, html);

export async function temporary(label) {
  const parent = await realpath(tmpdir());
  const path = relative(root, parent);
  assert(isAbsolute(path) || path === '..' || path.startsWith('../') || path.startsWith('..\\'),
    '临时目录必须在仓库外，请更换 TMPDIR。');
  return mkdtemp(join(parent, 'wendao-g06-' + label + '-'));
}

// Only the HTML input below is a Rollup entry. No classic public tree, config,
// .env, index fallback or default dependency scan is inherited by the demo.
const config = {
  root,
  configFile: false,
  define: { __WENDAO_G06_ISOLATED__: 'true' },
  envFile: false,
  base: '/',
  publicDir: false,
  appType: 'mpa',
  logLevel: 'warn',
  optimizeDeps: { entries: [entry] },
};

function name(id) {
  return normalizePath(id).replaceAll(normalizePath(root) + '/', '').replaceAll('\0', '');
}

// Capture the actual resolved imports, including dynamic and tree-shaken modules,
// not a grep of the minified bundle. The second build uses the original config.
function graphPlugin(graph, demo) {
  return {
    name: 'g06-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id);
        const file = name(id);
        if (demo) {
          const source = file.split('?')[0];
          assert(!info.isExternal, '未打包依赖：' + file);
          assert(
            source === html || source.startsWith(ui) || source.startsWith('node_modules/') ||
            /^public\/art\/[\w./-]+\.(webp|png|jpe?g|svg)$/.test(source) ||
            (id.startsWith('\0') && !isAbsolute(source) && !source.startsWith('src/')),
            '演示越界导入：' + file,
          );
        } else {
          assert(!file.startsWith(ui) && !file.startsWith('rebuild/'), '默认入口引入演示：' + file);
        }
        graph.push({
          id: file,
          imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort(),
        });
      }
      graph.sort((a, b) => a.id.localeCompare(b.id));
      const ids = new Set(graph.map(m => m.id));
      assert(ids.has(demo ? html : 'index.html') && ids.has(demo ? ui + 'main.tsx' : 'src/main.tsx'),
        '实际入口与预期不符。');
    },
  };
}

export async function buildDemo({ auditDefault = false } = {}) {
  const work = await temporary('build');
  const outDir = join(work, 'site');
  const demo = [];
  const result = await build({
    ...config,
    plugins: [react(), graphPlugin(demo, true)],
    build: {
      outDir,
      emptyOutDir: false,
      assetsDir: 'rebuild/assets',
      rollupOptions: { input: entry },
    },
  });
  const files = result.output.map(item => item.fileName);
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('rebuild/assets/')),
    '产物中有非芦津入口或资源。');
  const page = await readFile(join(outDir, html), 'utf8');
  const urls = Array.from(page.matchAll(/(?:src|href)="([^"]+)"/g), m => m[1]).filter(s => !s.startsWith('data:'));
  assert(urls.some(s => s.endsWith('.js')) && urls.every(s => files.includes(s.slice(1)) && s.startsWith('/rebuild/assets/')),
    'HTML 资源根路径与隔离产物不一致。');

  const graph = { demo };
  if (auditDefault) {
    graph.classic = [];
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'warn',
      plugins: [graphPlugin(graph.classic, false)],
      build: { write: false },
    });
  }
  const graphPath = join(work, 'graph.json');
  await writeFile(graphPath, JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' });
  console.log('演示构建：' + join(outDir, html));
  console.log('模块依赖图：' + graphPath + '（演示 ' + demo.length +
    (auditDefault ? '，默认 ' + graph.classic.length : '') + '）');
  return { outDir, files, graphPath, graph };
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function notFound(response) {
  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end('Not found');
}

// Serve an exact allowlist of the files just built. Neither unknown URLs nor
// classic routes fall back to HTML. Even the dependency report is not served.
export async function startPreview({ outDir, files }, port = 0) {
  const routes = new Map(await Promise.all(files.map(async file => [
    '/' + file, { type: mime[extname(file)], bytes: await readFile(join(outDir, file)) },
  ])));
  routes.set(home, routes.get('/' + html));
  const server = createServer((req, res) => {
    const asset = routes.get(req.url.split('?')[0]);
    if (!asset || !asset.type || !['GET', 'HEAD'].includes(req.method) ||
        req.headers.host !== host + ':' + server.address().port) return notFound(res);
    res.writeHead(200, {
      'Content-Type': asset.type,
      'Content-Length': asset.bytes.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
    });
    res.end(req.method === 'HEAD' ? undefined : asset.bytes);
  });
  server.listen({ host, port, exclusive: true });
  await once(server, 'listening');
  return {
    url: 'http://' + host + ':' + server.address().port + home,
    async close() {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}

export async function startDev(port) {
  const cacheDir = await temporary('dev');
  const fsPrefix = file => '/@fs/' + normalizePath(file).replace(/^\//, '') + '/';
  const allowed = [
    '/' + ui, '/public/art/', '/node_modules/',
    fsPrefix(cacheDir), fsPrefix(join(root, 'node_modules')),
  ];
  const guard = {
    name: 'g06-dev-only',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path;
        try {
          path = decodeURIComponent(req.url.split('?')[0]);
        } catch {
          return notFound(res);
        }
        if (path.includes('..') || path.includes('\\') || path.includes('%') ||
            !(allowed.some(prefix => path.startsWith(prefix)) ||
            [home, '/' + html, '/@vite/client', '/@vite/env', '/@react-refresh'].includes(path))) {
          return notFound(res);
        }
        next();
      });
    },
  };
  const server = await createVite({
    ...config, cacheDir,
    plugins: [guard, react()],
    server: {
      host, port, strictPort: true, open: false, cors: false,
      fs: { strict: true, allow: [root, cacheDir] },
    },
  });
  try {
    await server.listen();
    return { url: 'http://' + host + ':' + port + home, close: () => server.close() };
  } catch (error) {
    await server.close();
    throw error;
  }
}

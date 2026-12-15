import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build, createLogger, createServer as createVite, normalizePath } from 'vite';
import { measure, partition } from './bundle.mjs';

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
const host = '127.0.0.1';
const html = 'rebuild/index.html';
const ui = 'src/rebuild/ui/';
const home = '/rebuild/';
// Only the existing G14/G16 modules and G18's five read-only map tables
// can cross this boundary. Direct app/feature/UI imports still fail.
const historical = /^src\/(?:data|engine|types|utils)\/.*\.ts$/;
const bridges = new Set([
  'src/game/migration/reader.ts', 'src/game/migration/estate.ts',
  'src/game/migration/accounts.ts', 'src/game/migration/fixtures.ts',
  'src/game/sect/halls.ts', 'src/game/world/rts.ts',
  'src/game/world/battle.ts', 'src/game/world/chronicleWorks.ts',
]);
const mapReader = 'src/game/content/sectMaps.ts';
const mapTable = /^src\/data\/sect(?:Rts|Rivals|RtsDrills|RtsRelics)?\.ts$/;
const rebuildOnly = /^(?:rebuild\/|src\/(?:rebuild|game)\/|tools\/rebuild-)/;
const domains = [
  'cultivation', 'rebirth', 'production', 'relationships', 'combat', 'treasures',
  'tower', 'cave', 'economy', 'dao', 'sect', 'heaven', 'world', 'migration',
  'time', 'assets', 'contracts', 'content',
];
const required = [
  ...domains.map(id => 'src/game/' + id + '/'),
  'src/rebuild/runtime/', 'src/rebuild/storage/', 'src/rebuild/app/', 'src/rebuild/arena/', ui,
];
const sources = [...required, 'src/rebuild/theme/', ...[
  'production', 'gift', 'combat', 'cultivation', 'tower', 'cave', 'sect', 'heaven', 'world',
].map(feature => 'src/rebuild/features/' + feature + '/')];
const forbidden = /wendao_changsheng_save|wendao\.lujin\.demo|useGameStore|LJ-\d+-|EveningAdapter|__WENDAO_G06_ISOLATED__|localStorage|sessionStorage/;
const entry = join(root, html);

export async function temporary(label) {
  const parent = await realpath(tmpdir());
  const path = relative(root, parent);
  assert(isAbsolute(path) || path === '..' || path.startsWith('../') || path.startsWith('..\\'),
    '临时目录必须在仓库外，请更换 TMPDIR。');
  return mkdtemp(join(parent, 'wendao-g17-' + label + '-'));
}

// Only the HTML input below is a Rollup entry. No classic public tree, config,
// .env, index fallback or default dependency scan is inherited by R10.
const config = {
  root,
  configFile: false,
  define: { __WENDAO_G17_ISOLATED__: 'true' },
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
function graphPlugin(graph, r10) {
  return {
    name: 'g17-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id);
        const file = name(id);
        if (r10) {
          const source = file.split('?')[0];
          assert(!info.isExternal, '未打包依赖：' + file);
          assert(
            source === html || historical.test(source) || sources.some(prefix => source.startsWith(prefix)) || source.startsWith('node_modules/') ||
            /^public\/art\/[\w./-]+\.(webp|png|jpe?g|svg)$/.test(source) ||
            (id.startsWith('\0') && !isAbsolute(source) && !source.startsWith('src/')),
            'R10越界导入：' + file,
          );
          assert(!/\.(?:spec|test)\.[tj]sx?$/.test(source), '测试文件进入试玩：' + file);
          if (historical.test(source)) {
            const parents = [...info.importers, ...info.dynamicImporters].map(name);
            assert(parents.length && parents.every(id => historical.test(id) || bridges.has(id) ||
              (id === mapReader && mapTable.test(source))),
              '仅限 G14/G16/G18 只读边界：' + file + ' ← ' + parents.join(', '));
          }
        } else {
          assert(!rebuildOnly.test(file), '默认入口引入 R10：' + file);
        }
        graph.push({
          id: file,
          imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort(),
        });
      }
      graph.sort((a, b) => a.id.localeCompare(b.id));
      const ids = new Set(graph.map(m => m.id));
      assert(ids.has(r10 ? html : 'index.html') && ids.has(r10 ? ui + 'main.tsx' : 'src/main.tsx'),
        '实际入口与预期不符。');
    },
  };
}

export async function buildR10({ auditDefault = false } = {}) {
  const work = await temporary('build');
  const outDir = join(work, 'site');
  const r10 = [];
  const logger = createLogger(config.logLevel);
  const result = await build({
    ...config,
    customLogger: logger,
    plugins: [react(), graphPlugin(r10, true)],
    build: {
      outDir,
      emptyOutDir: false,
      assetsDir: 'rebuild/assets',
      rollupOptions: {
        input: entry,
        // These two G18 re-exports only prepare their own immutable tables.
        // Do not build 42 campaign maps merely to read a sword's inscription.
        treeshake: { moduleSideEffects: id => ![mapReader, 'src/game/content/proofs.ts'].includes(name(id)) },
        output: { onlyExplicitManualChunks: true, manualChunks: id => partition(name(id)) },
      },
    },
  });
  const files = result.output.map(item => item.fileName);
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('rebuild/assets/')),
    '产物中有非问鼎长生入口或资源。');
  const page = await readFile(join(outDir, html), 'utf8');
  const urls = Array.from(page.matchAll(/(?:src|href)="([^"]+)"/g), m => m[1]).filter(s => !s.startsWith('data:'));
  assert(urls.some(s => s.endsWith('.js')) && urls.every(s => files.includes(s.slice(1)) && s.startsWith('/rebuild/assets/')),
    'HTML 资源根路径与隔离产物不一致。');

  // A resolved import can be type-only or tree-shaken. The retained modules
  // must also contribute actual code, not an empty barrel or placeholder.
  const rendered = result.output.filter(item => item.type === 'chunk')
    .flatMap(chunk => Object.entries(chunk.modules).filter(([, info]) => info.renderedLength > 0)
      .map(([id]) => name(id))).filter(id => id.startsWith('src/')).sort();
  const groups = Object.fromEntries(required.map(prefix => [prefix, rendered.filter(id => id.startsWith(prefix))]));
  for (const [prefix, ids] of Object.entries(groups)) assert(ids.length > 0, '未打包真实模块：' + prefix);
  for (const source of ['src/rebuild/arena/engine/index.ts', 'src/game/content/atlas.ts', 'src/game/content/engraving.ts']) {
    assert(rendered.includes(source), '缺少真实战局或器法：' + source);
  }
  const bundle = measure(result.output, name, logger);
  const chunks = result.output.filter(item => item.type === 'chunk').map(item => item.code);
  const classicTokens = [page, ...chunks].flatMap(text => Array.from(text.match(forbidden) ?? []));
  assert.deepEqual(classicTokens, [], '存在经典版或 G06 旧入口与存档引用：' + classicTokens.join(', '));
  const legacy = r10.filter(node => historical.test(node.id)).map(node => node.id);
  const readOnlyEdges = r10.filter(node => bridges.has(node.id) || node.id === mapReader).flatMap(node =>
    node.imports.filter(id => historical.test(id)).map(id => ({ from: node.id, to: id })));
  const legacyRendered = rendered.filter(id => historical.test(id));
  const codec = result.output.filter(item => item.type === 'chunk')
    .flatMap(chunk => Object.entries(chunk.modules).filter(([id]) => name(id) === 'src/engine/saveEngine.ts'))
    .flatMap(([, info]) => info.renderedExports).sort();
  assert(codec.includes('parseSave') && codec.includes('resumeCultivation') && !['SAVE_KEY', 'encodeSave', 'decodeSave'].some(key => codec.includes(key)),
    'G16 必须使用真实的只读分界解析器，且不能携带旧档键');
  assert(r10.some(node => node.id === 'src/rebuild/theme/tokens.css'), '缺少共享墨玉/宣纸色板');
  const graph = {
    r10, groups, rendered, legacy, legacyRendered, readOnlyEdges,
    audit: { bundle, classicTokens, classicRebuildModules: null, codec, readOnlyEdges: readOnlyEdges.length,
      readOnlyModules: legacy.length, readOnlyRendered: legacyRendered.length },
  };
  if (auditDefault) {
    graph.classic = [];
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'warn',
      plugins: [graphPlugin(graph.classic, false)],
      build: { write: false },
    });
    graph.audit.classicRebuildModules = graph.classic.filter(node => rebuildOnly.test(node.id)).length;
    assert.equal(graph.audit.classicRebuildModules, 0);
  }
  const graphPath = join(work, 'graph.json');
  await writeFile(graphPath, JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' });
  console.log('R10 独立构建：' + join(outDir, html));
  console.log('R10 JS：' + bundle.allJS.count + ' 块，最大 ' + bundle.scripts[0].bytes +
    ' 字节，启动 ' + bundle.bootJS.bytes + ' 字节，Vite 告警 ' + bundle.warnings);
  console.log('模块依赖图：' + graphPath + '（R10 ' + r10.length +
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
    ...sources.map(path => '/' + path), '/public/art/', '/node_modules/',
    fsPrefix(cacheDir), fsPrefix(join(root, 'node_modules')),
  ];
  const guard = {
    name: 'g17-dev-only',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path;
        try {
          path = decodeURIComponent(req.url.split('?')[0]);
        } catch {
          return notFound(res);
        }
        if (path.includes('..') || path.includes('\\') || path.includes('%') ||
            !(historical.test(path.slice(1)) || allowed.some(prefix => path.startsWith(prefix)) ||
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
  const close = async () => {
    await server.close();
    await rm(cacheDir, { recursive: true, force: true });
  };
  try {
    await server.listen();
    return { url: 'http://' + host + ':' + port + home, close };
  } catch (error) {
    await close();
    throw error;
  }
}

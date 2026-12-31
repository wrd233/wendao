import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { localCloud } from './src/cloud/local.mjs';
import { inkWorker } from './src/pwa/build.mjs';

// Fetch the locked entry in parallel with main, but never *execute* it here.
// Importing worldStore resumes offline time, which only the writer may do.
function mountainPreload(): Plugin {
  let base: string;
  return {
    name: 'mountain-preload',
    apply: 'build',
    configResolved(config) { base = config.base; },
    transformIndexHtml: {
      order: 'post',
      handler(_, { path, bundle, chunk }) {
        if (!bundle || !chunk || path !== '/index.html') return;
        const mount = chunk.dynamicImports.find(name => {
          const target = bundle[name];
          return target?.type === 'chunk' && target.moduleIds.some(id => id.endsWith('/src/mount.tsx'));
        });
        if (!mount) throw new Error('Expected a separate, lock-gated mount entry');

        // Mirror Vite's static import walk (child CSS before importer CSS).
        // Never follow nested lazy imports, asset references including ?url
        // scene sheets, or the back-edge to main.
        function dependencies(entry: string) {
          const files = new Set<string>();
          function visit(name: string) {
            const part = bundle?.[name];
            if (part?.type !== 'chunk' || files.has(name) || name === chunk?.fileName) return;
            files.add(name);
            part.imports.forEach(visit);
            for (const css of part.viteMetadata?.importedCss ?? []) files.add(css);
          }
          visit(entry);
          return files;
        }
        const initial = dependencies(mount);
        const scripts = [...initial].filter(name => bundle[name]?.type === 'chunk');
        const styles = [...initial].filter(name => name.endsWith('.css'));

        // Inert URLs let the idle planner set fetchpriority *before* the
        // browser starts a request. No link here preloads a secondary route.
        const routes = {
          gear: 'GearPanel', combat: 'CombatPanel', cave: 'CavePanel', alchemy: 'AlchemyPanel',
          meridian: 'MeridianPanel', world: 'WorldMapStage', book: 'ChronicleBook', intro: 'SceneIntroSheet',
        };
        const hints: Record<string, string[]> = {};
        for (const [route, component] of Object.entries(routes)) {
          const entry = Object.values(bundle).find(part => part.type === 'chunk' && part.name === component);
          if (entry) hints[route] = [...dependencies(entry.fileName)].filter(f => !initial.has(f)).map(f => base + f);
        }
        const link = (name: string, attrs: HtmlTagDescriptor['attrs']): HtmlTagDescriptor => ({
          tag: 'link', injectTo: 'head', attrs: { ...attrs, crossorigin: true, href: base + name },
        });
        return [
          // Vite still installs & awaits the actual stylesheet before mount.
          // A stylesheet here would block the first ink illustration instead.
          ...styles.map(file => link(file, { rel: 'preload', as: 'style' })),
          ...scripts.map(file => link(file, { rel: 'modulepreload' })),
          {
            tag: 'script', injectTo: 'head', attrs: { id: 'scene-hints', type: 'application/json' },
            children: JSON.stringify(hints).replace(/</g, '\\u003c'),
          },
        ];
      },
    },
  };
}

// Rollup groups whole modules, not individual exports. A few pure rule files
// mix synchronous world queries with helpers only consumed by lazy battles.
// Give those consumers a separate tree-shaking boundary, not a second store.
// Only stateless functions/read-only tables qualify. The ink duel simulator
// itself must stay eager: the offline settlement uses it before first paint.
function sceneRules(): Plugin {
  return {
    name: 'scene-rule-exports',
    apply: 'build',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || !source.startsWith('.')) return;
      const battle = /\/engine\/combat\/(CombatEngine|DuelEngine|InkRenderer)\.ts$/.test(importer);
      const sect = /\/components\/(sect\/|panels\/Sect)|\/engine\/sectRts(Build|Engine|Camera)\.ts$|\/sectRtsBridge\.ts\?scene$/.test(importer);
      const dream = importer.includes('/components/towerDream/');
      if (!(battle && /\/(runRules|combatForm|towerBestiary)$/.test(source) ||
            sect && /\/(sectRtsBridge|sectRts)$/.test(source) ||
            dream && source.endsWith('/runRules'))) return;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (resolved && /\/src\/(engine\/combat\/(runRules|combatForm)|engine\/sectRtsBridge|data\/(towerBestiary|sectRts))\.ts$/.test(resolved.id)) {
        return { id: resolved.id + '?scene', moduleSideEffects: false };
      }
    },
  };
}

export default defineConfig(() => {
  const initial = new Set<string>();
  const rules = new Set<string>();
  return {
    plugins: [react(), tailwindcss(), mountainPreload(), sceneRules(), localCloud(), inkWorker()],
    build: {
      minify: 'terser',
      terserOptions: { maxWorkers: 4, compress: { passes: 2 } },
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id, { getModuleIds, getModuleInfo }) {
            if (!initial.size) {
              const pending = [...getModuleIds()].filter(file => file.endsWith('/src/mount.tsx'));
              for (const file of pending) {
                // The only reference to sectRtsBuild from the eager bridge is
                // inside buildSectRtsContext, now used solely by the sect scene.
                if (initial.has(file) || file.endsWith('?scene') || file.endsWith('/engine/sectRtsBuild.ts')) continue;
                // Campaign descriptions and dream boons have only lazy consumers.
                if (file.endsWith('/data/regularBattlefields.ts') || file.endsWith('/data/rivalBattlefields.ts') || file.endsWith('/data/towerBoons.ts') || file.endsWith('/data/sectRtsRelics.ts')) continue;
                initial.add(file);
                pending.push(...(getModuleInfo(file)?.importedIds ?? []));
              }
              // 部分 data 导出会执行规则（例如 daoAttachment → daoLadderEngine）。
              // 沿静态依赖反向收齐这些入口与其上游，纯表留在 world-data，懒场景不提前加载。
              const queue = [...initial].filter(file => /\/src\/(?:engine|audio|utils)\//.test(file));
              for (const rule of queue) {
                if (rules.has(rule)) continue;
                rules.add(rule);
                for (const importer of getModuleInfo(rule)?.importers ?? []) {
                  if (initial.has(importer) && importer.includes('/src/data/')) queue.push(importer);
                }
              }
            }
            // Avoid a separate round trip per tiny shared icon under HTTP/1.
            // The Lucide barrel is statically reachable; group only symbols
            // shared by lazy scenes, keeping its factory with React.
            if (/\/lucide-react\/dist\/esm\/icons\/(book-open|chevron-left|chevron-right|chevron-down|plus|lock|crown|lock-keyhole|mountain|wind|rotate-ccw|orbit|droplets|leaf)\.js$/.test(id)) return 'scene-symbols';
            // lifetime 的静态再导出需要这个纯读取器。单独随规则打包，避免反向加载整个图标场景。
            if (id.endsWith('/engine/towerInk/relicTrailRead.ts?scene')) return 'world-rules';
            if (!initial.has(id)) {
              if (/\/components\/visuals\/(InkGlyph|ItemTile)\.tsx$/.test(id)) return 'scene-item';
              return;
            }
            if (/\/lucide-react\/dist\/esm\/(?!icons\/)/.test(id)) return 'react-vendor';
            if (id.includes('commonjsHelpers') || /\/node_modules\/(?:react|react-dom|scheduler|zustand)\//.test(id)) return 'react-vendor';
            if (rules.has(id)) return 'world-rules';
            if (/\/src\/data\//.test(id)) return 'world-data';
          },
        },
      },
    },
    server: {
      port: 5173,
      open: false,
    },
  };
});

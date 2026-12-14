// Vite's SSR loader resolves the frozen TS module graph, not the caller's checkout.
// No HTTP listener, browser globals, save files, or imports from a mutable node_modules.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const START = 1790000000000;

export async function withEngine(snapshotPath, inspect) {
  const { createServer } = await import(pathToFileURL(
    join(snapshotPath, 'node_modules/vite/dist/node/index.js')
  ));
  const server = await createServer({
    root: snapshotPath, configFile: false, publicDir: false, envFile: false,
    cacheDir: join(snapshotPath, '.probe-cache'), logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  const now = Date.now;
  const random = Math.random;
  try {
    // Set both before any game module runs its top-level initialization.
    Date.now = () => START;
    Math.random = () => 0.5;
    return await inspect(name => server.ssrLoadModule('/src/' + name + '.ts'));
  } finally {
    Date.now = now;
    Math.random = random;
    await server.close();
  }
}

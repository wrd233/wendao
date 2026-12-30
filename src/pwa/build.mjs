import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Public files aren't normally fingerprinted. Stamp the compiled worker, never
// the source tree, so a new graph, shell, or worker gets an independent cache.
export function inkWorker() {
  let publicDir;
  return {
    name: 'ink-offline-edition',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir; },
    writeBundle: {
      order: 'post',
      async handler(options, bundle) {
        if (!options.dir || !bundle['index.html'] || !publicDir) return;
        const template = await readFile(resolve(publicDir, 'sw.js'), 'utf8');
        const html = await readFile(resolve(options.dir, 'index.html'), 'utf8');
        const assets = Object.keys(bundle).filter(file => file.startsWith('assets/')).sort();
        const shell = new Set();
        function add(file) {
          if (shell.has(file) || !assets.includes(file)) return;
          shell.add(file);
          const part = bundle[file];
          if (part.type !== 'chunk') return;
          for (const dep of part.imports) add(dep);
          for (const dep of part.viteMetadata?.importedCss ?? []) add(dep);
        }
        // Include the lock-gated mount and its CSS, but not inert scene hints.
        for (const [, file] of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\/(assets\/[^"]+)"/g)) add(file);
        // The controller has already loaded at this point. Keep it available
        // offline, without loading the storage dialog or secret-handling code.
        for (const part of Object.values(bundle)) {
          if (part.type === 'chunk' && part.moduleIds.some(id => id.endsWith('/src/pwa/index.ts'))) add(part.fileName);
        }
        const entry = assets.find(file => bundle[file].type === 'chunk' && bundle[file].isEntry);
        if (!entry || !shell.has(entry)) throw Error('Missing mountain entry from the offline shell');
        const revision = createHash('sha256').update(template).update(html)
          .update(JSON.stringify(assets)).digest('hex').slice(0, 24);
        const plan = { revision, shell: [...shell].sort(), assets, entry };
        const output = template.replace('/* @ink-edition */ null', () => JSON.stringify(plan));
        if (output === template) throw Error('Missing edition marker in sw.js');
        await writeFile(resolve(options.dir, 'sw.js'), output);
      },
    },
  };
}

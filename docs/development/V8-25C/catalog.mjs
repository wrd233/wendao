import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
const bundle = await build({
  entryPoints: ['src/engine/itemCatalog.ts'],
  platform: 'node',
  bundle: true,
  write: false,
  format: 'esm',
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
});
const { listItemCatalog } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const sites = execFileSync(
  'git',
  [
    'grep',
    '-nE',
    'ItemMark|ItemTile|灵气|灵石|神识|器魄|道韵|灵材|丹药|装备',
    '2aa5b7a2642f356beebad39e4a5ac1768a948130',
    '--',
    'src/components/*.tsx',
    'src/App.tsx',
  ],
  { encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean)
  .map((l) => l.slice(41).split(':', 2).join(':'));
console.log(
  JSON.stringify(
    {
      sites,
      items: listItemCatalog().map(({ id, kind, name, artKey, sources, uses }) => ({
        id,
        kind,
        name,
        artKey,
        sources,
        uses,
      })),
    },
    null,
    2,
  ),
);

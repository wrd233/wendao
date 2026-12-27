import { build } from 'esbuild';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// node scripts/export-audit-saves.mjs [directory] [--upper] [--book]
// --book emits the separate localStorage value for an empty beforeReplace key.
// After UI import, bind to that sandbox without re-exporting or replacing saves:
// node scripts/export-audit-saves.mjs DIR --for-save=DIR/04_yuanying_refining_meridian.txt --before-replace=-
// Pipe the sandbox's exact raw SAVE_KEY + ':beforeReplace' value (no newline).
// Alternatively, --before-replace=FILE reads the same string from a local file.
const args = process.argv.slice(2);
const option = key => args.find(a => a.startsWith(key + '='))?.slice(key.length + 1);
const imported = option('--for-save');
const backup = option('--before-replace');
const out = args.find(a => !a.startsWith('--'));
const dir = out ? resolve(out) : await mkdtemp(join(tmpdir(), 'wendao-audit-'));
const root = fileURLToPath(new URL('..', import.meta.url));
const bundle = await build({
  stdin: {
    resolveDir: root,
    contents: `
      export * from './src/test/uiAuditFixtures';
      export { decodeSave } from './src/engine/saveEngine';
      export { SAVE_KEY } from './src/saveKey';
      export { openMeridianPage, meridianKey } from './src/engine/meridianDao/archive';
    `,
  },
  // Scope storage to this bundle. Never touch a browser profile or Node's storage.
  banner: { js: 'const localStorage = new Map(); localStorage.getItem = key => localStorage.get(key) ?? null; export {localStorage as sandbox};' },
  platform: 'node', format: 'esm', write: false, bundle: true, target: 'node24',
});
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const now = Date.now();
const saves = imported ? [] : api.AUDIT_SAVE_IDS.map(id => api.createUiAuditFixture(id, now));
const files = saves.map((s,i) => [api.AUDIT_SAVE_IDS[i] + '.txt', api.encodeAuditSave(s) + '\n']);
if (!imported && args.includes('--upper')) files.push(['06b_upper_realm.txt', api.encodeAuditSave(api.createUpperRealmFixture(now)) + '\n']);
if (imported || args.includes('--book')) {
  if (backup) {
    const raw = backup === '-' ? await new Response(process.stdin).text() : await readFile(backup, 'utf8');
    api.sandbox.set(api.SAVE_KEY + ':beforeReplace', raw);
  }
  const s = imported ? api.decodeSave((await readFile(imported, 'utf8')).trim()) : saves[3];
  if (!s || s.realmIndex !== 5 || s.schemaVersion !== 21) throw new Error('请使用已导入的 04 元婴档');
  const book = api.createAuditMeridianBook(s,api.openMeridianPage(s).page.owner);
  api.sandbox.set(api.meridianKey,book);
  if (api.openMeridianPage(s)?.page.proofs.length !== 6) throw new Error('手记校验失败');
  files.push(['04_meridian_book.json',book]);
  console.log('独立手记的存储键为 ' + api.meridianKey);
}
await mkdir(dir, { recursive: true });
for (const [name, contents] of files) {
  const path = join(dir, name);
  await writeFile(path, contents, { flag: 'wx' });
  console.log(path);
}

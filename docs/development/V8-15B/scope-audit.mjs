import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const base = '11a3ac41087390bf323a3bbfb76864c79d5f9673';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const split = (text) => text.split('\0').filter(Boolean);
const prefixes = [
  'src/components/sect/',
  'src/components/world/',
  'src/data/sectRts',
  'src/engine/sectRts',
  'docs/development/V8-15B/',
];
const panels = [
  'SectPanel.tsx', 'SectRtsBriefing.tsx', 'SectDiscipleSheets.tsx',
  'SectLegacySheet.tsx', 'SectTournamentSheet.tsx', 'sectPanel.css',
].map((name) => `src/components/panels/${name}`);
const exact = new Set([...panels, 'src/styles/scene-sect.css']);
const allowed = (path) => exact.has(path) || prefixes.some((prefix) => path.startsWith(prefix));

const working = process.argv[2] === '--working';
if (process.argv.length > 3 || (process.argv.length === 3 && !working)) {
  throw Error('Usage: node docs/development/V8-15B/scope-audit.mjs [--working]');
}
const head = git('rev-parse', 'HEAD').trim();
const diff = (...options) => git('diff', ...options, base, ...(working ? [] : ['HEAD']), '--');
const paths = [...new Set([
  ...split(diff('--no-renames', '--name-only', '-z')),
  ...(working ? split(git('ls-files', '--others', '--exclude-standard', '-z')) : []),
])].sort();
const outside = paths.filter((path) => !allowed(path));
const deleted = split(diff('--no-renames', '--diff-filter=D', '--name-only', '-z'));
const forbiddenTests = paths.filter((path) =>
  /(?:sectRts(?:Engine|Maps|Bridge)|v21SectPhase2|world(?:Projection|Routing|Viewport))\.test\.ts$/.test(path));
const formalCore = ['src/engine/sectRtsEngine.ts', 'src/engine/sectRtsBridge.ts',
  'src/data/sectRts.ts', 'src/data/sectRtsMaps.ts', 'src/engine/saveEngine.ts', 'src/types/game.ts'];
const formalChanged = paths.filter((path) => formalCore.includes(path));
const clean = git('status', '--porcelain').length === 0;
const parent = working ? head : git('rev-parse', 'HEAD^').trim();
diff('--check');
const passed = paths.length > 0 && parent === base && (working || clean) &&
  !outside.length && !deleted.length && !forbiddenTests.length && !formalChanged.length;
console.log(JSON.stringify({ base, head, parent, working, clean, paths, outside, deleted,
  forbiddenTests, formalCoreUnchanged: !formalChanged.length, formalChanged, passed }, null, 2));
if (!passed) process.exitCode = 1;

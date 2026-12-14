// Read only the pinned commit. Run npm and the game in a private throw-away tree.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  closeSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

export const ROOT = resolve(import.meta.dirname, '../..');
export const COMMIT = '0594762c35dcd608847ddedffdb4f5aaa812ebb7';
const SOURCE = 'fc69345fd6ba6930e1c67c10663aebab592eb528';
const LOCK = 'c5d86727cce58aff733aaba71ad9e168801453d8fd072d0e0eb3dfeae98df9be';
export const sha = data => createHash('sha256').update(data).digest('hex');
const gitEnv = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0' };

function git(...args) {
  return execFileSync('git', ['--no-replace-objects', ...args],
    { cwd: ROOT, env: gitEnv, encoding: 'utf8' }).trim();
}

export function outsideRepo(dir) {
  const rel = relative(realpathSync(ROOT), realpathSync(dir));
  assert(rel === '..' || rel.startsWith('..' + sep), 'Use a temporary path outside this repository.');
}

// Only signal the child process group we just started, never a port or PID from a file.
export async function run(ctx, file, args, { cwd = ctx.snapshot, env = {}, allowFailure = false } = {}) {
  ctx.signal.throwIfAborted();
  const t = performance.now();
  const child = spawn(file, args, {
    cwd, env: { ...ctx.env, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const stop = () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    try { process.kill(-child.pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  };
  ctx.signal.addEventListener('abort', stop, { once: true });
  let log = '';
  const record = s => { log += s; };
  child.stdout.setEncoding('utf8').on('data', record);
  child.stderr.setEncoding('utf8').on('data', record);
  try {
    const status = await new Promise((ok, fail) => {
      child.on('error', fail);
      child.on('close', (code, signal) => ok({ code, signal }));
    });
    ctx.signal.throwIfAborted();
    log = stripVTControlCharacters(log);
    if (status.code !== 0 && !allowFailure) {
      throw new Error(file + ' ' + args.join(' ') + ' failed (' + (status.code ?? status.signal) + ')\n' + log.slice(-4000));
    }
    return { ...status, log, ms: Math.round(performance.now() - t) };
  } finally {
    ctx.signal.removeEventListener('abort', stop);
  }
}

export async function withSnapshot(action) {
  assert.equal(process.versions.node.split('.')[0], '24', 'G01 requires Node 24.x');
  assert.notEqual(process.platform, 'win32', 'Use Linux, WSL2 or macOS (POSIX process groups).');
  try {
    assert.equal(git('rev-parse', '--verify', COMMIT + '^{commit}'), COMMIT);
  } catch (cause) {
    throw new Error('Missing frozen commit ' + COMMIT + '; use a clone with feat/sect-rts-mvp history.', { cause });
  }
  assert.equal(git('rev-parse', COMMIT + ':src'), SOURCE);
  outsideRepo(tmpdir());
  const temp = mkdtempSync(join(tmpdir(), 'wendao-g01-'));
  const snapshot = join(temp, 'classic');
  const controller = new AbortController();
  const cancel = () => controller.abort(new Error('G01 interrupted'));
  process.on('SIGINT', cancel);
  process.on('SIGTERM', cancel);
  try {
    mkdirSync(snapshot);
    const cache = process.env.G01_CACHE ? realpathSync(process.env.G01_CACHE) : join(temp, 'npm-cache');
    if (process.env.G01_CACHE) outsideRepo(cache);
    const env = {
      ...process.env, HOME: temp, TMPDIR: temp, TMP: temp, TEMP: temp,
      npm_config_cache: cache, npm_config_fund: 'false', npm_config_audit: 'false',
      npm_config_update_notifier: 'false', npm_config_include: 'dev', NO_COLOR: '1',
      ...(process.env.G01_OFFLINE === '1' ? { npm_config_offline: 'true' } : {}),
    };
    // Neither the working tree nor its node_modules can supply a game implementation.
    const tarball = join(temp, 'classic.tar');
    const fd = openSync(tarball, 'wx');
    try {
      execFileSync('git', ['--no-replace-objects', 'archive', '--format=tar', COMMIT],
        { cwd: ROOT, env: gitEnv, stdio: ['ignore', fd, 'inherit'] });
    } finally { closeSync(fd); }
    execFileSync('tar', ['-xf', tarball, '-C', snapshot], { env });
    rmSync(tarball);
    const lock = () => sha(readFileSync(join(snapshot, 'package-lock.json')));
    assert.equal(lock(), LOCK, 'Unexpected frozen lock');
    const proof = {
      ref: 'feat/sect-rts-mvp', commit: COMMIT, tree: git('rev-parse', COMMIT + '^{tree}'),
      srcTree: SOURCE, lockSHA256: LOCK, platform: process.platform, arch: process.arch,
      node: process.version, npm: execFileSync('npm', ['--version'], { cwd: snapshot, env, encoding: 'utf8' }).trim(),
      git: git('--version'), commands: [],
    };
    const ctx = { temp, snapshot, env, proof, signal: controller.signal };
    await npmStep(ctx, 'ci');
    assert.equal(lock(), LOCK, 'npm ci changed the lock');
    for (const name of ['typescript', 'vite', 'vitest', 'react']) {
      proof[name] = JSON.parse(readFileSync(join(snapshot, 'node_modules', name, 'package.json'))).version;
    }
    const result = await action(ctx);
    assert.equal(lock(), LOCK, 'Frozen lock changed during verification');
    return result;
  } finally {
    process.off('SIGINT', cancel);
    process.off('SIGTERM', cancel);
    rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  }
}

export async function npmStep(ctx, ...args) {
  const command = 'npm ' + args.join(' ');
  console.error('[G01] ' + command);
  const { code, log, ms } = await run(ctx, 'npm', args);
  const step = { command, code, ms };
  if (command === 'npm run test') {
    const count = label => {
      const match = log.match(new RegExp(label + '\\s+(\\d+) passed \\((\\d+)\\)'));
      assert(match && match[1] === match[2] && Number(match[1]) > 0, 'Incomplete ' + label + ': ' + log.slice(-1000));
      return Number(match[1]);
    };
    step.files = count('Test Files');
    step.tests = count('Tests');
  }
  if (command === 'npm run build') step.largeChunkWarning = log.includes('larger than 500');
  ctx.proof.commands.push(step);
}

export async function build(ctx) {
  await npmStep(ctx, 'run', 'build');
  const dist = join(ctx.snapshot, 'dist');
  const files = new Map();
  for (const name of readdirSync(dist, { recursive: true }).sort()) {
    const path = join(dist, name);
    const info = lstatSync(path);
    if (info.isDirectory()) continue;
    assert(info.isFile(), 'Unexpected generated file type: ' + name);
    files.set('/' + name, readFileSync(path));
  }
  assert(files.has('/index.html') && [...files.keys()].some(x => x.endsWith('.js')), 'Incomplete production build');
  const manifest = [...files].map(([path, bytes]) => sha(bytes) + '  ' + path.slice(1) + '\n').join('');
  ctx.proof.dist = {
    files: files.size, bytes: [...files.values()].reduce((n, b) => n + b.length, 0),
    manifestSHA256: sha(manifest), indexSHA256: sha(files.get('/index.html')),
  };
  return files;
}

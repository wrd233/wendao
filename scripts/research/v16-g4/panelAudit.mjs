#!/usr/bin/env node
/**
 * V16-W4-DOT · 全站 22+ 屏「面板化」客观量化体检脚本
 *
 * 复用 scripts/research/v16-g2/preview.mjs 的 V22 测试档构造与二维并集面积扫描思路，
 * 在生产构建预览（npm run build && npm run preview）下，分别加载：
 *   - F0 新档（f0-fresh.save.json）
 *   - F64 归山档（f64-wake.save.json，8h 离线出关聚宝仪）
 *   - F165 战败对照档（f165-investment.save.json，可选触发真实战败结算）
 *   - F600 / R10 全解锁测试档（f600-ascension.save.json + pair + prepare('full') + 全系统/宗门/道阶解锁）
 *
 * 在 390×844（手机竖屏）与 1280×800（桌面宽屏）双端自动遍历全站 22 主屏及全部点名子态/终局视图，
 * 产出统一 JSON 指标与本地截图至 /tmp/v16-g4-panel-audit/（绝不写入 Git 仓库）。
 *
 * 用法：
 *   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
 *   node scripts/research/v16-g4/panelAudit.mjs
 *
 * 可选环境变量：
 *   URL=http://127.0.0.1:4173   # 若省略则自动启动 vite preview 并于结束后关闭
 *   DEST=/tmp/v16-g4-panel-audit
 *   PW_CHROME=/path/to/chrome   # 若省略则自动探测 Playwright Chromium 或本机 Chrome
 *   SKIP_DEFEAT=1               # 跳过约 35s 的 F165 实时战败跑局（默认执行）
 */

import { chromium } from 'playwright';
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const DEST = process.env.DEST || '/tmp/v16-g4-panel-audit';
const SAVE_KEY = 'wendao_changsheng_save_v1';
const FIXTURES_DIR = 'scripts/research/v15-economy/generated-v22-fixtures/';
const SKIP_DEFEAT = process.env.SKIP_DEFEAT === '1';

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, hasTouch: true },
  { name: 'desktop', width: 1280, height: 800, hasTouch: false },
];

fs.mkdirSync(DEST, { recursive: true });

function loadFixture(file) {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, file), 'utf8'));
}

const manifest = loadFixture('manifest.json');

// Bundle scripts/research/v16-g2/cases.ts in-memory using esbuild (same pattern as preview.mjs)
const casesBuild = await build({
  entryPoints: ['scripts/research/v16-g2/cases.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { prepare, pair } = await import(
  'data:text/javascript;base64,' + Buffer.from(casesBuild.outputFiles[0].contents).toString('base64')
);

function findChromeExecutable() {
  if (process.env.PW_CHROME && fs.existsSync(process.env.PW_CHROME)) return process.env.PW_CHROME;
  const pwDefault = chromium.executablePath();
  if (pwDefault && fs.existsSync(pwDefault)) return pwDefault;
  const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(macChrome)) return macChrome;
  return undefined;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not become ready at ${url} within ${timeoutMs}ms`);
}

let previewProc = null;
let baseUrl = process.env.URL;
if (!baseUrl) {
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;
  previewProc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  previewProc.stderr.on('data', chunk => {
    const msg = String(chunk);
    if (msg.includes('Error')) process.stderr.write('[preview] ' + msg);
  });
  await waitForHttp(baseUrl);
  console.log(`[panelAudit] Started vite preview at ${baseUrl}`);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function buildF600FullSave() {
  const f = manifest.fixtures.find(x => x.fixtureId === 'f600-ascension');
  const s = loadFixture(f.savePath);
  pair(s);
  prepare(s, 'full');
  s.reincarnationCount = Math.max(s.reincarnationCount || 0, 1);
  s.daoTiers = {
    ...(s.daoTiers || {}),
    sword_dao: 3,
    alchemy_sage: 3,
    cave_dao: 3,
    market_tycoon: 3,
    sect_court: 3,
    star_dao: 3,
    body_dao: 3,
  };
  s.unlockedSystems = [
    'meridian', 'combat', 'gear', 'forge', 'refining', 'annals',
    'cave', 'market', 'codex', 'alchemy', 'arena', 'talents',
    'school', 'clones', 'prestige', 'sect', 'laws',
  ];
  s.spirit = Math.max(s.spirit || 0, 5000);
  s.daoEssence = Math.max(s.daoEssence || 0, 1200);
  s.talentPoints = Math.max(s.talentPoints || 0, 18);
  s.herbs = {
    ...(s.herbs || {}),
    green_spirit_grass: 120,
    jade_dew_orchid: 60,
    crimson_ginseng: 40,
  };
  if (s.sect && !s.sect.name) {
    s.sect.name = '青云道宗';
    s.sect.founded = true;
    s.sect.faith = Math.max(s.sect.faith || 0, 5000);
  }
  s.sceneIntrosSeen = [
    'meridian', 'combat', 'gear', 'forge', 'refining', 'annals',
    'cave', 'market', 'codex', 'alchemy', 'arena', 'talents',
    'school', 'clones', 'prestige', 'sect', 'laws',
  ];
  return { save: s, clockMs: f.clockMs };
}

function buildF0Save() {
  const f = manifest.fixtures.find(x => x.fixtureId === 'f0-fresh');
  const s = loadFixture(f.savePath);
  return { save: s, clockMs: f.clockMs };
}

function buildF64WakeSave() {
  const f = manifest.fixtures.find(x => x.fixtureId === 'f64-wake');
  const s = loadFixture(f.savePath);
  pair(s);
  prepare(s, 'full');
  return { save: s, clockMs: f.clockMs };
}

function buildF165Save() {
  const f = manifest.fixtures.find(x => x.fixtureId === 'f165-investment');
  const s = loadFixture(f.savePath);
  return { save: s, clockMs: f.clockMs };
}

/**
 * In-browser DOM quantitative panelization probe.
 * Strictly objective geometric & computed-style extraction — zero subjective heuristics.
 */
function probeScreenMetrics() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const round2 = n => Math.round(n * 100) / 100;

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.02) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0.5 || r.height <= 0.5) return false;
    if (r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh) return false;
    return true;
  }

  function clippedRect(el) {
    const r = el.getBoundingClientRect();
    let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.overflowX === 'scroll' || cs.overflowX === 'auto') {
        const cr = a.getBoundingClientRect();
        x1 = Math.max(x1, cr.left);
        x2 = Math.min(x2, cr.right);
      }
      if (cs.overflowY === 'hidden' || cs.overflowY === 'clip' || cs.overflowY === 'scroll' || cs.overflowY === 'auto') {
        const cr = a.getBoundingClientRect();
        y1 = Math.max(y1, cr.top);
        y2 = Math.min(y2, cr.bottom);
      }
    }
    x1 = Math.max(0, x1);
    y1 = Math.max(0, y1);
    x2 = Math.min(vw, x2);
    y2 = Math.min(vh, y2);
    if (x2 <= x1 || y2 <= y1) return null;
    return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 };
  }

  // Exact 2D rectangle union area via x-sweep line
  function unionArea(rects, clipBox) {
    const clipped = [];
    for (const r of rects) {
      const x1 = Math.max(r.x1, clipBox.x1);
      const y1 = Math.max(r.y1, clipBox.y1);
      const x2 = Math.min(r.x2, clipBox.x2);
      const y2 = Math.min(r.y2, clipBox.y2);
      if (x2 > x1 && y2 > y1) clipped.push({ x1, y1, x2, y2 });
    }
    if (!clipped.length) return 0;
    const xs = [...new Set(clipped.flatMap(r => [r.x1, r.x2]))].sort((a, b) => a - b);
    let area = 0;
    for (let i = 1; i < xs.length; i++) {
      const a = xs[i - 1], b = xs[i];
      if (b <= a) continue;
      const ys = clipped
        .filter(r => r.x1 < b && r.x2 > a)
        .map(r => [r.y1, r.y2])
        .sort((u, v) => u[0] - v[0]);
      let curEnd = -Infinity;
      for (const [y1, y2] of ys) {
        const s = Math.max(curEnd, y1);
        if (y2 > s) {
          area += (y2 - s) * (b - a);
          curEnd = y2;
        }
      }
    }
    return area;
  }

  function parseAlpha(colorStr) {
    if (!colorStr || colorStr === 'transparent' || colorStr === 'none') return 0;
    const m = colorStr.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i);
    if (!m) {
      // oklab / oklch / color(srgb ...)
      const m2 = colorStr.match(/\/\s*([\d.]+)(%?)\s*\)/);
      if (m2) return m2[2] ? parseFloat(m2[1]) / 100 : parseFloat(m2[1]);
      return colorStr.startsWith('color(') || colorStr.startsWith('ok') ? 1 : 0;
    }
    if (m[4] === undefined) return 1;
    return m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  }

  function hasOpaqueGradientBg(bgImg) {
    if (!bgImg || bgImg === 'none' || !bgImg.includes('gradient')) return false;
    // Extract all rgba/rgb color stops; if any has alpha >= 0.55 consider it a filled surface
    const rgbMatches = [...bgImg.matchAll(/rgba?\([^)]+\)/gi)];
    if (!rgbMatches.length) return false;
    let maxA = 0;
    for (const [c] of rgbMatches) {
      const a = parseAlpha(c);
      if (a > maxA) maxA = a;
    }
    return maxA >= 0.55;
  }

  function describeEl(el) {
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).map(c => '.' + c).join('')
      : '';
    return tag + cls;
  }

  function findFirstVisible(sel, root = document) {
    for (const el of root.querySelectorAll(sel)) {
      if (isVisible(el)) return el;
    }
    return null;
  }

  // 1. Shell & Chrome Inspection
  const shellEl = document.querySelector('.wd-shell, .app-shell');
  const rootDataUi = shellEl?.getAttribute('data-ui') || null;
  const rootClass = shellEl?.className || '';
  const activeView = document.querySelector('[data-view]')?.getAttribute('data-view') || null;
  const activeDomain = document.querySelector('[data-domain]')?.getAttribute('data-domain') || null;

  const openDialog = [...document.querySelectorAll('dialog[open], .wd-practice-room, .practice-room, .sd-desk')]
    .filter(isVisible)
    .at(-1) || null;
  const isModalSurface = !!openDialog;
  const queryScope = isModalSurface ? openDialog : document;

  const sceneFrameEl = findFirstVisible('section.game-scene', queryScope);
  const outerSceneFrameEl = findFirstVisible('section.game-scene', document);
  const scrimEl = findFirstVisible('.scene-art-scrim', queryScope);
  const outerScrimEl = findFirstVisible('.scene-art-scrim', document);
  const skyHudEl = isModalSurface ? null : findFirstVisible('.wd-sky-hud');
  const legacyHudEl = isModalSurface ? null : findFirstVisible('.fd-top-hud');
  const hudEl = skyHudEl || legacyHudEl;
  const sceneSealEl = findFirstVisible('.wd-scene-seal-bar', queryScope);
  const sceneTopbarEl = findFirstVisible('.scene-topbar', queryScope);
  const dockEl = isModalSurface ? null : findFirstVisible('.wd-dock-wrap, .fd-bottom-dock');

  // Extra sub-header bars (tabs / crossing / boss bar / mountain altitude pills)
  const subHeaderSelectors = [
    '.hall-crossing', '.codex-topbar', '.wb-hall-bar', '.im-controls-top',
    '.wd-subhall-tabs', '.gb-tabs', '.arena-mode-tabs', '.wd-scene-seal-bar',
    '.wd-ledger-head', '.wd-practice-head', '.sd-nav',
  ];
  const visibleTopHeaders = [];
  for (const el of [hudEl, sceneTopbarEl, sceneSealEl, ...subHeaderSelectors.map(s => findFirstVisible(s, queryScope))]) {
    if (!el || visibleTopHeaders.includes(el)) continue;
    const cr = clippedRect(el);
    if (cr && cr.y1 < 180 && cr.h < 140) {
      visibleTopHeaders.push(el);
    }
  }
  const hudRect = hudEl ? clippedRect(hudEl) : null;
  const topbarRect = sceneTopbarEl ? clippedRect(sceneTopbarEl) : null;
  const sealRect = sceneSealEl ? clippedRect(sceneSealEl) : null;
  const dockRect = dockEl ? clippedRect(dockEl) : null;

  const topHeaderBottoms = visibleTopHeaders.map(el => ({
    desc: describeEl(el),
    y1: round2(clippedRect(el).y1),
    y2: round2(clippedRect(el).y2),
    h: round2(clippedRect(el).h),
  }));
  const maxTopChromeBottom = topHeaderBottoms.length
    ? Math.max(...topHeaderBottoms.map(x => x.y2))
    : 0;

  const stageTop = isModalSurface ? 0 : (hudRect ? hudRect.y2 : (topbarRect ? topbarRect.y2 : 0));
  const stageBottom = isModalSurface ? vh : (dockRect ? dockRect.y1 : vh);
  const stageBox = { x1: 0, y1: stageTop, x2: vw, y2: Math.max(stageTop + 1, stageBottom) };
  const stageArea = (stageBox.x2 - stageBox.x1) * (stageBox.y2 - stageBox.y1);
  const viewportBox = { x1: 0, y1: 0, x2: vw, y2: vh };
  const viewportArea = vw * vh;

  // 2. Loaded Art Assets & Backdrop Exposure + Top Hard Seam Check
  const artEntries = [];
  const seenArt = new Set();
  for (const img of queryScope.querySelectorAll('img')) {
    if (!isVisible(img)) continue;
    const src = img.currentSrc || img.getAttribute('src') || '';
    if (!src.includes('/art/')) continue;
    const urlPath = src.replace(/^https?:\/\/[^/]+/, '');
    const raw = img.getBoundingClientRect();
    const clip = clippedRect(img);
    if (!clip) continue;
    const isBackdrop =
      img.classList.contains('scene-art-bg') ||
      /backdrop-art|im-panorama|wd-tower-bg|wd-homecoming-bg|wd-star-bg|wd-altar-bg|wd-zen-bg/.test(img.className) ||
      (raw.width >= vw * 0.72 && raw.height >= vh * 0.45);
    artEntries.push({
      kind: 'img',
      url: urlPath,
      cls: describeEl(img),
      loaded: img.complete && img.naturalWidth > 0,
      natural: [img.naturalWidth, img.naturalHeight],
      rawRect: [round2(raw.left), round2(raw.top), round2(raw.width), round2(raw.height)],
      clippedRect: [round2(clip.x1), round2(clip.y1), round2(clip.w), round2(clip.h)],
      clip,
      isBackdrop,
      el: img,
    });
    seenArt.add(urlPath);
  }
  // CSS background-image: url(/art/...)
  const bgScanEls = isModalSurface ? [openDialog, ...openDialog.querySelectorAll('*')] : [...document.querySelectorAll('*')];
  for (const el of bgScanEls) {
    if (!isVisible(el)) continue;
    const bg = getComputedStyle(el).backgroundImage;
    if (!bg || !bg.includes('/art/')) continue;
    const matches = [...bg.matchAll(/url\(["']?([^"')]*\/art\/[^"')]+)["']?\)/g)];
    if (!matches.length) continue;
    const raw = el.getBoundingClientRect();
    const clip = clippedRect(el);
    if (!clip) continue;
    for (const m of matches) {
      const urlPath = m[1].replace(/^https?:\/\/[^/]+/, '');
      const isBackdrop = raw.width >= vw * 0.7 && raw.height >= vh * 0.45;
      artEntries.push({
        kind: 'css-bg',
        url: urlPath,
        cls: describeEl(el),
        loaded: true,
        rawRect: [round2(raw.left), round2(raw.top), round2(raw.width), round2(raw.height)],
        clippedRect: [round2(clip.x1), round2(clip.y1), round2(clip.w), round2(clip.h)],
        clip,
        isBackdrop,
        el,
      });
      seenArt.add(urlPath);
    }
  }

  const backdropArts = artEntries.filter(a => a.isBackdrop);
  const backdropRawTopY = backdropArts.length ? round2(Math.min(...backdropArts.map(a => a.rawRect[1]))) : null;
  const backdropClippedTopY = backdropArts.length ? round2(Math.min(...backdropArts.map(a => a.clippedRect[1]))) : null;

  // Check if .wd-shell-main clips backdrop at hudBottom
  const shellMain = document.querySelector('.wd-shell-main');
  const shellMainRect = shellMain ? shellMain.getBoundingClientRect() : null;
  const shellMainOverflow = shellMain ? getComputedStyle(shellMain).overflowY : null;

  let hasTopHardSeam = false;
  let topSeamReason = '无';
  if (!isModalSurface) {
    if (hudRect && backdropClippedTopY !== null && backdropClippedTopY >= hudRect.y2 - 2) {
      hasTopHardSeam = true;
      topSeamReason = `主容器(.wd-shell-main overflow:${shellMainOverflow})在 y=${round2(shellMainRect?.top ?? hudRect.y2)}px 裁断底图，顶栏(${describeEl(hudEl)})高 ${round2(hudRect.h)}px`;
    } else if (topbarRect && topbarRect.h >= 28) {
      const tbCs = getComputedStyle(sceneTopbarEl);
      const tbBg = tbCs.backgroundColor;
      const tbImg = tbCs.backgroundImage;
      const tbBorder = parseFloat(tbCs.borderBottomWidth) || 0;
      if (parseAlpha(tbBg) >= 0.35 || hasOpaqueGradientBg(tbImg) || tbBorder >= 1) {
        hasTopHardSeam = true;
        topSeamReason = `旧 SceneFrame 实底/带底边顶栏(.scene-topbar)占 0–${round2(topbarRect.y2)}px`;
      }
    } else if (hudRect && backdropArts.length === 0) {
      hasTopHardSeam = true;
      topSeamReason = `顶栏(${describeEl(hudEl)})占 0–${round2(hudRect.y2)}px，舞台无直通顶边底图`;
    }
  }

  // Detect backdrop veil / scrim layers
  const veilEls = [...queryScope.querySelectorAll('.scene-art-scrim, [class*="backdrop-veil"], .wd-zen-mist, .wd-tower-veil')]
    .filter(isVisible);
  const backdropVeils = veilEls.map(el => {
    const cs = getComputedStyle(el);
    return {
      cls: describeEl(el),
      opacity: round2(parseFloat(cs.opacity)),
      bgColor: cs.backgroundColor,
      hasGradient: cs.backgroundImage !== 'none',
    };
  });

  // 3. Opaque Card / Box Detection + Nesting Depth + 2D Union Area
  const chromeRoots = [hudEl, dockEl, sceneSealEl, sceneTopbarEl].filter(Boolean);
  const isInsideChrome = el => chromeRoots.some(c => c === el || c.contains(el));

  const scopeRoot = isModalSurface ? openDialog : (document.querySelector('main#active-system') || document.body);
  const skipTags = new Set(['IMG', 'SVG', 'PATH', 'CANVAS', 'VIDEO', 'SCRIPT', 'STYLE', 'BR', 'HR', 'PICTURE', 'SOURCE', 'SPAN', 'STRONG', 'SMALL', 'EM', 'B', 'I', 'LABEL']);
  const backdropClassRe = /(backdrop|scrim|veil|mist|panorama|stage-bg|art-bg|scene-art|shell-main|scroll-layout|scroll-center|scroll-left|scroll-right|wd-shell|app-shell|app-stage|game-scene|scene-stage|wd-armory-body|wd-armory-scene|wd-tower-scene|wd-cultivation-scene|wd-world-scene|wd-cave-scene|wd-alchemy-scene|wd-arena-scene|wd-school-scene|wd-subhall-stage|wd-life-scroll|wd-scene-scroll-stage|wd-market-root|wd-clones-root|wd-laws-root|wb-stage-shell)/;
  const knownCardClassRe = /(wd-subhall-card|wd-subhall-hero-box|wd-life-card|wd-world-card|wd-scene-card|wd-rail-card|wd-armory-rail-card|wd-ledger|wd-settings-card|wd-clone-card|wd-clone-choice-card|wd-prestige-card|wd-roster-card|wd-roster-squad-card|wd-codex-flip-card|wd-arena-step-card|wd-school-trial-card|wd-kiln-art-box|wd-kiln-stage|wd-sword-compare-card|wd-compare-first|wd-weapon-reading|wd-law-reading|wd-law-leaf|ui-card|ui-edict-card|ink-panel|ink-card|wb-card|wb-boss-card|wb-shop-card|sd-set|sd-kit|sect-card|clone-card|codex-card|market-card|stall-card|shop-card|ferry-card)/;

  const cardEls = [];
  const namedCardCounts = {};
  const trackedNamedClasses = [
    'wd-subhall-card', 'wd-subhall-grid-2', 'wd-subhall-hero-box',
    'wd-life-card', 'wd-kiln-stage', 'wd-kiln-art-box', 'wd-life-tile-grid',
    'wd-world-grid', 'wd-world-card', 'wd-scene-card',
    'wd-rail-card', 'wd-armory-rail-card', 'wd-ledger',
    'wd-arena-step-card', 'wd-school-trial-card',
    'wd-roster-card', 'wd-roster-squad-card',
    'wd-settings-card', 'wd-clone-card', 'wd-codex-flip-card', 'wd-prestige-card',
    'wd-law-reading', 'wd-law-leaf', 'wb-boss-card', 'sd-set', 'sd-kit',
  ];
  for (const cls of trackedNamedClasses) {
    const cnt = [...scopeRoot.querySelectorAll('.' + cls)].filter(isVisible).length;
    if (cnt > 0) namedCardCounts[cls] = cnt;
  }

  for (const el of scopeRoot.querySelectorAll('*')) {
    if (skipTags.has(el.tagName)) continue;
    if (!isVisible(el)) continue;
    if (!isModalSurface && isInsideChrome(el)) continue;
    const clsStr = typeof el.className === 'string' ? el.className : '';
    const isKnownCard = knownCardClassRe.test(clsStr);
    if (!isKnownCard && el.getAttribute('aria-hidden') === 'true') continue;
    if (!isKnownCard && backdropClassRe.test(clsStr)) continue;

    const clip = clippedRect(el);
    if (!clip) continue;
    // Exclude tiny chips/buttons/tags unless explicitly a card class; exclude full-viewport containers
    const isFullViewport = clip.w >= vw * 0.96 && clip.h >= (stageBox.y2 - stageBox.y1) * 0.94;
    if (isFullViewport && !isKnownCard) continue;
    if (!isKnownCard && (clip.w < 72 || clip.h < 46)) continue;
    // Exclude plain small action buttons (single-action CTA buttons are controls, not panel cards)
    const isSimpleControl = (el.tagName === 'BUTTON' || el.tagName === 'A') && !isKnownCard && clip.h < 68;
    if (isSimpleControl) continue;

    const cs = getComputedStyle(el);
    if (!isKnownCard && cs.pointerEvents === 'none') continue;
    const bgAlpha = parseAlpha(cs.backgroundColor);
    const hasOpaqueBg = bgAlpha >= 0.45 || hasOpaqueGradientBg(cs.backgroundImage);
    if (!hasOpaqueBg) continue;

    const bw = Math.max(
      parseFloat(cs.borderTopWidth) || 0,
      parseFloat(cs.borderRightWidth) || 0,
      parseFloat(cs.borderBottomWidth) || 0,
      parseFloat(cs.borderLeftWidth) || 0,
    );
    const borderAlpha = Math.max(
      parseAlpha(cs.borderTopColor),
      parseAlpha(cs.borderBottomColor),
    );
    const hasBorder = bw >= 0.75 && borderAlpha >= 0.06;
    const hasRadius = parseFloat(cs.borderTopLeftRadius) >= 2;
    const hasShadow = cs.boxShadow && cs.boxShadow !== 'none';

    if (isKnownCard || hasBorder || hasRadius || hasShadow) {
      cardEls.push({
        el,
        desc: describeEl(el),
        clip,
        bgAlpha: round2(bgAlpha),
        radius: round2(parseFloat(cs.borderTopLeftRadius) || 0),
        isKnownCard,
      });
    }
  }

  const cardSet = new Set(cardEls.map(c => c.el));
  // Compute nesting depth for each detected card
  let maxCardNestingDepth = 0;
  let deepestNestingChain = [];
  for (const item of cardEls) {
    const chain = [item.desc];
    let cur = item.el.parentElement;
    while (cur && cur !== document.body) {
      if (cardSet.has(cur)) chain.unshift(describeEl(cur));
      cur = cur.parentElement;
    }
    if (chain.length > maxCardNestingDepth) {
      maxCardNestingDepth = chain.length;
      deepestNestingChain = chain;
    }
  }

  const cardRects = cardEls.map(c => c.clip);
  const cardAreaStage = unionArea(cardRects, stageBox);
  const cardAreaViewport = unionArea(cardRects, viewportBox);
  const cardCoverageStagePct = round2((cardAreaStage / Math.max(1, stageArea)) * 100);
  const cardCoverageViewportPct = round2((cardAreaViewport / Math.max(1, viewportArea)) * 100);

  // Backdrop art exposure: union of backdrop art inside stage MINUS cards covering it
  // Exact unobscured exposure: sample grid (4px step) over stageBox to get exact backdrop-minus-cards area!
  let backdropVisibleArea = 0;
  let backdropUnobscuredArea = 0;
  const backdropClips = backdropArts.map(a => a.clip);
  if (backdropClips.length > 0) {
    const step = 4;
    let totalPts = 0, bgPts = 0, exposedPts = 0;
    for (let y = stageBox.y1 + 2; y < stageBox.y2; y += step) {
      for (let x = stageBox.x1 + 2; x < stageBox.x2; x += step) {
        totalPts++;
        const inBg = backdropClips.some(r => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2);
        if (!inBg) continue;
        bgPts++;
        const inCard = cardRects.some(r => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2);
        if (!inCard) exposedPts++;
      }
    }
    backdropVisibleArea = totalPts > 0 ? round2((bgPts / totalPts) * 100) : 0;
    backdropUnobscuredArea = totalPts > 0 ? round2((exposedPts / totalPts) * 100) : 0;
  }

  // Hero / focal art objects (non-backdrop images >= 36x36) and whether they sit inside an opaque card box
  const heroObjects = artEntries
    .filter(a => !a.isBackdrop && a.clip.w >= 36 && a.clip.h >= 36)
    .slice(0, 12)
    .map(a => {
      let insideCard = false;
      let enclosingCard = null;
      for (let cur = a.el.parentElement; cur && cur !== document.body; cur = cur.parentElement) {
        if (cardSet.has(cur)) {
          insideCard = true;
          enclosingCard = describeEl(cur);
          break;
        }
      }
      return {
        url: a.url,
        cls: a.cls,
        rect: a.clippedRect,
        insideCard,
        enclosingCard,
      };
    });

  // 4. Desktop Layout & Side Rails Measurement (especially at 1280×800)
  const leftRailEl = findFirstVisible('.wd-scroll-left');
  const centerEl = findFirstVisible('.wd-scroll-center');
  const rightRailEl = findFirstVisible('.wd-scroll-right');
  const leftRect = leftRailEl ? clippedRect(leftRailEl) : null;
  const centerRect = centerEl ? clippedRect(centerEl) : null;
  const rightRect = rightRailEl ? clippedRect(rightRailEl) : null;

  let leftRailOpaquePct = 0;
  let rightRailOpaquePct = 0;
  if (leftRect) {
    const leftCards = cardEls.filter(c => leftRailEl.contains(c.el)).map(c => c.clip);
    leftRailOpaquePct = round2((unionArea(leftCards, viewportBox) / viewportArea) * 100);
  }
  if (rightRect) {
    const rightCards = cardEls.filter(c => rightRailEl.contains(c.el)).map(c => c.clip);
    rightRailOpaquePct = round2((unionArea(rightCards, viewportBox) / viewportArea) * 100);
  }

  let layoutType = '单列';
  if (isModalSurface) layoutType = '弹窗/全屏浮层';
  else if (sceneFrameEl) layoutType = '旧全屏(SceneFrame)';
  else if (leftRect && rightRect && centerRect) layoutType = '三栏';
  else if ((leftRect || rightRect) && centerRect) layoutType = '双栏';
  else if (findFirstVisible('.im-viewport, .wm-stage, .world-scroll')) layoutType = '全幅画卷';
  else if (cardEls.length >= 2) layoutType = '单列卡片';
  else layoutType = '单列全幅';

  // Shell Generation objective classification
  let shellGeneration = 'V16 全幅壳';
  if (sceneFrameEl) {
    shellGeneration = rootDataUi === 'v15' ? '旧 SceneFrame 暗幕壳(v15)' : '旧 SceneFrame 暗幕壳(嵌v16)';
  } else if (isModalSurface) {
    const modalUi = openDialog.getAttribute('data-ui') || openDialog.closest('[data-ui]')?.getAttribute('data-ui');
    shellGeneration = modalUi === 'v16'
      ? (cardEls.length >= 2 ? 'V16 弹层(内嵌卡片)' : 'V16 全幅弹层')
      : '旧 V15 弹层';
  } else if (
    namedCardCounts['wd-subhall-card'] ||
    namedCardCounts['wd-life-card'] ||
    namedCardCounts['wd-world-grid'] ||
    namedCardCounts['wd-scene-card'] ||
    namedCardCounts['wd-roster-card'] ||
    namedCardCounts['wd-settings-card'] ||
    cardCoverageStagePct >= 38
  ) {
    shellGeneration = 'V16 内嵌卡片';
  }

  const visibleDetailsCount = [...document.querySelectorAll('details')].filter(isVisible).length;

  const shellRect = shellEl ? clippedRect(shellEl) : null;
  const shellWidthPx = shellRect ? round2(shellRect.w) : vw;
  const shellStageBox = shellRect
    ? { x1: shellRect.x1, y1: stageBox.y1, x2: shellRect.x2, y2: stageBox.y2 }
    : stageBox;
  const shellStageArea = Math.max(1, (shellStageBox.x2 - shellStageBox.x1) * (shellStageBox.y2 - shellStageBox.y1));
  const cardCoverageInsideShellPct = round2((unionArea(cardRects, shellStageBox) / shellStageArea) * 100);

  return {
    viewport: [vw, vh],
    activeView,
    activeDomain,
    shell: {
      rootDataUi,
      rootClass,
      shellWidthPx,
      shellGeneration,
      hasSceneFrame: !!sceneFrameEl,
      hasOuterSceneFrame: !!outerSceneFrameEl,
      hasSceneArtScrim: !!scrimEl,
      hasOuterSceneArtScrim: !!outerScrimEl,
      hasSceneSeal: !!sceneSealEl,
      hasSkyHud: !!skyHudEl,
      hasLegacyTopHud: !!legacyHudEl,
      hasDock: !!dockEl,
      isModalSurface,
      modalDesc: openDialog ? describeEl(openDialog) : null,
    },
    topChrome: {
      hudHeight: hudRect ? round2(hudRect.h) : 0,
      hudBottom: hudRect ? round2(hudRect.y2) : 0,
      sealHeight: sealRect ? round2(sealRect.h) : 0,
      sealBottom: sealRect ? round2(sealRect.y2) : 0,
      topbarHeight: topbarRect ? round2(topbarRect.h) : 0,
      topbarBottom: topbarRect ? round2(topbarRect.y2) : 0,
      maxTopChromeBottom: round2(maxTopChromeBottom),
      headers: topHeaderBottoms,
      backdropRawTopY,
      backdropClippedTopY,
      hasTopHardSeam,
      topSeamReason,
    },
    cards: {
      opaqueCardCount: cardEls.length,
      maxCardNestingDepth,
      deepestNestingChain,
      cardCoverageStagePct,
      cardCoverageInsideShellPct,
      cardCoverageViewportPct,
      namedCardCounts,
      topCards: cardEls
        .map(c => ({ desc: c.desc, w: round2(c.clip.w), h: round2(c.clip.h), alpha: c.bgAlpha, radius: c.radius }))
        .sort((a, b) => b.w * b.h - a.w * a.h)
        .slice(0, 8),
    },
    desktop: {
      layoutType,
      columnWidths: [
        leftRect ? round2(leftRect.w) : 0,
        centerRect ? round2(centerRect.w) : 0,
        rightRect ? round2(rightRect.w) : 0,
      ],
      leftRailOpaquePct,
      rightRailOpaquePct,
      sideRailsTotalPct: round2(leftRailOpaquePct + rightRailOpaquePct),
    },
    art: {
      loadedArtUrls: [...seenArt].sort(),
      backdropArtUrls: [...new Set(backdropArts.map(a => a.url))].sort(),
      backdropStageFillPct: backdropVisibleArea,
      backdropUnobscuredPct: backdropUnobscuredArea,
      backdropVeils,
      heroObjects,
    },
    hygiene: {
      rootOverflowPx: round2(document.documentElement.scrollWidth - vw),
      visibleDetailsCount,
      stageRect: [round2(stageBox.x1), round2(stageBox.y1), round2(stageBox.x2 - stageBox.x1), round2(stageBox.y2 - stageBox.y1)],
    },
  };
}

const chromePath = findChromeExecutable();
const browser = await chromium.launch({
  executablePath: chromePath,
  args: ['--disk-cache-size=1', '--media-cache-size=1', '--disable-gpu-shader-disk-cache'],
});

const results = [];
const allErrors = [];

async function openFreshPage(vp, fixtureData, waitSelector = '[data-tower=floor]') {
  const page = await browser.newPage({
    viewport: { width: vp.width, height: vp.height },
    reducedMotion: 'reduce',
    hasTouch: vp.hasTouch,
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 260)); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 260)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`); });
  await page.clock.setFixedTime(fixtureData.clockMs);
  await page.addInitScript(({ save, key }) => {
    if (!sessionStorage.getItem('audit_seeded')) {
      sessionStorage.setItem('audit_seeded', '1');
      if (save) localStorage.setItem(key, JSON.stringify(save));
    }
  }, { save: fixtureData.save, key: SAVE_KEY });
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.locator(waitSelector).first().waitFor({ state: 'visible', timeout: 15000 });
  await sleep(450);
  return { page, errors };
}

async function capture(page, errors, vp, screenId, label, fixtureTag) {
  await sleep(350);
  // Wait for any visible images to finish decoding (max 1.2s)
  await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')].filter(i => i.offsetWidth > 0 && !i.complete);
    await Promise.race([
      Promise.all(imgs.map(i => i.decode().catch(() => {}))),
      new Promise(r => setTimeout(r, 1200)),
    ]);
  });
  const shotDir = path.join(DEST, vp.name);
  const shotPath = path.join(shotDir, `${screenId}.jpg`);
  let savedShot = null;
  if (process.env.NO_SHOTS !== '1') {
    try {
      fs.mkdirSync(shotDir, { recursive: true });
      await page.screenshot({ path: shotPath, type: 'jpeg', quality: 75 });
      savedShot = shotPath;
    } catch (err) {
      console.warn(`[panelAudit] Screenshot skipped (${screenId}): ${err.code || err.message.slice(0, 80)}`);
    }
  }
  const metrics = await page.evaluate(probeScreenMetrics);
  const entry = {
    screenId,
    label,
    fixture: fixtureTag,
    viewportName: vp.name,
    screenshot: savedShot,
    consoleErrors: errors.slice(),
    ...metrics,
  };
  results.push(entry);
  console.log(
    `[${vp.name.padEnd(7)}] ${screenId.padEnd(18)} | ${metrics.shell.shellGeneration.padEnd(20)} | cards=${String(metrics.cards.opaqueCardCount).padStart(2)} depth=${metrics.cards.maxCardNestingDepth} cov=${String(metrics.cards.cardCoverageStagePct).padStart(5)}% | bgExp=${String(metrics.art.backdropUnobscuredPct).padStart(5)}% | seam=${metrics.topChrome.hasTopHardSeam ? 'Y' : 'N'} top=${metrics.topChrome.maxTopChromeBottom}px`
  );
  return entry;
}

async function clickDock(page, domainId) {
  await page.locator(`[data-domain-tab="${domainId}"]`).first().click();
  await sleep(420);
}

async function openMountainAndEnter(page, buildingId) {
  await clickDock(page, 'mountain');
  await page.locator('.im-viewport').first().waitFor({ state: 'visible', timeout: 8000 });
  await sleep(320);
  // Click building directly (even if off-viewport in pan canvas, DOM click enters cleanly via React onClick)
  const btn = page.locator(`[data-mountain-building="${buildingId}"], [data-hub-entry="${buildingId}"]`).first();
  if (await btn.count() > 0) {
    await btn.evaluate(el => el.click());
  } else {
    throw new Error(`Mountain building not found: ${buildingId}`);
  }
  await sleep(550);
}

async function selectArmoryRoute(page, routeLabelText) {
  // Click SceneSeal button to open route drawer
  await page.locator('.wd-scene-seal').first().click();
  await sleep(300);
  await page.locator('.wd-route-option', { hasText: routeLabelText }).first().click();
  await sleep(500);
}

async function returnFromSceneFrame(page) {
  // Close any open modal/dialog inside the scene first
  for (let i = 0; i < 2; i++) {
    if (await page.locator('dialog[open]').first().isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await sleep(300);
    }
  }
  if (await page.locator('.scene-back-btn').first().isVisible().catch(() => false)) {
    await page.locator('.scene-back-btn').first().click();
    await sleep(420);
    return;
  }
  await page.keyboard.press('Escape');
  await sleep(420);
}

try {
  for (const vp of VIEWPORTS) {
    console.log(`\n========== AUDIT VIEWPORT: ${vp.name} (${vp.width}×${vp.height}) ==========`);

    // ---------------------------------------------------------
    // 1. F0 新档 (f0-fresh.save.json)
    // ---------------------------------------------------------
    {
      const { page, errors } = await openFreshPage(vp, buildF0Save());
      await page.keyboard.press('Escape').catch(() => {});
      await sleep(300);
      await capture(page, errors, vp, 'S01_f0', '演武·锁妖塔首页 (F0新档)', 'f0');

      // S02 (F0 心镜演武)
      const practiceBtn = page.locator('[data-testid="practice-entry"]').first();
      if (await practiceBtn.isVisible().catch(() => false)) {
        await practiceBtn.click();
        await sleep(500);
        await capture(page, errors, vp, 'S02_f0_practice', '演武·心镜演武 (F0新档)', 'f0');
        await page.keyboard.press('Escape');
        await sleep(350);
      }

      // S03 (F0 坐禅破境)
      await clickDock(page, 'cultivation');
      await capture(page, errors, vp, 'S03_f0', '修行·坐禅破境 (F0新档)', 'f0');

      // S04 (F0 经脉脉道)
      await page.locator('[data-cultivation-tab="meridian"]:visible').first().click();
      await sleep(450);
      await capture(page, errors, vp, 'S04_f0', '修行·经脉脉道 (F0新档)', 'f0');

      // S26 (F0 存档设置)
      await page.getByRole('button', { name: '存档与设置' }).first().click();
      await sleep(450);
      await capture(page, errors, vp, 'S26_f0', '存档与设置 (F0新档)', 'f0');

      allErrors.push(...errors.map(e => `[${vp.name}:f0] ${e}`));
      await page.close();
    }

    // ---------------------------------------------------------
    // 2. F64 归山·出关聚宝仪与账簿 (f64-wake.save.json)
    // ---------------------------------------------------------
    {
      const { page, errors } = await openFreshPage(vp, buildF64WakeSave(), '[data-testid="return-card"]');
      await capture(page, errors, vp, 'S05', '归山·出关聚宝仪 (F64离线8h)', 'f64-wake');

      const ledgerBtn = page.locator('[data-testid="return-ledger-open"]').first();
      if (await ledgerBtn.isVisible().catch(() => false)) {
        await ledgerBtn.click();
        await sleep(400);
        await capture(page, errors, vp, 'S05_ledger', '归山·出关账簿展开 (F64离线8h)', 'f64-wake');
      }
      allErrors.push(...errors.map(e => `[${vp.name}:f64] ${e}`));
      await page.close();
    }

    // ---------------------------------------------------------
    // 3. F165 演武·战败结算 (optional fast defeat)
    // ---------------------------------------------------------
    if (!SKIP_DEFEAT) {
      const { page, errors } = await openFreshPage(vp, buildF165Save());
      try {
        await page.locator('[data-guide="tower-enter"]').first().click();
        await page.locator('[data-v9="chain-report"]').first().waitFor({ state: 'visible', timeout: 120000 });
        await sleep(450);
        await capture(page, errors, vp, 'S02_defeat', '演武·战败结算 (F165真实战败)', 'f165');

        const mirrorBtn = page.locator('[data-testid="practice-entry"]').first();
        if (await mirrorBtn.isVisible().catch(() => false)) {
          await mirrorBtn.click();
          await page.locator('[data-testid="practice-ready"]').first().waitFor({ state: 'visible', timeout: 10000 });
          await sleep(400);
          await capture(page, errors, vp, 'S02', '演武·心镜演武 (F165战败后同敌试演)', 'f165');
        }
      } catch (err) {
        console.warn(`[${vp.name}] F165 defeat skipped/failed: ${err.message.slice(0, 140)}`);
      }
      allErrors.push(...errors.map(e => `[${vp.name}:f165] ${e}`));
      await page.close();
    }

    // ---------------------------------------------------------
    // 4. F600 / R10 全解锁测试档 — 全站 22+ 屏完整遍历
    // ---------------------------------------------------------
    {
      const { page, errors } = await openFreshPage(vp, buildF600FullSave());

      // S01 演武·锁妖塔首页 (F600)
      await capture(page, errors, vp, 'S01', '演武·锁妖塔首页 (F600/R10)', 'f600');

      // S02 心镜演武 (if skipped defeat, still capture S02 from F600)
      if (SKIP_DEFEAT) {
        const pBtn = page.locator('[data-testid="practice-entry"]').first();
        if (await pBtn.isVisible().catch(() => false)) {
          await pBtn.click();
          await sleep(450);
          await capture(page, errors, vp, 'S02', '演武·心镜演武 (F600/R10)', 'f600');
          await page.keyboard.press('Escape');
          await sleep(350);
        }
      }

      // S03 修行·坐禅破境 (F600)
      await clickDock(page, 'cultivation');
      await capture(page, errors, vp, 'S03', '修行·坐禅破境 (F600/R10)', 'f600');

      // S04 修行·经脉脉道 (F600)
      await page.locator('[data-cultivation-tab="meridian"]:visible').first().click();
      await sleep(500);
      await capture(page, errors, vp, 'S04', '修行·经脉脉道 (F600/R10)', 'f600');

      // S06 器阵·藏剑阁（常态 / 对比 / 推演）
      await clickDock(page, 'armory');
      await sleep(500);
      await capture(page, errors, vp, 'S06', '器阵·藏剑阁 (常态)', 'f600');

      // S06_compare 同槽对比
      const cand = page.locator('[data-object-id="r_candidate_cleaver"]:visible').first();
      if (await cand.isVisible().catch(() => false)) {
        await cand.click();
        await sleep(400);
        await capture(page, errors, vp, 'S06_compare', '器阵·藏剑阁 (同槽对比)', 'f600');
      }

      // S06_investment 锋芒推演
      const invBtn = page.locator('[data-testid="investment-open"]:visible').first();
      if (await invBtn.isVisible().catch(() => false)) {
        await invBtn.click();
        await sleep(450);
        await capture(page, errors, vp, 'S06_investment', '器阵·藏剑阁 (锋芒推演)', 'f600');
        await page.keyboard.press('Escape');
        await sleep(350);
      }

      // S08 铸剑台 (ForgeHallPanel)
      await selectArmoryRoute(page, '铸剑升星');
      await capture(page, errors, vp, 'S08', '铸剑台 (ForgeHallPanel)', 'f600');

      // S09 铭纹殿 (RefiningPanel)
      await selectArmoryRoute(page, '铭纹引雷');
      await capture(page, errors, vp, 'S09', '铭纹殿 (RefiningPanel)', 'f600');

      // S10 历世器录 (AnnalsHallPanel)
      await selectArmoryRoute(page, '器传本命');
      await capture(page, errors, vp, 'S10', '历世器录 (AnnalsHallPanel)', 'f600');

      // S07 器阵·星宫请星台（常态 / 初缘 / 名册）
      await selectArmoryRoute(page, '星宫 · 请星台');
      await sleep(450);
      await capture(page, errors, vp, 'S07', '器阵·星宫请星台 (常态)', 'f600');

      // S07_bond 初缘
      const bondBtn = page.locator('[data-star-call="wishlist"]:visible').first();
      if (await bondBtn.isVisible().catch(() => false)) {
        await bondBtn.click();
        await sleep(400);
        await capture(page, errors, vp, 'S07_bond', '器阵·星宫请星台 (双人初缘)', 'f600');
        await page.keyboard.press('Escape');
        await sleep(350);
      }

      // S07_roster 护道名册
      await selectArmoryRoute(page, '星宫 · 护道名册');
      await capture(page, errors, vp, 'S07_roster', '器阵·星宫护道名册 (StarGuardianRoster)', 'f600');

      // S11 问道星盘 (TalentsPanel)
      await selectArmoryRoute(page, '星宫 · 问道星盘');
      await capture(page, errors, vp, 'S11', '问道星盘 (TalentsPanel)', 'f600');

      // S12 仙山全景 (ImmortalMountainMap)
      await clickDock(page, 'mountain');
      await page.locator('.im-viewport').first().waitFor({ state: 'visible', timeout: 8000 });
      await sleep(450);
      await capture(page, errors, vp, 'S12', '仙山全景 (ImmortalMountainMap)', 'f600');

      // S13 山河主域 (WorldJourneys) + S13_scroll (九州山河图 WorldMapStage)
      await clickDock(page, 'world');
      await sleep(450);
      await capture(page, errors, vp, 'S13', '山河主域 (WorldJourneys)', 'f600');

      const mapBtn = page.getByRole('button', { name: '九州山河图' }).first();
      if (await mapBtn.isVisible().catch(() => false)) {
        await mapBtn.click();
        await sleep(550);
        await capture(page, errors, vp, 'S13_scroll', '九州山河图 (WorldMapStage)', 'f600');
        await page.keyboard.press('Escape');
        await sleep(400);
      }

      // S14 天骄论道台 (ArenaPanel)
      await page.locator('[data-world-card="arena"]').first().click();
      await sleep(500);
      await capture(page, errors, vp, 'S14', '天骄论道台 (ArenaPanel)', 'f600');
      await page.locator('.wd-scene-seal').first().click().catch(() => page.keyboard.press('Escape'));
      await sleep(400);

      // S15 天下名门 (SchoolPanel)
      await clickDock(page, 'world').catch(() => {});
      await page.locator('[data-world-card="school"]').first().click();
      await sleep(500);
      await capture(page, errors, vp, 'S15', '天下名门 (SchoolPanel)', 'f600');
      await page.locator('.wd-scene-seal').first().click().catch(() => page.keyboard.press('Escape'));
      await sleep(400);

      // S24 镇世碑 · 世界首领 (WorldBossStage)
      await clickDock(page, 'world').catch(() => {});
      await page.locator('[data-world-card="world_boss"]').first().click();
      await sleep(600);
      await capture(page, errors, vp, 'S24', '镇世碑·世界首领 (WorldBossStage)', 'f600');
      await returnFromSceneFrame(page);

      // S25 问剑牌局 / 剑匣 (SwordDeck)
      await clickDock(page, 'world').catch(() => {});
      await page.locator('[data-world-card="sword_deck"]').first().click();
      await sleep(600);
      // Skip initial tutorial offer if shown so we measure the real SwordDeck desk
      const skipOffer = page.locator('[data-sword="exit"]', { hasText: '跳过' }).first();
      if (await skipOffer.isVisible().catch(() => false)) {
        await skipOffer.click();
        await sleep(450);
      }
      await capture(page, errors, vp, 'S25', '问剑牌局·剑匣 (SwordDeck)', 'f600');
      // Exit SwordDeck cleanly via [data-sword="exit"] (up to 2 clicks if tutorial/confirm)
      for (let i = 0; i < 3; i++) {
        const sdExit = page.locator('[data-sword="exit"]:visible').first();
        if (await sdExit.isVisible().catch(() => false)) {
          await sdExit.click();
          await sleep(400);
        } else {
          break;
        }
      }
      if (await page.locator('dialog.sd-desk[open]').isVisible().catch(() => false)) {
        await page.keyboard.press('Escape');
        await sleep(350);
      }

      // S16 五方洞府 (CavePanel)
      await openMountainAndEnter(page, 'cave');
      await capture(page, errors, vp, 'S16', '五方洞府 (CavePanel)', 'f600');
      await page.locator('.wd-scene-seal').first().click().catch(() => page.keyboard.press('Escape'));
      await sleep(400);

      // S17 控火丹房 (AlchemyPanel)
      await openMountainAndEnter(page, 'alchemy');
      await capture(page, errors, vp, 'S17', '控火丹房 (AlchemyPanel)', 'f600');
      await page.locator('.wd-scene-seal').first().click().catch(() => page.keyboard.press('Escape'));
      await sleep(400);

      // S18 万宝仙坊 (MarketPanel: 常市 / 夜市 / 雅集)
      await openMountainAndEnter(page, 'market');
      await capture(page, errors, vp, 'S18', '万宝仙坊·常市 (MarketPanel)', 'f600');
      for (const [tabId, subId, subLabel] of [
        ['night', 'S18_night', '万宝仙坊·夜渡鬼市 (MarketPanel)'],
        ['gathering', 'S18_gathering', '万宝仙坊·雅集换宝 (MarketPanel)'],
      ]) {
        const tabBtn = page.locator(`[data-market-tab="${tabId}"]`).first();
        if (await tabBtn.isVisible().catch(() => false)) {
          await tabBtn.click();
          await sleep(450);
          await capture(page, errors, vp, subId, subLabel, 'f600');
        }
      }
      await returnFromSceneFrame(page);

      // S19 博古仙录 / 历世图鉴 (CodexPanel)
      await openMountainAndEnter(page, 'codex');
      await capture(page, errors, vp, 'S19', '历世图鉴·博古仙录 (CodexPanel)', 'f600');
      await returnFromSceneFrame(page);

      // S20 化身崖 (ClonePanel)
      await openMountainAndEnter(page, 'clone_cliff');
      await capture(page, errors, vp, 'S20', '化身崖 (ClonePanel)', 'f600');
      await returnFromSceneFrame(page);

      // S21 宗门大殿 / 开宗立派 (SectPanel)
      await openMountainAndEnter(page, 'sect_hall');
      await capture(page, errors, vp, 'S21', '开宗立派·宗门大殿 (SectPanel)', 'f600');
      await returnFromSceneFrame(page);

      // S22 天道法则 (LawsPanel)
      await openMountainAndEnter(page, 'law_observatory');
      await capture(page, errors, vp, 'S22', '天道法则 (LawsPanel)', 'f600');
      await returnFromSceneFrame(page);

      // S23 轮回渡口 / 飞升仙门 (PrestigePanel / AscensionScene)
      await openMountainAndEnter(page, 'rebirth_gate');
      await capture(page, errors, vp, 'S23', '渡口兵解·飞升仙门 (PrestigePanel/AscensionScene)', 'f600');
      // Check if we can toggle between river (PrestigePanel) and sky (AscensionScene)
      const toggleShore = page.locator('button', { hasText: /九霄仙门|飞升|回轮回渡口|渡口/ }).first();
      if (await toggleShore.isVisible().catch(() => false)) {
        const beforeText = await toggleShore.innerText();
        await toggleShore.click();
        await sleep(500);
        await capture(page, errors, vp, 'S23_alt', `渡口/飞升另一岸 (点击:${beforeText.trim().slice(0, 12)})`, 'f600');
      }
      await returnFromSceneFrame(page);

      // S26 存档与设置 (SaveModal)
      await clickDock(page, 'tower').catch(() => {});
      await page.getByRole('button', { name: '存档与设置' }).first().click();
      await sleep(450);
      await capture(page, errors, vp, 'S26', '存档与设置 (SaveModal)', 'f600');

      allErrors.push(...errors.map(e => `[${vp.name}:f600] ${e}`));
      await page.close();
    }
  }
} finally {
  await browser.close();
  if (previewProc) previewProc.kill('SIGTERM');
}

const report = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  totalCaptures: results.length,
  errors: allErrors,
  results,
};

const outJson = path.join(DEST, 'audit-report.json');
fs.writeFileSync(outJson, JSON.stringify(report, null, 2));
console.log(`\n[panelAudit] Completed ${results.length} captures -> ${outJson}`);
if (allErrors.length > 0) {
  console.warn(`[panelAudit] Console/HTTP warnings (${allErrors.length}):`, allErrors.slice(0, 10));
}

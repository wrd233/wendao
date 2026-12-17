import type { RtsOwner } from '../../data/sectRts';
import type { RtsNode } from '../../engine/sectRtsEngine';

type Brush = CanvasRenderingContext2D;
type Pigment = string | CanvasGradient;
type Site = Pick<RtsNode, 'kind' | 'owner' | 'hq' | 'holy' | 'level'>;
type Air = { now: number; reduced: boolean; eco?: boolean };

export const RTS_COLORS: Record<RtsOwner, string> = {
  player: '#91e5c4', enemy: '#f48e79', rival: '#c49bff', neutral: '#c3bcab',
};

const GILT = '#f3cf82';
const IVORY = '#fff5c4';
const INK = '#091314';
const TAU = 2 * Math.PI;
const GLAZE = {
  player: ['#26665e', '#0c3839', '#62c5aa'],
  enemy: ['#894039', '#472125', '#e68161'],
  rival: ['#5f447b', '#351e47', '#a986d6'],
  neutral: ['#4a5857', '#212f30', '#93988a'],
};
const GOLD = ['#aa6d29', '#562e14', '#ffdc84'];

// Paint each architecture only once. Coordinates are local to the stone footing,
// not a screen location: the same tile works after a camera pan or a new layout.
function path(c: Brush, shape: string, paint?: Pigment, edge?: string, width = .8) {
  const p = new Path2D(shape);
  if (paint) { c.fillStyle = paint; c.fill(p); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
}

function gradient(c: Brush, y: number, end: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, end);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}

function mist(c: Brush, x: number, y: number, r: number, color: string) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function terrace(c: Brush, site: Site, color: string) {
  c.save();
  c.scale(1, .5);
  mist(c, 2, 12, 34, '#050a0cfa');
  c.restore();
  // Broken, light-catching shale rather than a regular base disc.
  path(c, 'M-24 1L-22 8 -17 8 -14 13 -2 16 5 15 9 17 21 9 25 4 21 -3Z',
    gradient(c, -2, 14, ['#384140', '#101d20', '#091214']), '#111c20', 2);
  path(c, 'M-24 1L-19 2 -17 9 -22 6Z M-16 4L-11 6 -10 12 -15 10Z M14 8L22 1 18 10 13 13Z',
    '#6873728f');
  path(c, 'M-24 1L-19 -5 -11 -6 4 -9 19 -5 25 2 17 8 5 10 -2 9 -9 10 -22 5Z',
    gradient(c, -7, 9, ['#162325', '#65716a', '#343c37']), '#96967f');
  path(c, 'M-21 -1L-12 4 0 7 17 4 21 0 M-20 6L-16 7 M16 9L21 6', undefined, color + 'a0');
  path(c, 'M-16 1L-10 -6 12 -6 16 2 12 5 -12 5Z', '#233535', '#b5b397');
  path(c, 'M-5 3H5L10 10H-10Z', '#2f3f3d', '#8e937c');
  path(c, 'M-6 4H6 M-7 6H7 M-8 8H8', undefined, '#d3c9a3');
  // Dwarf pines picked out on the western ledge of a mountain temple.
  if (site.kind === 'camp' || site.kind === 'shrine') {
    path(c, 'M-19 3Q-21 -4 -17 -8T-20 -14 M-19 -5L-24 -8', undefined, '#271b13', 1.7);
    path(c, 'M-27 -7L-24 -10 -18 -10 -15 -7Z M-23 -12Q-21 -18 -16 -14L-13 -12Z', '#16362f', '#7d9c7b');
  }
}

// A hip-and-gable roof: light and dark slopes, bowed ridge, upturned eaves,
// and a second return below the eave for the shadow of the wooden rafters.
function eaves(c: Brush, y: number, width: number, rise: number, tile: string[], edge: string) {
  c.save();
  c.translate(0, y);
  c.scale(width / 20, rise / 10);
  path(c, 'M-20 -4Q-17 4 -9 4L9 4Q17 4 20 -4Z', '#101915', '#101915', 1.8);
  path(c, 'M-20 -4Q-11 -3 -8 -10L6 -10Q12 -3 20 -4Q18 0 8 2L-10 2Q-18 0 -20 -4Z',
    gradient(c, -10, 2, [tile[2], tile[0], tile[1]]), INK);
  path(c, 'M6 -10Q12 -3 20 -4Q17 0 8 2Z', '#07131766');
  path(c, 'M-20 -4Q-11 -3 -8 -10L-10 2Q-18 0 -20 -4Z', '#fff5c321');
  path(c, 'M-7 -9Q-7 -3 -11 1 M-5 -9L-7 1 M-3 -9L-4 1 M0 -9L0 1 M3 -9L4 1 M5 -9L8 1 M8 -8L14 -1',
    undefined, '#fff9c338', .8);
  path(c, 'M-20 -4Q-16 2 0 2Q16 2 20 -4 M-11 -12Q-8 -9 0 -10Q9 -9 10 -12',
    undefined, edge, 1.2);
  path(c, 'M-18 -1L-18 2 M18 -1L18 2 M-9 -10L-9 -13 M8 -10L8 -13', undefined, edge);
  c.restore();
}

function hall(c: Brush, floor: number, w: number, h: number, tile: string[], edge: string, lit: boolean) {
  c.save();
  c.translate(0, floor);
  c.scale(w / 20, 1);
  path(c, 'M-14 0H14V3H-14Z', '#797563', '#292c25');
  path(c, 'M-14 0H14', undefined, edge, 1.2);
  c.fillStyle = gradient(c, -h, 0, [INK, tile[1]]);
  c.fillRect(-13, -h, 26, h);
  for (const x of [-12, -4, 4, 12]) {
    c.fillStyle = '#4b3222'; c.fillRect(x - 1.4, -h, 2.8, h);
    c.fillStyle = edge; c.fillRect(x - 1, -h, .9, h);
  }
  for (const x of [-10, -7.5, -2, .5, 6, 8.5]) {
    c.fillStyle = lit ? (Math.abs(x) < 4 ? IVORY : '#ecab52') : '#b8b693';
    c.fillRect(x, -h + 3, 1.55, h - (Math.abs(x) < 4 ? 3 : 5));
  }
  c.restore();
}

function temple(c: Brush, site: Site, tile: string[], edge: string) {
  const tier = site.holy ? 4 : site.level;
  const width = tier === 1 ? site.hq ? 19 : 15 : tier === 2 ? 20 : 22;
  const occupied = site.owner !== 'neutral';
  const roof = tier === 4 ? GOLD : tile;
  const trim = tier === 4 ? IVORY : edge;
  if (tier >= 2 || site.hq) {
    // Ancestral halls have two watch pavilions and lantern gardens.
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(16 * sign, 0);
      hall(c, 0, 9, 8, tile, edge, occupied);
      eaves(c, -8, 9, 6, tile, edge);
      c.restore();
    }
  }
  const height = (tier > 1 ? 13 : 11) + (site.hq && tier < 3 ? 4 : 0);
  hall(c, 1, width, height, tile, edge, occupied);
  eaves(c, 1 - height, width, tier > 1 ? 12 : 10, roof, trim);
  if (site.hq && tier < 3) {
    c.save(); c.translate(0, 1 - height);
    path(c, 'M-2 -10L0 -17 2 -10 M-6 -6L0 -9 6 -6 0 -4Z', GILT, IVORY, .7);
    c.restore();
  }
  if (tier >= 3) {
    hall(c, -20, 13, 9, tile, trim, true);
    eaves(c, -28, 16, 9, roof, trim);
  }
  if (tier === 4) {
    path(c, 'M-8 -36Q-7 -39 0 -45Q7 -39 8 -36Z M0 -45V-50', '#f8cf69', IVORY, 1.3);
    path(c, 'M-6 -36Q-5 -39 0 -45Q-1 -41 1 -36Z', '#fff5c7');
  }
  if (site.hq || tier === 4) {
    mist(c, 0, -4, 14, '#ffd16674');
    for (const sign of [-1, 1]) {
      c.save(); c.scale(sign, 1);
      path(c, 'M12 5V-6 M10 -6H14', undefined, '#ffd18e', 1.1);
      path(c, 'M10 -5H14V-1H10Z', '#f8a340', IVORY);
      c.restore();
    }
  }
}

function pagoda(c: Brush, site: Site, tile: string[], edge: string) {
  const roofs = site.holy ? 4 : site.level + 1;
  for (let i = 0; i < roofs; i++) {
    const w = 15 - i * 2;
    hall(c, 1 - i * 9, w - 4, 10, tile, edge, true);
    eaves(c, -9 - i * 9, w, 7, site.holy ? GOLD : tile, edge);
  }
  path(c, 'M-14 4L-18 -7 -12 -3 -8 4Z M14 4L18 -7 12 -3 8 4Z', tile[0], edge);
}

function bastion(c: Brush, site: Site, tile: string[], edge: string) {
  path(c, 'M-21 4L-18 -12H18L21 4H7V-1C7 -10 -7 -10 -7 -1V4Z',
    gradient(c, -12, 4, ['#9f927a', '#595851', '#272c2b']), '#c8b997');
  path(c, 'M-19 -6H-9 M-20 -1H-10 M10 -6H19 M10 -1H20 M-15 -1V-6 M15 -1V-6', undefined, '#282d2f');
  for (const sign of [-1, 1]) {
    c.save(); c.translate(15 * sign, -11);
    hall(c, 0, 8, 8, tile, edge, true);
    eaves(c, -8, 9, 6, tile, edge);
    c.restore();
  }
  if (site.level > 1) { hall(c, -12, 11, 10, tile, edge, true); eaves(c, -20, 14, 10, tile, edge); }
}

function brazier(c: Brush, forge: boolean, holy: boolean) {
  const brass = gradient(c, -25, 1, ['#967a43', '#f9d489', '#71532c', '#373629', '#ab8646']);
  path(c, 'M-13 3L-9 -8H-5L-8 3Z M13 3L9 -8H5L8 3Z', brass, GILT);
  if (forge) {
    path(c, 'M-17 -7L-19 -25 -14 -26 -9 -7Z M17 -7L19 -25 14 -26 9 -7Z', brass, '#b79255');
    path(c, 'M-16 -8L-8 -26H8L16 -8 11 -2H-11Z', brass, GILT);
    path(c, 'M-9 -5Q-6 -21 0 -20Q6 -21 9 -5Z', '#512415', '#f39d42');
    path(c, 'M-11 -26H11V-22H-11Z M-17 -8H17V-5H-17Z', brass, GILT);
    if (holy) path(c, 'M-14 -24L-8 -37 0 -31 8 -37 14 -24Z', '#342241', GILT);
  } else {
    path(c, 'M-11 -16C-23 -27 -24 -13 -12 -11 M11 -16C23 -27 24 -13 12 -11', undefined, '#bb9d66', 1.8);
    path(c, 'M-14 -17Q-16 -2 0 -3Q16 -2 14 -17Z', brass, GILT);
    path(c, 'M-16 -17Q0 -21 16 -17Q0 -12 -16 -17Z', '#291f1c', '#dbc48e', 1.3);
    path(c, 'M-4 -17L-7 -28 M0 -17V-32 M4 -17L7 -28', undefined, '#e5ac83', 1.2);
    path(c, 'M-7 -28V-30 M0 -32V-34 M7 -28V-30', undefined, '#ff7740', 2);
    path(c, 'M-4 -10L0 -14 4 -10 0 -6Z', '#794020', '#ffeda6');
  }
}

function gate(c: Brush) {
  mist(c, 0, -10, 25, '#ac76e478');
  path(c, 'M-13 1L-20 -11 -13 -26 -7 -21 -11 -12 -5 2Z M13 1L20 -11 13 -26 7 -21 11 -12 5 2Z',
    gradient(c, -23, 0, ['#9580a7', '#372c4d', '#472c55']), '#d9c3ec');
  path(c, 'M-6 -24L0 -33 6 -24 0 -18Z', '#654093', '#edceff', 1.5);
  path(c, 'M-3 -24L0 -28 3 -24 0 -21Z', '#fffade');
}

function paintTile(c: Brush, site: Site) {
  c.lineJoin = 'round';
  const color = RTS_COLORS[site.owner];
  const tile = GLAZE[site.owner];
  const edge = site.holy || site.hq ? GILT : color;
  if (site.holy || site.hq || site.owner !== 'neutral') {
    mist(c, 0, -8, 36, (site.holy ? GILT : color) + (site.hq ? '66' : '3a'));
  }
  terrace(c, site, color);
  switch (site.kind) {
    case 'camp': temple(c, site, tile, edge); break;
    case 'tower': pagoda(c, site, tile, edge); break;
    case 'pass': bastion(c, site, tile, edge); break;
    case 'forge': brazier(c, true, !!site.holy); break;
    case 'shrine': brazier(c, false, false); break;
    case 'portal': gate(c); break;
  }
}

export const siteKey = (site: Site) => [site.owner, site.kind, site.level, site.hq ? 1 : 0, site.holy ?? '-'].join(':');
const tiles = new Map<string, HTMLCanvasElement>();
const tileCap = 48; // 48 × (84 × 3)² × 4 ≈ 11.6 MiB maximum, independent of viewport and battle count.

function drawTile(c: Brush, site: Site) {
  const key = siteKey(site);
  let tile = tiles.get(key);
  if (!tile) {
    const sheet = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    const layer = sheet?.getContext('2d');
    if (!sheet || !layer) { paintTile(c, site); return; }
    sheet.width = sheet.height = 84 * 3;
    layer.setTransform(3, 0, 0, 3, 42 * 3, 56 * 3);
    paintTile(layer, site);
    if (tiles.size >= tileCap) tiles.delete(tiles.keys().next().value!);
    tiles.set(key, tile = sheet);
  }
  c.drawImage(tile, -42, -56, 84, 84);
}

function pennant(c: Brush, site: Site, t: number, tier: number, capture: number) {
  const color = RTS_COLORS[site.owner];
  const high = site.hq || site.holy;
  const x = site.kind === 'tower' ? -15 : -20;
  const height = high ? 38 : site.level > 1 ? 29 : 26;
  const gust = Math.sin(t * 3 + height) * 2;
  c.save();
  c.translate(x, 1);
  const lift = 1 - (1 - Math.min(1, capture)) ** 3;
  if (high && tier > 0) {
    const heat = tier / 5;
    c.save();
    c.globalAlpha = .29 + heat * .6;
    const gold = tier >= 4;
    for (let i = 0; i <= tier; i++) {
      const y = (t * 1.37 + i * .39) % 1;
      c.fillStyle = gold && i % 2 ? '#ffe090' : color;
      c.beginPath();
      const px = 3 + Math.sin(5 * y + i) * (3 + heat * 6);
      const py = -height + 15 - y * (15 + heat * 13);
      c.ellipse(px, py, .8 + heat, 2.7 * (1 - y) + .5, (y - .5) * .7, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = '#261d17'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(0, -height - 2); c.lineTo(0, 0); c.stroke();
  c.strokeStyle = high ? IVORY : GILT; c.lineWidth = 1; c.stroke();
  c.translate(0, -height * lift);
  c.scale(high ? 1.18 : 1, lift * (high ? 1.16 : 1));
  if (high && tier >= 2) {
    // The windward thread grows into a long, hooked flame as morale rises.
    // Preserve the clan colour below the gold even when both sides are at five.
    const run = 10 + tier * 3.2;
    const tip = -1.6 * tier + .85 * gust;
    const lit = tier >= 4;
    c.beginPath();
    c.moveTo(0, -.4);
    c.bezierCurveTo(10, -5, run - 6, 3 + gust, run, tip);
    c.quadraticCurveTo(run - .5, tip + 8, run - 8, 4);
    c.lineTo(run - 3, 5 + gust); c.quadraticCurveTo(11, 9, 0, 4);
    c.fillStyle = lit ? GILT : color; c.fill();
    c.beginPath(); c.moveTo(5, 2);
    c.quadraticCurveTo(run - 3, 4 + gust, run - 2, tip + 3);
    c.strokeStyle = lit ? IVORY : INK; c.lineWidth = 1.3; c.stroke();
    c.beginPath(); c.moveTo(3, 4);
    c.quadraticCurveTo(9, 9, run - 4, 4 + gust);
    c.quadraticCurveTo(run - 7, 12, 3, 8);
    c.fillStyle = color; c.fill();
  }
  c.fillStyle = GLAZE[site.owner][2];
  c.strokeStyle = high || tier >= 4 ? GILT : color;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(4, gust, 8, 2 + gust, 13, -1 + gust);
  c.lineTo(10, 4 + gust); c.lineTo(13, 8 + gust);
  c.quadraticCurveTo(9, 11 + gust, 0, 9);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = GLAZE[site.owner][1];
  c.translate(5, 4.5 + gust * .5);
  c.rotate(Math.PI / 4);
  c.fillRect(-1.9, -1.9, 3.8, 3.8);
  c.restore();
}

export function towerTip(site: Site) {
  return -(site.holy ? 51 : 33 + 9 * (site.level - 1));
}

/** Only pennants, furnace tongues, sword and incense move. No simulation writes. */
export function drawBuilding(c: Brush, node: RtsNode, air: Air, tier: number, capture: number, canFire: boolean) {
  drawTile(c, node);
  const t = air.reduced ? 0 : air.now / 1000 + (node.x + node.y) * .13;
  const color = RTS_COLORS[node.owner];
  if (node.kind === 'tower') {
    c.save();
    c.translate(0, towerTip(node) + Math.sin(t * 2.3) * 1.2);
    c.rotate(Math.sin(t * 1.5) * .22);
    c.strokeStyle = canFire ? IVORY : '#e7dfc8';
    c.lineWidth = 1;
    c.fillStyle = canFire ? color : '#948c79';
    c.beginPath();
    c.moveTo(0, -10); c.lineTo(2.6, -3); c.lineTo(0, 4); c.lineTo(-2.6, -3); c.closePath();
    c.fill(); c.stroke();
    c.beginPath();
    c.moveTo(-4, 1); c.lineTo(4, 1); c.moveTo(0, -5); c.lineTo(0, 6); c.stroke();
    c.restore();
  } else if (node.kind === 'portal') {
    c.save();
    c.translate(0, -10);
    c.rotate(t * .48);
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      c.strokeStyle = i % 2 ? '#bc8cf1' : '#ffeaff';
      c.lineWidth = i % 2 ? 1.2 : 1.8;
      c.beginPath(); c.arc(0, 0, 10, 0, .76); c.stroke();
      c.fillStyle = '#ffd89b';
      c.fillRect(6, 2, 1.6, 1.6);
    }
    c.restore();
  } else if (node.kind === 'forge' || node.kind === 'shrine') {
    const forge = node.kind === 'forge';
    if (forge) {
      const tip = -21 + Math.sin(t * 6) * 2;
      c.beginPath();
      c.moveTo(-6, -6);
      c.quadraticCurveTo(-9, -11, -3, -16);
      c.quadraticCurveTo(-4, -11, 0, -14);
      c.quadraticCurveTo(2, -17, 0, tip);
      c.quadraticCurveTo(11, -11, 5, -6);
      c.closePath(); c.fillStyle = node.holy ? '#c291fd' : '#ff982f'; c.fill();
      c.fillStyle = IVORY;
      c.beginPath(); c.ellipse(1, -8, 3, 3, .5, 0, TAU); c.fill();
    }
    const swirls = Math.sin(t * 2.3) * 4;
    c.strokeStyle = forge ? '#f6ba8766' : '#bcf4df91';
    c.lineWidth = 1.3;
    c.beginPath();
    if (forge) c.moveTo(-17, -25); else c.moveTo(0, -34);
    c.bezierCurveTo(swirlX(forge, swirls), -34, forge ? -9 : 9, -38, forge ? -12 + swirls : swirls, -45);
    c.stroke();
  }
  if (node.owner !== 'neutral') pennant(c, node, t, tier, air.reduced ? 1 : capture);
}

const swirlX = (forge: boolean, swirls: number) => forge ? -18 + swirls : -6 + swirls;

interface Relief {
  shape: string; rise: number;
  count: number; change: number; direction: number;
}
const reliefs = new WeakMap<RtsNode, Relief>();

/** A refit is not complete until the engine actually changes the silhouette.
 *  Count text always uses the current garrison, even mid-bounce or at pause. */
export function reliefAt(node: RtsNode, count: number, air: Air) {
  const shape = siteKey(node);
  const at = air.now;
  let cache = reliefs.get(node);
  if (!cache) {
    cache = { shape, count, rise: -Infinity, change: -Infinity, direction: 0 };
    reliefs.set(node, cache);
  }
  if (shape !== cache.shape) { cache.shape = shape; cache.rise = at; }
  if (count !== cache.count) {
    cache.direction = Math.sign(count - cache.count);
    cache.change = at;
    cache.count = count;
  }
  const age = air.reduced ? 1 : Math.max(0, Math.min(1, (at - cache.rise) / 410));
  const hop = air.reduced ? 1 : Math.max(0, Math.min(1, (at - cache.change) / 240));
  return { age, hop: Math.sin(hop * Math.PI) * (1 - hop) * cache.direction };
}

const LACQUER = { player: '#05483ff2', enemy: '#792019f2', rival: '#482466f2', neutral: '#363a35ed' };

export function drawPlaque(c: Brush, site: Site, scale: number, count: number, bounce: number,
  front: number, trail: number, full: boolean, pulse: number) {
  c.save();
  c.translate(0, 12);
  const w = Math.max(count > 99 ? 19 : count > 9 ? 15 : 12.5, (count > 99 ? 16 : count > 9 ? 12 : 9) / scale);
  const h = Math.max(9.4, 8 / scale);
  const color = site.holy ? GILT : RTS_COLORS[site.owner];
  const trim = full ? GILT : color;
  c.beginPath();
  // Short lacquer seal with two bevels that sit flush against the front step.
  c.moveTo(-w + 4, -h); c.lineTo(w - 4, -h);
  c.quadraticCurveTo(w, -h + 1, w, -h + 5);
  c.lineTo(w, h - 4); c.lineTo(w - 4, h); c.lineTo(-w + 4, h);
  c.lineTo(-w, h - 4); c.lineTo(-w, -h + 5);
  c.quadraticCurveTo(-w, -h + 1, -w + 4, -h); c.closePath();
  c.fillStyle = LACQUER[site.owner]; c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  c.strokeStyle = trim; c.lineWidth = full ? 1.9 + pulse : 1; c.stroke();
  // A curved mercury scale beneath the seal retains the prior owner's echo.
  const arc = (amount: number, pigment: string, thickness: number) => {
    if (!amount) return;
    c.strokeStyle = pigment; c.lineWidth = thickness;
    c.beginPath(); c.ellipse(0, h - 5, w + 2, 8, 0, 2.65 - 2.16 * amount, 2.65); c.stroke();
  };
  arc(1, '#10191e', 3.5);
  arc(trail, '#ecce8d', 2.3);
  arc(front, trim, 1.8);
  if (site.level > 1 || site.holy) {
    const pips = site.holy ? 4 : site.level;
    c.fillStyle = GILT;
    for (let i = 0; i < pips; i++) {
      c.beginPath(); c.arc((i - (pips - 1) / 2) * 5, -h - .6, 1.65, 0, TAU); c.fill();
    }
  }
  c.translate(0, -bounce * 2.2);
  c.scale(1, 1 + Math.abs(bounce) * .13);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 ' + Math.max(15, 12.5 / scale) + 'px system-ui, sans-serif';
  c.fillStyle = full ? '#fff2bf' : '#fff8e8';
  c.fillText(String(count), 0, 0);
  c.restore();
}

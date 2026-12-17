import type { Piece, Foe } from '../../../engine/caveDao/types';
import { COLORS, GILT, INK, JADE, gradient, line, oval, shape, trigrams, wash, type Brush } from './formationInk';

const ivory = '#fff2c0';
const brass = (c: Brush) => gradient(c, -25, 12, '#fff4b4', '#9a6938', '#393834', '#b3793a');

// The origin is the centre of the plinth. Buildings grow up, never into the
// touch surface of a neighbouring row. All ornaments are authored at this scale.
function plinth(c: Brush, color: string) {
  wash(c, 0, 8, 48, 21, '#010a10f8');
  shape(c, 'M-33 0L-21 -11H20L33 0V8L17 17H-17L-33 8Z',
    gradient(c, -4, 17, '#697265', '#2d3a32', '#0c1e22'), '#051619', 2.8);
  shape(c, 'M-33 1L-21 -11H20L33 1L17 11H-17Z',
    gradient(c, -9, 12, '#18343a', '#587165', '#13262c'), '#acb199', 1.4);
  shape(c, 'M-28 1L-17 -7H18L28 1L15 8H-15Z', INK, color, 1.15);
  shape(c, 'M-27 5L-17 12M17 12L27 5M-12 6H12L17 17H-17Z', '#243e3d', '#9ca587');
  shape(c, 'M-12 9H12M-14 12H14M-16 15H16', undefined, '#c3ba90', 1.2);
  for (const x of [-24, 24]) {
    oval(c, x, 0, 3.4, 1.9, '#0d2523', GILT);
    oval(c, x, -2.6, 1.65, 3.1, color);
  }
}

function eaves(c: Brush, y: number, width: number, tint: string, roof: string) {
  c.save();
  c.translate(0, y);
  c.scale(width / 32, width / 32);
  shape(c, 'M-32 -6Q-28 8 0 8Q28 8 32 -6Z', '#041114', '#112723', 2);
  shape(c, 'M-32 -6Q-16 -3 -8 -15H8Q16 -3 32 -6Q22 6 0 5Q-22 6 -32 -6Z',
    gradient(c, -15, 5, tint, roof, '#061c20'), '#031013', 2.2);
  shape(c, 'M-8 -15Q-16 -3 -32 -6Q-28 -1 -17 3Z', '#e9edb72c');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      line(c, { x: sign * (1 + i * 2), y: -13 }, { x: sign * (1 + i * 4.2), y: 3 - i * .4 }, '#ffefc346', 1);
    }
  }
  shape(c, 'M-32 -6Q-20 5 0 5Q20 5 32 -6M-12 -18Q-10 -14 0 -15Q10 -14 12 -18',
    undefined, tint, 1.95);
  shape(c, 'M-28 -3V4M28 -3V4M-6 -15L0 -21L6 -15', undefined, GILT, 1.35);
  c.restore();
}

function hall(c: Brush, star: number, color: string, body: string) {
  const levels = Math.min(3, star);
  for (let i = 0; i < levels; i++) {
    const w = 19 - 3 * i;
    const h = i ? 10 : 16;
    c.save();
    c.translate(0, i ? -10 - i * 11 : 2);
    c.fillStyle = '#102120';
    c.fillRect(-w, -h, 2 * w, h + 2);
    for (const column of [-.9, -.32, .32, .9]) {
      const x = column * w;
      c.fillStyle = '#8a5036';
      c.fillRect(x - 1.7, -h, 3.5, h + 1);
      c.fillStyle = '#f3ce92';
      c.fillRect(x - 1, -h, 1.3, h + 1);
    }
    for (const column of [-.72, -.5, -.13, .13, .5, .72]) {
      c.fillStyle = Math.abs(column) > .4 ? '#db9c55' : ivory;
      c.fillRect(column * w - 1.25, -h + 3, 2.5, Math.max(4, h - 4));
    }
    eaves(c, -h, w + 9, color, body);
    c.restore();
  }
}

function water(c: Brush, p: Piece) {
  const blue = COLORS.water;
  if (p.key === 'mist') hall(c, 1, blue, '#246082');
  else {
    shape(c, 'M-26 -1L-17 -12L-7 -15L2 -30L12 -21L19 -22L26 1Z',
      gradient(c, -30, 2, '#cde9e7', '#4a7581', '#13323e'), '#accfce');
    shape(c, 'M-17 -12L-11 -7L2 -30L-1 -8L12 -21L10 -5L19 -22L22 1H-24Z', '#092c46a4');
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      shape(c, 'M1 -28Q2 -35 8 -38Q5 -32 6 -28Q-2 -19 9 -4H4Q-3 -17 1 -28Z', '#a0eafa', '#f6ffff', 1.2);
      if (p.star > 1 || p.key === 'pond') shape(c, 'M8 -13L17 -37L19 -16L14 -6Z', '#5eb4db', '#e1fcff', 1.4);
      if (p.star > 2) shape(c, 'M16 -18L29 -30L24 -9Z', '#7cc7d9', '#f4fbff', 1.2);
      c.restore();
    }
  }
  oval(c, 0, 0, 24, 9, '#1c75a4', '#98e2ff', 1.7);
  oval(c, 0, -2, 17, 5, '#49bdbf', '#cff4ff', 1.25);
  oval(c, 0, -3, 9, 2.5, '#dafaf1');
  if (p.key === 'surge' || p.key === 'brook') {
    shape(c, 'M-25 -5Q-22 -19 -14 -17Q-6 -18 -8 -11Q-11 -14 -13 -12Q-14 -6 5 -3Q-15 2 -25 -5Z',
      '#489dc0', '#d7fbff', 1.7);
  }
  wash(c, 0, -13, 24, 26, '#6befff65');
}

function wood(c: Brush, p: Piece) {
  hall(c, p.key === 'pine' ? Math.max(2, p.star) : p.star, '#a6efad', '#248057');
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    shape(c, 'M21 5C36 -14 10 -8 23 -27Q28 -33 21 -36', undefined, '#284425', 4.2);
    shape(c, 'M21 5C36 -14 10 -8 23 -27Q28 -33 21 -36', undefined, '#adf884', 1.65);
    for (let i = 0; i < 4; i++) {
      const y = -6 - i * 7;
      oval(c, 27 - i % 2 * 4, y, 6, 2.5, '#65bf75', '#c3ee8d', .84, i % 2 ? .42 : -.49);
    }
    if (p.key === 'thorns' || p.key === 'ivy') {
      shape(c, 'M20 -5C-2 6 -25 -16 6 -23Q22 -24 14 -33', undefined, '#74d488', 2.4);
      oval(c, 7, -20, 4.2, 2.3, '#d3ffc5', undefined, 1, -.7);
    }
    c.restore();
  }
  if (p.key === 'vine') shape(c, 'M-13 -21L0 -34L13 -21M0 -20V-39', undefined, '#e7ffbc', 2);
}

function furnace(c: Brush, p: Piece, bronze = false) {
  const metal = bronze ? gradient(c, -23, 6, '#faf19d', '#357675', '#0a3e3b', '#cc9a58') : brass(c);
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    shape(c, 'M8 -4L15 5H9L4 -4Z', metal, GILT, 1.4);
    shape(c, 'M18 -12C34 -15 32 -31 17 -23Q14 -18 21 -17', undefined, GILT, 2.4);
    c.restore();
  }
  shape(c, 'M-21 -20Q-23 -5 -12 -2L0 0L12 -2Q23 -5 21 -20Z', metal, '#e7b870', 1.6);
  oval(c, 0, -19, 23, 6, '#201b20', GILT, 2.1);
  shape(c, 'M-19 -13Q-9 -9 0 -11Q9 -9 19 -13M-6 -9L0 -14L6 -9L0 -4Z', undefined, GILT, 1.3);
  if (bronze) {
    shape(c, 'M-16 -20V-32H-11V-20M11 -20V-32H16V-20', undefined, GILT, 2.6);
    wash(c, 0, -22, 24, 27, '#69f2c0aa');
    trigrams(c, 0, -22, 20, 6.7, '#f9e0a4');
  } else {
    wash(c, 0, -24, 33 + p.star * 2, 33 + p.star * 2, '#ff6722e1');
    const h = p.star * 4;
    c.save();
    c.scale(1, (44 + h) / 45);
    shape(c, 'M-12 -18C-22 -25 -9 -32 -15 -39Q-7 -37 -7 -31C-3 -36 6 -42 2 -48Q15 -42 12 -29L17 -36Q23 -20 9 -17Z',
      gradient(c, -45, -17, '#ff7142', '#ff311c', '#ffb941'), '#ffce67', 1.35);
    shape(c, 'M-7 -17Q-11 -24 -6 -31Q0 -24 5 -38Q15 -25 6 -17Z', '#ffdb55', '#fff5ab', .8);
    shape(c, 'M-3 -17L3 -28Q7 -20 1 -17Z', '#fff7cb');
    c.restore();
    if (p.key === 'flag' || p.star > 1) {
      shape(c, 'M-19 -17V-49M-19 -46Q-8 -48 -3 -43L-6 -35Q-13 -41 -19 -37Z', '#c44130', GILT, 1.7);
    }
  }
}

function earth(c: Brush, p: Piece) {
  const stone = gradient(c, -33, 2, '#e3ca96', '#635645', '#2e3030');
  if (p.key === 'bell') {
    shape(c, 'M-19 -4Q-13 -12 -13 -28Q0 -38 13 -28Q13 -12 19 -4Z', brass(c), '#f1c781', 1.9);
    oval(c, 0, -4, 19, 4, INK, GILT, 1.7);
    oval(c, 0, -2, 3.6, 4.5, '#ffe296');
    shape(c, 'M-6 -29C-8 -46 8 -46 6 -29M-12 -22H12M-14 -10H14', undefined, GILT, 2);
  } else {
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      shape(c, 'M7 2L13 -17L19 -25L24 -19L28 2Z', stone, '#d5b984', 1.5);
      if (p.star > 1 || p.key === 'fort') eaves(c, -19, 14, GILT, '#704434');
      c.restore();
    }
    shape(c, 'M-14 3L-11 -33L0 -41L11 -33L14 3Z', stone, '#e3c387', 1.5);
    shape(c, 'M-8 -3L-7 -31L0 -35L7 -31L8 -3Z', '#352f25', '#c99d63', 1.25);
    shape(c, 'M-4 -27H4L-2 -22L4 -17L-4 -13L2 -8M0 -32V-6', undefined, '#ffcb69', 1.84);
    if (p.key === 'fault') shape(c, 'M-18 -4L-12 -15L-1 -12L3 -25L14 -29', undefined, '#ff8e36', 2.3);
  }
  wash(c, 0, -10, 20, 22, '#ffbb4344');
}

function metal(c: Brush, p: Piece) {
  if (p.key !== 'edge') hall(c, p.key === 'spire' ? 2 : 1, GILT, '#73613b');
  const count = p.key === 'edge' || p.key === 'gallery' ? 5 : p.star * 2 - 1;
  wash(c, 0, -21, 28, 32, '#ffdd697d');
  for (let i = 0; i < count; i++) {
    const k = i - (count - 1) / 2;
    c.save();
    c.translate(k * 9, -Math.abs(k));
    c.rotate(k * .235);
    c.scale(1, 1 - Math.abs(k) * .07);
    shape(c, 'M-3 -10L-3 -40L0 -51L3 -40L3 -10Z', '#ffe7ae', '#a2722f', 1.35);
    shape(c, 'M0 -51L3 -40V-12H0Z', '#fffefa');
    shape(c, 'M-10 -14Q0 -10 10 -14L6 -8L1 -9V-2H-1V-9H-6Z', '#784524', GILT, 1.65);
    c.restore();
  }
}

function lens(c: Brush, p: Piece) {
  const core = p.role === 'core';
  if (p.key === 'cauldron') { furnace(c, p, true); return; }
  if (p.key === 'hall') { hall(c, 3, GILT, '#66573a'); return; }
  if (p.key === 'gallery') { metal(c, p); return; }
  wash(c, 0, -15, 44, 44, core ? '#aa92fdc0' : '#eed47ba3');
  const color = core ? '#dfc3ff' : GILT;
  oval(c, 0, -18, 26, 26, gradient(c, -43, 7, '#675359', '#12212e', '#26685d'), color, 1.8);
  oval(c, 0, -18, 19, 19, undefined, color, 1.1);
  trigrams(c, 0, -18, 25, 25, GILT);
  if (core) {
    oval(c, 0, -18, 12, 12, '#51969f', '#dafff0', 1.2);
    shape(c, 'M-12 -14L-6 -22L-3 -18L2 -27L12 -13Q0 -8 -12 -14Z', '#0a484c', JADE, 1.3);
    shape(c, 'M-8 -12Q-2 -13 0 -9L6 -11', undefined, ivory, 1.3);
    oval(c, 0, -18, 32, 8, undefined, '#eadbff', 1.65, -.39);
    oval(c, -19, -4, 2.7, 2.7, ivory);
  } else {
    oval(c, 0, -18, 14, 14, '#0b272a', '#f6dea6', 1.08);
    shape(c, 'M0 -32A14 14 0 0 0 0 -4A7 7 0 0 0 0 -18A7 7 0 0 1 0 -32Z', '#f4e7b8');
    oval(c, 0, -25, 2.4, 2.4, ivory);
    oval(c, 0, -11, 2.4, 2.4, INK);
  }
}

function relic(c: Brush, p: Piece) {
  const color = p.role === 'wonder' ? GILT : COLORS[p.element];
  wash(c, 0, -11, 42, 44, color + '45');
  plinth(c, color);
  if (p.role === 'boost' || p.star > 1) {
    const outer = 30 + p.star * 2;
    oval(c, 0, -16, outer, outer, undefined, color + 'b7', 1.9);
    trigrams(c, 0, -16, outer - 1, outer - 1, GILT);
  }
  switch (p.element) {
    case 'water': water(c, p); break;
    case 'wood': wood(c, p); break;
    case 'fire': furnace(c, p); break;
    case 'earth': earth(c, p); break;
    case 'metal': metal(c, p); break;
    case 'none': lens(c, p); break;
  }
  for (let i = 0; i < p.star; i++) {
    const x = (i - (p.star - 1) / 2) * 8;
    c.save();
    c.translate(x, 14);
    shape(c, 'M0 -4L3 0L0 4L-3 0Z', ivory, '#825a26', 1.2);
    c.restore();
  }
}


// Small asymmetric silhouettes are legible at the narrowest section of road.
// The common lower baseline lets hooves, armour and trailing robes share a path.
function creature(c: Brush, kind: Foe) {
  oval(c, 0, 14, 23, 6, '#02090dc9');
  if (kind === 'wolf') {
    shape(c, 'M-23 5Q-29 -9 -26 -14L-14 -4L-7 -8L4 -4L10 -17L15 -11L22 -17L21 -3L29 1L24 7L16 6L10 14H5L6 4L-8 6L-14 15H-20L-15 1Z',
      gradient(c, -11, 13, '#8d5142', '#391e28', '#201326'), '#ffc494', 2.24);
    shape(c, 'M-18 -4L-5 2L4 -2M8 -6L14 -1L11 5', undefined, '#db715b', 2.3);
    oval(c, 18, -2, 2.7, 1.6, '#ffed94', undefined, 1, -.24);
    return;
  }
  if (kind === 'stone') {
    shape(c, 'M-24 -11L-13 -13L-10 -20H9L15 -13L24 -10L28 7L19 11L13 7L15 17H3L0 8L-5 17H-16L-13 7L-21 10L-28 5Z',
      gradient(c, -18, 17, '#af8a7a', '#493f43', '#271e26'), '#f0bb99', 2.1);
    shape(c, 'M-25 -8L-12 -5L-9 5M-10 -12L0 -4L10 -12M13 6L14 -6L23 -9M-5 -16L3 -17L8 -9', undefined, '#1d2529', 2.4);
    shape(c, 'M0 0L4 5L0 9L-4 5Z', '#ff7655', '#ffd69a', 1.1);
  } else if (kind === 'shade') {
    shape(c, 'M-29 14Q-8 6 -15 -7Q-12 -24 0 -25Q12 -21 13 -7Q8 1 24 8Q18 11 12 9Q10 16 22 20Q0 20 -8 14Z',
      gradient(c, -23, 20, '#bb9ac3', '#422453', '#151738'), '#debbfd', 1.9);
    shape(c, 'M-8 -5L0 -16L8 -5L2 0H-6Z', '#0b1723');
    shape(c, 'M-17 1L-23 -7M-22 10Q1 -3 6 13', undefined, '#d590f2', 2.2);
  } else {
    const demon = kind === 'demon';
    const color = demon ? '#cb8afd' : '#ff9b59';
    wash(c, 0, 1, 31, 31, color + 'aa');
    oval(c, 0, 0, 23, 23, '#201623', color, 1.2);
    trigrams(c, 0, 0, 28, 28, color);
    shape(c, 'M-22 21Q-7 -2 -19 -8L-22 -24L-9 -15L0 -21L9 -15L22 -24L19 -8Q9 3 23 20L11 14L0 22L-11 14Z',
      gradient(c, -20, 22, color, '#681738', '#180e20'), '#ffdc96', 1.5);
    shape(c, 'M-13 -10L0 -5L13 -10L8 3L0 9L-8 3Z', '#221423', '#b97551', 1.1);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      shape(c, 'M4 11L15 3L25 8L22 -2L28 -17L29 5L19 15Z', color, ivory, .96);
      if (demon) shape(c, 'M9 -10L8 -17L17 -28L15 -18L20 -19Z', '#d1adff', '#fcdaff', 1.1);
      c.restore();
    }
  }
  shape(c, 'M-7 -5L-2 -3M7 -5L2 -3', undefined, '#fff6ad', 2.6);
}

// Bound both atlas memory and cache growth across repeated games. The raster
// resolution is independent of where a piece is dropped or whether it is lit.
export class FormationAtlas {
  private readonly tiles = new Map<string, HTMLCanvasElement>();

  private tile(key: string, side: number, baseline: number, paint: (c: Brush) => void) {
    const hit = this.tiles.get(key);
    if (hit) return hit;
    const tile = document.createElement('canvas');
    tile.width = tile.height = side * 2;
    const c = tile.getContext('2d');
    if (c) {
      c.scale(2, 2);
      c.translate(side / 2, baseline);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      paint(c);
    }
    if (this.tiles.size >= 64) {
      const oldest = this.tiles.keys().next().value;
      if (oldest) this.tiles.delete(oldest);
    }
    this.tiles.set(key, tile);
    return tile;
  }

  building(piece: Piece) {
    return this.tile(piece.key + ':' + piece.star, 96, 64, c => relic(c, piece));
  }

  enemy(kind: Foe) {
    return this.tile('foe:' + kind, 64, 32, c => creature(c, kind));
  }
}

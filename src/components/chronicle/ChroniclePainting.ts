import { sealLines } from '../../engine/chronicle/seal';
import type { Biography } from '../../engine/chronicle/biography';

// 同一渡口入画两次。书里只露半幅；钤印时才展开整张纸。
// No external image, canvas capture, downloaded typeface or saved bitmap.
type Ink = CanvasRenderingContext2D;
const face = '"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",serif';
const brush = '"STKaiti","Kaiti SC","KaiTi",' + face;

function pigments(seed: number) {
  let n = seed | 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function glow(c: Ink, x: number, y: number, r: number, tone: string) {
  const light = c.createRadialGradient(x, y, 1, x, y, r);
  light.addColorStop(0, tone);
  light.addColorStop(1, tone.slice(0, 7) + '00');
  c.fillStyle = light;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function line(c: Ink, x: number, y: number, dx: number, dy: number, color: string, width: number) {
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}

// Pine boughs are scattered along one shoulder of the cliff; the distant
// reflection repeats the cliff colour, not the row of trees.
function pine(c: Ink, x: number, y: number, h: number, random: () => number) {
  c.save(); c.translate(x, y); c.scale(h / 100, h / 100);
  c.fillStyle = '#0b191c';
  c.beginPath();
  c.moveTo(-4, 2); c.quadraticCurveTo(-9, -50, 16, -91);
  c.quadraticCurveTo(-2, -35, 4, 2); c.fill();
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (8 - j) * 4.5;
    const px = 2 * j + side * r * (.65 + random());
    const py = -53 - j * 6 + random() * 5;
    line(c, 2 * j, py + 14, px - 2 * j, -14, '#0b191c', 2.5);
    for (let i = 0; i < 12; i++) {
      const needle = px + (random() - .5) * (r + 22);
      const level = py + random() * 9;
      c.beginPath();
      c.ellipse(needle, level, 6 + random() * 6, 2 + random() * 3.8, -.2 * side, 0, 2 * Math.PI);
      c.fill();
    }
  }
  c.restore();
}

function pavilion(c: Ink, x: number, y: number, scale: number) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.fillStyle = '#101e20';
  c.fillRect(-49, -47, 98, 49);
  c.fillRect(-60, -7, 120, 8);
  c.fillRect(-37, -86, 74, 42);
  for (let i = 0; i < 2; i++) {
    c.save(); c.translate(0, -i * 42); c.scale(1 - i * .24, 1 - i * .16);
    c.beginPath(); c.moveTo(0, -91);
    c.quadraticCurveTo(51, -45, 87, -61);
    c.quadraticCurveTo(70, -34, 0, -39);
    c.quadraticCurveTo(-70, -34, -87, -61);
    c.quadraticCurveTo(-51, -45, 0, -91);
    c.fill(); c.strokeStyle = '#c89e596e'; c.lineWidth = 1.9; c.stroke();
    c.restore();
  }
  line(c, 0, -113, 0, -24, '#0b1518', 3);
  c.fillStyle = '#e8be76';
  for (const dx of [-36, -23, 21, 34]) c.fillRect(dx, -29, 7, 18);
  glow(c, 0, -24, 64, '#f8b84970');
  c.restore();
}

/** Keep the moon circular and the ferry on the water in both the tall
 * desktop cover and the narrow painted mobile frieze. */
export function paintFerry(c: Ink, w: number, h: number, life: number) {
  const random = pigments(3701 + life);
  const k = Math.min(1.4, h / 670);
  // Same bend in the river. On the next crossing the reverse bank holds
  // another light. This is chapter ornament, never a claim of a reunion.
  const later = life > 1;
  const phase = (life - 1) % 3;
  const moonX = w * [.69, .78, .614][phase], moonY = h * (later ? .222 : .264);
  const radius = Math.min(w * .129, h * .159) * (later ? .84 : 1);
  const water = h * .766;
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  const sky = c.createLinearGradient(0, 0, 0, h);
  const palette = later ? ['#0e2033', '#293e59', '#989596', '#405a6b', '#0c222d'] :
    ['#102127', '#284b50', '#8d9b89', '#3c5e60', '#11252a'];
  [0, .39, .73, .8, 1].forEach((t,i) => sky.addColorStop(t,palette[i]));
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  glow(c, moonX, moonY, radius * 3.6, later ? '#cde1ef57' : '#f6cb845b');
  const moon = c.createLinearGradient(0, moonY - radius, 0, moonY + radius);
  moon.addColorStop(0, later ? '#e0edf2' : '#f6da9e'); moon.addColorStop(1, later ? '#9eb8c9' : '#d3ad6d');
  c.fillStyle = moon;
  c.beginPath(); c.arc(moonX, moonY, radius, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 145; i++) {
    const x = w * random(), y = h * (.11 + random() * .46);
    c.fillStyle = i % 3 === 0 ? '#e7d9b90e' : '#152d320f';
    c.beginPath(); c.ellipse(x, y, w * (.025 + random() * .12), k * (1 + random() * 5), -.045, 0, 2 * Math.PI); c.fill();
  }
  for (let i = 0; i < 3; i++) {
    const x = w * [.53, .484, .438][i], y = h * [.25, .216, .26][i];
    const a = (15 - 3 * i) * Math.min(k, 1.08);
    c.beginPath(); c.moveTo(x-a, y-a*.6); c.quadraticCurveTo(x-a*.5, y-a*.8, x, y);
    c.quadraticCurveTo(x+a*.45, y-a*.95, x+a, y-a*.92);
    c.strokeStyle = '#d9c292'; c.lineWidth = a * .15; c.stroke();
  }

  // Interpolate an irregular ridge through hand-placed peaks. Down-strokes
  // inside the mask are broken on purpose (皴笔), never a tiled pattern.
  function ridge(points: number[], upper: string, base: string, floor: number, depth: number) {
    const ys: number[] = [];
    let grain = 0;
    for (let x = 0; x <= w; x += 2) {
      const u = x / w * (points.length - 1);
      const i = Math.floor(u), t = u - i;
      const bent = (1 - Math.cos(t * Math.PI)) * .28 + t * .44;
      grain = grain * .865 + (random() - .5) * 6.4 * k;
      ys.push(h * (points[i] * (1 - bent) + (points[i + 1] ?? points[i]) * bent) +
        (Math.sin(x / 10 + depth) * 4 + Math.sin(x / 23) * 9) * k + grain);
    }
    c.save(); c.beginPath(); c.moveTo(0, floor);
    ys.forEach((a, i) => c.lineTo(i * 2, Math.min(a, floor))); c.lineTo(w, floor); c.closePath();
    const wash = c.createLinearGradient(0, Math.min(...ys), 0, floor);
    wash.addColorStop(0, upper); wash.addColorStop(1, base);
    c.fillStyle = wash; c.fill(); c.clip();
    for (let n = 0; n < w; n++) {
      const x = Math.floor(random() * ys.length);
      const reach = (4 + random() * 76) * k;
      const angle = -.36 + .19 * Math.sin(x / 22 + depth);
      const ink = n % 3 ? '#07151c14' : '#edd3aa19';
      line(c, x * 2, ys[x], reach * angle, reach, ink, random() * 4 + 1);
    }
    if (depth < 4) {
      const fog = c.createLinearGradient(0, h * .41, 0, h * .78);
      fog.addColorStop(0, '#d2dbca00'); fog.addColorStop(.6, '#e5dbbc35'); fog.addColorStop(1, '#c3dbce09');
      c.fillStyle = fog; c.fillRect(0, h * .41, w, h * .38);
    }
    c.restore();
  }
  ridge(later ? [.24,.4,.37,.51,.44,.49,.39,.25,.38,.33,.43,.46,.39,.27,.21] :
    [.29,.43,.35,.47,.43,.51,.34,.47,.39,.45,.42,.28,.4,.22,.32], later ? '#475c75' : '#456063', '#90a19a', water, 1);
  ridge(later ? [.24,.32,.53,.44,.42,.57,.46,.33,.55,.52,.61,.56,.45,.59,.41] :
    [.24,.32,.53,.44,.35,.57,.51,.64,.56,.52,.59,.49,.31,.49,.29], later ? '#213c54' : '#1f4249', '#819388', water, 2);
  ridge([.58,.48,.55,.48,.64,.61,.7,.78,.74,.65,.68,.53,.39,.53,.44], later ? '#1e3446' : '#16333a', '#506f6b', water, 3);
  ridge([1,1,.89,.87,.78,.81,.77,.72,.52,.58,.42], '#132d31', '#173136', h * .791, 4);
  for (let i = 0; i < 190; i++) {
    const x = random() * w, y = water + random() * h * .22;
    line(c, x, y, random() * w * .14, -.5, i % 2 ? '#dde0ca22' : '#09182029', random() * 2.3);
  }
  for (let i = 0; i < 110; i++) {
    const t = random();
    line(c, moonX + (random() - .5) * (.06 + t * .21) * w, water + h * (.03 + t * .22),
      random() * 31 + 2, -.2, i % 4 ? '#e9c37b58' : '#f6cf7dc4', 1 + random() * 1.5);
  }
  ridge([.58,.54,.62,.61,.65,.765,.79,.91,.99,1,1,1,1,1,1], '#13282b', '#071921', h, 5);
  const p = Math.min(.86, k * .73);
  pavilion(c, w * .258, h * .637, p);
  for (const [x, y, size] of [[.048,.56,172],[.124,.607,123],[.19,.625,94],[.32,.673,72],[.348,.735,82],[.44,.81,78],[.88,.574,82],[.948,.544,120]]) {
    pine(c, w * x, h * y, size * p, random);
  }
  if (later) {
    pavilion(c, w * .788, h * .594, p * .66);
    glow(c, w * .788, h * .594 - p * 18, 54 * p, '#f6b9537d');
  }
  // One ferryman, one light. No text, lore or save data in the artwork.
  c.save(); c.translate(w * (later ? .655 : .58), h * .843); c.scale(later ? -p : p, p);
  c.fillStyle = '#081b20';
  c.beginPath(); c.moveTo(-82,-16); c.quadraticCurveTo(0,-4,74,-19); c.lineTo(48,0); c.lineTo(-57,0); c.fill();
  c.fillRect(-33,-41,7,31);
  c.beginPath(); c.arc(-30,-45,6,0,Math.PI*2); c.fill();
  line(c,-42,-34,33,31,'#071a1c',3);
  line(c,33,-15,0,-32,'#0a1519',3);
  glow(c,33,-39,36,'#ffc368bd');
  c.fillStyle = '#ffd389'; c.fillRect(28,-45,10,14);
  c.restore();
  // Gold threads of mist between the peaks.
  for (let j = 0; j < 9; j++) {
    const x = (j % 2 ? .08 : .69) * w;
    const y = (.49 + .048 * (j % 4)) * h;
    line(c, x + random() * 74, y, w * (.15 + .26 * random()), -3, '#ebd3904b', 1.2);
  }
  c.restore();
}

function stamp(c: Ink, x: number, y: number) {
  c.save(); c.translate(x, y); c.rotate(-.082);
  c.fillStyle = '#a23c2b'; c.fillRect(-44, -44, 88, 88);
  c.strokeStyle = '#e99b6d'; c.lineWidth = 2; c.strokeRect(-39,-39,78,78);
  c.font = '700 34px ' + brush; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ffe3b7';
  ['长', '生', '之', '印'].forEach((glyph, i) => c.fillText(glyph, i < 2 ? 18 : -18, i % 2 ? 19 : -17));
  c.restore();
}

/** Size after measuring. Never snapshot a scrolled DOM, truncate a long name
 * or rasterise ornament behind body copy. */
export function paintSeal(canvas: HTMLCanvasElement, leaf: Biography) {
  const c = canvas.getContext('2d');
  if (!c) return false;
  const width = 1080;
  const body = '500 42px ' + face;
  c.font = body;
  const blocks = leaf.paragraphs.map(text => sealLines(text, s => c.measureText(s).width, width - 242));
  c.font = '400 34px ' + face;
  const note = leaf.postscript ? sealLines(leaf.postscript, s => c.measureText(s).width, width - 256) : [];
  const end = 836 + blocks.reduce((height, rows) => height + rows.length * 75 + 30, 0) + (note.length ? note.length * 56 + 60 : 0);
  const height = Math.max(1580, end + 185);
  canvas.width = width; canvas.height = height;
  c.fillStyle = '#102129'; c.fillRect(0,0,width,height);
  paintFerry(c, width, 672, leaf.life);
  const wash = c.createLinearGradient(0, 500, 0, 750);
  wash.addColorStop(0, '#10212900'); wash.addColorStop(1, '#102129');
  c.fillStyle = wash; c.fillRect(0,500,width,250);
  glow(c, 186, 177, 362, '#061319e8');
  for (let i = 0; i < 2; i++) {
    const pad = i === 0 ? 32 : 43;
    c.strokeStyle = i ? '#c4a26560' : '#dbb978c9'; c.lineWidth = i ? 1 : 3;
    c.strokeRect(pad,pad,width-2*pad,height-2*pad);
  }
  const rnd = pigments(leaf.life);
  for (let i = 0; i < 7000; i++) {
    const x = rnd() * width, y = rnd() * height;
    line(c,x,y,rnd()*10-3,rnd()*5-4,i%2 ? '#c6bda01c' : '#05101326',.8);
  }
  c.font = '600 76px ' + brush; c.fillStyle = '#f5d699'; c.textAlign = 'center';
  Array.from(leaf.title).forEach((ch, i) => c.fillText(ch, 183, 151 + i * 81));
  c.font = '500 34px ' + face;
  for (const [i, ch] of Array.from('长生录').entries()) c.fillText(ch, 105, 135 + 41 * i);
  c.textAlign = 'left';
  c.fillStyle = '#edd19a'; c.font = '600 48px ' + face;
  c.fillText(leaf.label + ' · 小传', 118, 718, 376);
  c.fillStyle = '#adcdbf'; c.font = '400 32px ' + face;
  c.textAlign = 'right'; c.fillText(leaf.period, 964, 718, 444);
  line(c, 118, 765, 844, 0, '#bd995881', 1.65);
  c.fillStyle = '#ede4cf'; c.font = body; c.textAlign = 'left';
  let y = 836;
  for (const rows of blocks) {
    for (const row of rows) {
      c.fillText(row, 120, y); y += 75;
    }
    y += 30;
  }
  if (note.length) {
    line(c, 120, y - 38, 32, 0, '#c6b481', 2);
    y += 22;
    c.fillStyle = '#b4d3bf'; c.font = '400 34px ' + face;
    for (const row of note) { c.fillText(row, 120, y); y += 56 }
  }
  c.fillStyle = '#c1a777'; c.font = '400 31px ' + face;
  c.fillText('问 鼎 长 生 录', 120, height - 110);
  stamp(c, 901, height - 126);
  return true;
}

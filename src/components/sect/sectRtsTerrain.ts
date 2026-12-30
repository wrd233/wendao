import { rtsMap, type RtsMapId } from '../../data/sectRts';
import { LESSON_PEAKS, LESSON_ROADS } from '../../data/sectRtsTutorial';
import { fitCamera } from '../../engine/sectRtsCamera';
import { ZONE_META } from './sectRtsPresentation';
import {
  boardPoint, bridgeAngle, inkSeed, nodeVisualScale, roadPoints, worldScale,
  type BoardSize, type Point,
} from './sectRtsDiorama';

type Brush = CanvasRenderingContext2D;
type Roll = () => number;
type Paint = string | CanvasGradient;
const TAU = 2 * Math.PI;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function line(ctx: Brush, pts: Point[], tone: Paint, weight: number) {
  ctx.strokeStyle = tone;
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function wash(ctx: Brush, x: number, y: number, rx: number, ry: number, tone: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, tone);
  g.addColorStop(1, tone.slice(0, 7) + '00');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function dot(ctx: Brush, x: number, y: number, rx: number, ry: number, tone: Paint, angle = 0) {
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fill();
}

// A broken spine of dry ink with a pale, moon-facing ridge. Reuse the same
// contours to place the longitudinal strokes, so the hatching follows the rock.
function crag(ctx: Brush, roll: Roll, x: number, y: number, width: number, height: number, shade: string, strength = 1) {
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.translate(x, y);
  const lean = (roll() - .5) * .5;
  const cliff = (sign: number) => {
    const side = .66 + roll() * .49;
    const slope = .53 + roll() * .95;
    const points = [{ x: 0, y: -height }];
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      const r = side * (.019 + .87 * t ** slope + .082 * Math.sin(12 * t + side) * Math.sin(t * Math.PI) + roll() * .084);
      points.push({ x: (r * sign + t * lean) * width, y: (t - 1 + (roll() - .5) * .063) * height });
    }
    return points;
  };
  const l = cliff(-1), r = cliff(1);
  const ridge = [...l.slice().reverse(), ...r];
  const slope = ctx.createLinearGradient(0, -height, 0, 0);
  slope.addColorStop(0, shade);
  slope.addColorStop(.58, shade + 'd5');
  slope.addColorStop(1, shade + '00');
  ctx.fillStyle = slope;
  ctx.beginPath();
  for (const p of ridge) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fill();
  line(ctx, l.slice(1, 12), '#ccdfbd47', Math.max(.65, width / 112));
  for (let i = 0; i < 16; i++) {
    const side = roll() < .42 ? r : l, f = roll();
    const start = Math.floor(roll() * 9);
    const pts = side.slice(start, start + 4 + Math.floor(roll() * 8)).map((p, j) => ({
      x: p.x * f + (roll() - .5) * width * .064, y: p.y + height * (roll() * .035 + .007 * j),
    }));
    line(ctx, pts, side === r ? '#07161a4f' : '#92b6a234', (.45 + roll() ** 3 * 2.8) * Math.min(1.3, width / 68));
  }
  for (let i = 0; i < 18; i++) {
    const p = l[Math.floor(roll() * 12)];
    dot(ctx, p.x + roll() * 3, p.y, .5 + roll() * width * .024, .55 + roll(), '#0a191ceb');
  }
  ctx.restore();
}

// Asymmetric pine boughs in clusters rather than symbols repeated at each node.
function pine(ctx: Brush, roll: Roll, x: number, y: number, h: number, dark: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h, h);
  const lean = (roll() - .5) * .43;
  line(ctx, [{ x: 0, y: 0 }, { x: -.018, y: -.29 }, { x: lean * .54, y: -.59 }, { x: lean, y: -1 }], dark, .038);
  for (let i = 0; i < 7; i++) {
    const t = .34 + .104 * i;
    const reach = (1.29 - t) * (.29 + roll() * .22) * (i % 2 ? 1 : -1);
    const u = lean * t + reach;
    line(ctx, [{ x: lean * t, y: -t }, { x: u * .83, y: -t - .04 }, { x: u, y: -t - .092 }], dark, .017);
    for (let n = 0; n < 4; n++) {
      const a = u + (roll() - .5) * .19, b = -t - .087 - roll() * .056;
      dot(ctx, a, b, .073 + roll() * .083, .029 + roll() * .025, dark, (roll() - .5) * .47);
      if (n % 2) dot(ctx, a, b - .031, .06, .009, '#99b29550', -.18);
    }
  }
  ctx.restore();
}

function backdrop(ctx: Brush, board: BoardSize, roll: Roll, peaks: Point[]) {
  const { width: w, height: h } = board;
  const size = Math.min(w / 760, h / 610);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#11222b'], [.15, '#668080'], [.34, '#273f43'], [.63, '#254042'], [1, '#0a1d23']] as const) {
    sky.addColorStop(stop, color);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const moonX = w * .155, moonY = h * .117, radius = Math.max(15, 21 * size);
  wash(ctx, moonX, moonY, 185 * size, 112 * size, '#f5dfaf78');
  dot(ctx, moonX, moonY, radius, radius, '#f7e8bcb7');
  for (let i = 0; i < 7; i++) {
    const x = moonX + (2 + roll() * 5) * radius, y = moonY + (roll() - .53) * radius;
    const wing = (1.4 + roll() * 2.6) * size;
    line(ctx, [{ x: x - wing, y: y - wing * .6 }, { x, y }, { x: x + wing, y: y - wing * .25 }], '#11232bd1', Math.max(.6, size * .8));
  }
  for (let i = 0; i < 23; i++) {
    const peakHeight = (.14 + roll() * .157) * h * (Math.abs(i / 22 - .155) < .077 ? .5 : 1);
    crag(ctx, roll, i / 22 * w, h * (.30 + roll() * .073), (63 + roll() * 117) * size, peakHeight, '#10282e', .33 + roll() * .44);
  }
  for (let i = 0; i < 14; i++) {
    wash(ctx, roll() * w, (.13 + roll() * .49) * h, (.15 + roll() * .36) * w, (.019 + roll() * .063) * h, '#b7ccc02e');
  }
  // Vary the height of the broken horizon. Keep the most contrasting cliffs
  // in the negative space, under the flanks and between the occupied plateaus.
  for (let i = 0; i < 52; i++) {
    const x = roll() * w, y = (.11 + roll() * .89) * h;
    const edge = Math.max(0, Math.abs(2 * x / w - 1) - .7) / .3;
    const clear = Math.min(...peaks.map(p => dist(p, { x, y })), Math.max(0, Math.hypot(moonX - x, moonY - y) - 2 * radius));
    const height = Math.min(clear * 1.35, (45 + roll() * 140 + edge * 155) * size);
    if (height < 22) continue;
    crag(ctx, roll, x, y + height, height * (.38 + roll() * .63), height, '#0b2126', .46 + edge * .5);
    for (let j = 0; j < 3; j++) pine(ctx, roll, x - j * 3 * size, y + j * 2 * size, (5 + roll() * 10) * size, '#15292c');
  }
  for (let i = 0; i < 15; i++) {
    const x = w * roll(), y = (.2 + roll() * .8) * h;
    wash(ctx, x, y, w * (.1 + roll() * .48), h * (.018 + roll() * .097), i % 2 ? '#0e242691' : '#83b7ad26');
  }
  for (const side of [-1, 1]) {
    const sideX = side === 1 ? w : 0;
    for (let n = 0; n < 6; n++) {
      const height = (111 + roll() * 320) * size;
      const x = sideX - side * roll() * w * .068, y = h * (.64 + roll() * .54);
      crag(ctx, roll, x, y, height * .52, height, '#06151d');
      pine(ctx, roll, x, y - height + 5 * size, (18 + roll() * 35) * size, '#08181e');
    }
  }
}

function shadeZone(ctx: Brush, board: BoardSize, id: RtsMapId, peaks: Point[], roads: Point[][]) {
  const unit = nodeVisualScale(board);
  for (const zone of rtsMap(id).mutators?.zones ?? []) {
    const center = boardPoint(board, zone), scale = worldScale(board);
    const rx = (board.portrait ? zone.ry : zone.rx) * scale;
    const ry = (board.portrait ? zone.rx : zone.ry) * scale;
    const meta = ZONE_META[zone.kind];
    wash(ctx, center.x, center.y, rx, ry, meta.color + '33');
    ctx.save();
    ctx.strokeStyle = meta.color + '61';
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.font = '600 11px "Songti SC", serif';
    ctx.fillStyle = meta.color + 'c8';
    ctx.textAlign = 'center';
    // High towers can rise above a zone's upper rim. Slide the inscription
    // along the arc rather than letting the sword cross the text.
    for (let i = 0; i < 90; i++) {
      const angle = TAU * i / 30;
      const radius = i < 30 ? .88 : i < 60 ? .68 : 1.12;
      const x = center.x + rx * radius * Math.sin(angle), y = center.y - ry * radius * Math.cos(angle);
      if (x < 22 || y < 16 || x > board.width - 22 || y > board.height - 9) continue;
      if (peaks.some(p => Math.abs(x - p.x) < 17 + 30 * unit && y > p.y - 55 * unit && y < p.y + 34 * unit)) continue;
      if (roads.some(road => road.some(p => Math.abs(x - p.x) < 23 && Math.abs(y - 4 - p.y) < 14))) continue;
      wash(ctx, x, y - 4, 29, 12, '#051923cc');
      ctx.fillText(meta.shortTag, x, y);
      break;
    }
    ctx.restore();
  }
}

function bank(pts: Point[], offset: (n: number) => number) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(i + 1, pts.length - 1)];
    const f = offset(i) / (dist(a, b) || 1);
    return { x: p.x - (b.y - a.y) * f, y: p.y + (b.x - a.x) * f };
  });
}

function ribbon(ctx: Brush, pts: Point[], scale: number, water: boolean, roll: Roll) {
  const n = pts.length - 1;
  const reach = (i: number) => Math.min(1, (water ? .44 : 0) + Math.sin(i / n * Math.PI) * 2.3);
  const rough = pts.map((_, i) => (1 + .12 * Math.cos(i * .74) + .16 * Math.sin(.19 * i) + roll() * .18) * reach(i));
  const shore = (width: number) => bank(pts, i => width * scale * rough[i]);
  const band = (a: number, b: number, pigment: string) => {
    ctx.fillStyle = pigment;
    ctx.beginPath();
    for (const p of [...shore(a), ...shore(b).reverse()]) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();
  };
  band(-17, 19, '#0a171c6a');
  band(-15, 15, water ? '#365350' : '#131c23');
  band(-12, 12, water ? '#0a2d36' : '#06161d');
  band(-9, 9, water ? '#235058' : '#0e2229');
  band(-5, 5, water ? '#5f968b55' : '#1b2c32');
  ctx.setLineDash([17 * scale, 4 * scale, 7 * scale, 3 * scale]);
  for (const width of [-13, -10, 12, 15]) line(ctx, shore(width), '#c0caa03d', .7 * scale);
  ctx.setLineDash([]);
  if (!water) return;
  for (let i = 0; i < 11; i++) {
    const center = roll() * 17 - 8.5;
    const current = bank(pts, j => (center + 1.4 * Math.sin(i * 3 + j * .35)) * reach(j) * scale);
    ctx.setLineDash([1 + roll() * 9, 7 + roll() * 22, .9, 2 + roll() * 15]);
    line(ctx, current, '#d5f4d956', .55 * scale);
  }
  ctx.setLineDash([]);
  // The painted current emerges from a spring and settles in a pool. Uneven
  // banks, shallow ripples and a mist wash hide the end of the ribbon.
  for (const p of [pts[0], pts[n]]) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    wash(ctx, 0, 2, 39, 21, '#081c22bf');
    const bank: Point[] = [];
    for (let i = 0; i < 24; i++) {
      const angle = i * TAU / 24;
      const r = 12 + 8 * roll() + 4 * Math.sin(angle * 3);
      bank.push({ x: r * Math.cos(angle), y: r * .59 * Math.sin(angle) });
    }
    ctx.fillStyle = '#24494c';
    ctx.beginPath();
    for (const v of bank) ctx.lineTo(v.x, v.y);
    ctx.fill();
    wash(ctx, 1, -1, 17, 9, '#639689bc');
    for (let i = 0; i < 13; i++) {
      const x = (roll() - .5) * 25, y = (roll() - .5) * 11;
      dot(ctx, x, y, roll() * 3.2, .19 + roll() * .37, '#d3e5c768');
      const v = bank[Math.floor(roll() * bank.length)];
      dot(ctx, v.x, v.y, 1 + 3 * roll(), 1 + roll(), '#112c2bba');
    }
    wash(ctx, 3, 5, 64, 8, '#aac5bc56');
    ctx.restore();
  }
}

function ford(ctx: Brush, board: BoardSize, id: RtsMapId, scale: number, roll: Roll) {
  const map = rtsMap(id), water = !!map.terrain.rivers;
  const crossings = (map.terrain.bridges ?? []).map(({ at }) => ({
    ...boardPoint(board, map.waypoints[at]), angle: bridgeAngle(board, at),
  }));
  // Consecutive, parallel crossings share a channel; isolated mountain passes
  // cut only a short ravine perpendicular to the causeway.
  const order = (p: Point) => board.portrait ? p.x : p.y;
  crossings.sort((a, b) => order(a) - order(b));
  for (let i = 0; i < crossings.length; i++) {
    const start = crossings[i], reach = 49 * scale;
    const chain: Point[] = [];
    function tail(base: typeof start, sign: number) {
      const p = Math.cos(base.angle), q = Math.sin(base.angle);
      const t = sign * (board.portrait ? -Math.sign(q) : Math.sign(p)) * reach;
      return { x: base.x - t * q, y: base.y + t * p };
    }
    chain.push(tail(start, -1), start);
    while (i + 1 < crossings.length) {
      const a = crossings[i], b = crossings[i + 1];
      if (Math.abs(Math.cos(b.angle - a.angle)) < .86 ||
        order(b) - order(a) < .72 * dist(a, b) || dist(a, b) > 147 * scale) break;
      chain.push(b);
      i++;
    }
    chain.push(tail(crossings[i], 1));
    const stream: Point[] = [];
    for (let j = 1; j < chain.length; j++) {
      const a = chain[j - 1], b = chain[j];
      const dx = b.x - a.x, dy = b.y - a.y, l = dist(a, b);
      const bend = (roll() > .5 ? 1 : -1) * l * .115;
      for (let step = j === 1 ? 0 : 1; step <= 18; step++) {
        const t = step / 18;
        const offset = (bend * Math.sin(Math.PI * t) ** 2 + (roll() - .5) * (water ? 1.1 : 3)) / (l || 1);
        stream.push({ x: a.x + t * dx - dy * offset, y: a.y + t * dy + dx * offset });
      }
    }
    ribbon(ctx, stream, scale, water, roll);
  }
  return crossings;
}

function timber(ctx: Brush, p: Point & {angle: number}, scale: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0a1719c9';
  ctx.fillRect(-18, -5, 36, 13);
  for (let i = -6; i < 7; i++) {
    ctx.fillStyle = i % 3 ? '#927855' : '#776147';
    ctx.fillRect(i * 3 - 1.3, -4.7, 2.64, 9.4);
  }
  for (const sign of [-1, 1]) {
    const y = sign * 4.7;
    line(ctx, [{ x: -19, y }, { x: 19, y }], '#dbc892', 1);
    for (const x of [-18, 0, 18]) {
      dot(ctx, x, y, 1.8, 1.8, '#3e342d');
      dot(ctx, x - .4, y - .5, 1, 1, '#f6d59a');
    }
  }
  ctx.restore();
}

function causeways(ctx: Brush, paths: Point[][], scale: number, roll: Roll) {
  // Cut each edge separately: different banks, slack and broken ink strokes.
  // Keep transverse, evenly spaced planks exclusively on timber bridges.
  const trace = paths.map(pts => ({
    pts, left: pts.map(() => .74 + .5 * roll()), right: pts.map(() => .76 + .48 * roll()),
  }));
  // Finish each road before the next. At a true graph crossing the ridge
  // passes over the valley, rather than suggesting a new four-way junction.
  for (const { pts, left, right } of trace) {
    for (const [r, color] of [[11, '#041c2072'], [7, '#3754488a'], [5, '#142527e5'],
      [3.7, '#8e876c'], [3.05, '#646e61']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of bank(pts, i => r * scale * left[i])) ctx.lineTo(p.x, p.y);
      for (const p of bank(pts, i => -r * scale * right[i]).reverse()) ctx.lineTo(p.x, p.y);
      ctx.fill();
    }
  }
  for (const pts of paths) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = dist(a, b) || 1;
      const t = roll(), dy = (b.y - a.y) / l, dx = (b.x - a.x) / l;
      const x = a.x + dx * l * t, y = a.y + dy * l * t;
      const tangent = Math.atan2(dy, dx);
      const edge = (roll() < .5 ? 1 : -1) * scale * (5 + 4 * roll());
      const u = x - dy * edge, v = y + dx * edge;
      dot(ctx, u, v, scale * (1 + 3 * roll()), scale * (1 + roll()), '#1c332e', tangent);
      dot(ctx, u, v - scale, scale * (1 + 2 * roll()), scale * .54, '#a9b38288', tangent + roll() * .45);
      // Grain runs with the worn mountain path. No all-the-way crosspieces.
      const offset = (roll() - .5) * scale * 4;
      dot(ctx, x - dy * offset, y + dx * offset, scale * (1 + 3.4 * roll()), scale * (.41 + .83 * roll()),
        roll() < .6 ? '#e2d8ae39' : '#24333242', tangent + (roll() - .5) * .7);
      if (roll() < .09) {
        for (let leaf = 0; leaf < 4; leaf++) {
          dot(ctx, u + (roll() - .5) * 4 * scale, v - 1.8 * scale, scale * (1 + roll() * 2.3),
            scale * .69, leaf ? '#628262' : '#b8bc86', -.52 - roll() * 1.8);
        }
      }
    }
  }
}

function islet(ctx: Brush, p: Point, roll: Roll, size: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(size, size);
  wash(ctx, 0, 11, 57, 36, '#020c10d9');
  const lip: Point[] = [];
  for (let i = 0; i < 32; i++) {
    const t = i * TAU / 32;
    lip.push({ x: (33 + roll() * 7) * Math.cos(t), y: (18 + roll() * 6) * Math.sin(t) });
  }
  ctx.beginPath();
  for (const a of lip) ctx.lineTo(a.x, a.y);
  ctx.closePath();
  ctx.fillStyle = '#314743';
  ctx.fill();
  line(ctx, lip.slice(0, 17), '#14282a', 3.2);
  line(ctx, lip.slice(18, 29), '#748070', 1.5);
  for (let i = 0; i < 9; i++) {
    const a = lip[i + 4], drop = 7 + roll() * 16;
    line(ctx, [a, { x: a.x * .8, y: a.y + drop }], '#0c202756', 2 + roll() * 3);
  }
  for (const s of [-1, 1]) {
    const x = s * (27 + roll() * 6);
    pine(ctx, roll, x, -4, 7 + roll() * 12, '#0c2526');
    if (roll() < .45) pine(ctx, roll, x + 4, -2, 5 + roll() * 9, '#163132');
  }
  ctx.restore();
}

// A small, repeating fibre tile instead of per-frame full-surface noise.
function paper(ctx: Brush, w: number, h: number, roll: Roll) {
  if (typeof document === 'undefined') return;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 149;
  const target = tile.getContext('2d');
  if (!target) return;
  const texture = target.createImageData(149, 149);
  for (let i = 0; i < texture.data.length; i += 4) {
    const tone = roll() < .42 ? 208 : 4;
    texture.data[i] = texture.data[i + 1] = texture.data[i + 2] = tone;
    texture.data[i + 3] = 9 * roll();
  }
  target.putImageData(texture, 0, 0);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawPlate(ctx: Brush, board: BoardSize, id: RtsMapId, lesson: boolean) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const map = rtsMap(id);
  const roll = inkSeed(lesson ? '云中试剑' : '百里:' + id);
  const nodes: Record<string, Point> = lesson ? { ...LESSON_PEAKS } :
    { ...map.waypoints, ...Object.fromEntries(map.nodes.map(n => [n.id, n])) };
  const peaks = (lesson ? Object.values(LESSON_PEAKS) : map.nodes).map(n => boardPoint(board, n));
  backdrop(ctx, board, roll, peaks);
  const scale = nodeVisualScale(board);
  const paths = (lesson ? LESSON_ROADS : map.edges).map(([a, b]) => roadPoints(board, [nodes[a], nodes[b]]));
  for (const p of peaks) islet(ctx, p, roll, scale);
  const crossings = lesson ? [] : ford(ctx, board, id, scale, roll);
  if (!lesson) shadeZone(ctx, board, id, peaks, paths);
  causeways(ctx, paths, scale, roll);
  for (const bridge of crossings) timber(ctx, bridge, scale);
  paper(ctx, board.width, board.height, roll);
  ctx.restore();
}

interface Plate { source: HTMLCanvasElement; origin: Point; key: string }
let lastPlate: Plate | undefined;

/** Render once at overview resolution. During a pan or pinch the moving layer
 * and the cached mountain plate follow exactly the same camera transform. */
export function drawSectRtsTerrain(ctx: Brush, board: BoardSize, id: RtsMapId, lesson = false) {
  const { width, height } = board;
  if (width <= 0 || height <= 0) return;
  ctx.clearRect(0, 0, width, height);
  if (lesson || !board.mapId || typeof document === 'undefined') {
    drawPlate(ctx, board, id, lesson);
    return;
  }
  const key = [id, width, height, board.portrait, board.scale, ctx.canvas.width, ctx.canvas.height].join(':');
  if (lastPlate?.key !== key) {
    const base = { ...board, camera: fitCamera() };
    const source = document.createElement('canvas');
    source.width = ctx.canvas.width;
    source.height = ctx.canvas.height;
    const ink = source.getContext('2d');
    if (!ink) { drawPlate(ctx, board, id, false); return; }
    ink.scale(source.width / width, source.height / height);
    drawPlate(ink, base, id, false);
    lastPlate = { key, source, origin: boardPoint(base, { x: 100, y: 63 }) };
  }
  const center = boardPoint(board, { x: 100, y: 63 });
  const zoom = board.camera?.zoom ?? 1;
  ctx.drawImage(lastPlate.source, center.x - lastPlate.origin.x * zoom, center.y - lastPlate.origin.y * zoom,
    width * zoom, height * zoom);
}

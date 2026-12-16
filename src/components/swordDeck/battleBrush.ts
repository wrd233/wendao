import type { BattleFilm, BeatName } from '../../engine/swordDeck/battleFilm';
import type { BattleAction } from '../../engine/swordDeck/types';

interface Point { x: number; y: number }
export interface SlipRect extends Point { w: number; h: number }

const element = (root: HTMLElement, id: string) => root.querySelector<HTMLElement>('[data-sd-fx="' + id + '"]');
const slip = (root: HTMLElement, uid: number) => root.querySelector<HTMLElement>('[data-sword-card="' + uid + '"]');
const center = (rect: DOMRect, scope: DOMRect): Point => ({
  x: rect.x - scope.x + rect.width / 2,
  y: rect.y - scope.y + rect.height / 2,
});

function cardRect(card: HTMLElement, scope: DOMRect): SlipRect {
  const face = card.querySelector('.wj-slip-face') ?? card;
  return { ...center(face.getBoundingClientRect(), scope), w: card.offsetWidth, h: card.offsetHeight };
}

// Capture a lifted slip, not its stationary hit box after selection clears.
export function castOrigin(root: HTMLElement | null, action: BattleAction) {
  if (!root || action.type !== 'play') return;
  const card = slip(root, action.uid);
  if (card) return cardRect(card, root.getBoundingClientRect());
}

// Leave the real buttons in place, including focus, pointer capture and touch
// geometry. Only a decorative face escapes the clipped hand scroller.
function paintSlip(layer: HTMLElement, source: HTMLElement, at: SlipRect) {
  const face = source.querySelector('.wj-slip-face');
  if (!face) return;
  const ghost = document.createElement('span');
  ghost.className = 'wj-slip wj-fx-copy';
  for (const k of ['kind', 'tier', 'signature', 'long', 'three', 'letters']) {
    if (source.dataset[k]) ghost.dataset[k] = source.dataset[k];
  }
  Object.assign(ghost.style, {
    left: (at.x - at.w / 2) + 'px', top: (at.y - at.h / 2) + 'px',
    width: at.w + 'px', height: at.h + 'px',
  });
  ghost.style.setProperty('--slip', at.h + 'px');
  ghost.append(face.cloneNode(true));
  layer.append(ghost);
  return ghost;
}

const move = (x: number, angle = 0) => 'translateX(' + x + 'px) rotate(' + angle + 'deg)';
const curve = 'cubic-bezier(.2,.75,.29,1)';
const accelerate = 'cubic-bezier(.42,0,1,1)';
const castCurve = 'cubic-bezier(.16,.38,.55,.9)';

/** WAAPI runs only on changed, measured elements. 清简 disables CSS
 * keyframes globally; it keeps the stroke direction but drops ink spray,
 * brightness, rotation and rebound. 极静 does not enter this path. */
export function animateBeat(layer: HTMLElement, film: BattleFilm & { origin?: SlipRect }, phase: BeatName) {
  const root = layer.closest<HTMLElement>('.wj-stage');
  const beat = film.beats.find(b => b.name === phase);
  const duration = beat?.paintMs ?? beat?.ms;
  if (!root || !duration) return;
  const scope = layer.getBoundingClientRect();
  const anchor = (name: string) => center((element(root, name) ?? root).getBoundingClientRect(), scope);
  const hero = anchor('hero'), foe = anchor('foe');
  for (const [bank, p] of [['hero', hero], ['foe', foe]] as const) {
    layer.style.setProperty('--' + bank + '-x', p.x + 'px');
    layer.style.setProperty('--' + bank + '-y', p.y + 'px');
  }
  if (phase === 'still' || typeof layer.animate !== 'function') return;
  const fine = film.power === 'rich';
  const cleanup: (() => void)[] = [];
  function run(node: Element | null, frames: Keyframe[], ms = duration, delay = 0, easing = curve) {
    if (!node) return;
    const anim = node.animate(frames, { duration: ms, easing, delay, fill: 'both' });
    if (document.timeline.currentTime !== null) anim.startTime = document.timeline.currentTime;
    cleanup.push(() => anim.cancel());
  }
  const reach = Math.min(fine ? 53 : 23, (foe.x - hero.x) * (fine ? .18 : .1));
  const heroReach = reach * .42;
  const thrust = (n: number) => move(n, fine ? Math.sign(n) * 3 : 0);
  function stagger(side: 'hero' | 'foe', sign: number) {
    run(element(root!, side), [
      { transform: move(0) },
      { transform: move(sign * (fine ? 11 : 4), fine ? sign * 3 : 0), offset: .22 },
      { transform: move(fine ? -sign * 2 : 0), offset: .58 },
      { transform: move(0) },
    ], duration, 0, 'ease-out');
  }
  if (phase === 'intent') {
    run(element(root, 'intent'), [
      { boxShadow: 'inset 0 0 0 1px transparent' },
      { boxShadow: 'inset 0 0 0 2px #ffd18d', offset: .35 },
      { boxShadow: 'inset 0 0 0 1px #ffb36d' },
    ]);
  }
  if (phase === 'cast') run(element(root, 'hero'), [{ transform: move(0) }, { transform: thrust(heroReach) }]);
  if (phase === 'hit') {
    run(element(root, 'hero'), [{ transform: thrust(heroReach) }, { transform: move(0) }]);
    if (film.cast.foe.length) stagger('foe', 1);
  }
  if (phase === 'lunge') {
    run(element(root, 'foe'), [{ transform: move(0) }, { transform: thrust(-reach) }], duration, 0, accelerate);
  }
  if (phase === 'resolve' && film.reply.strikes) {
    run(element(root, 'foe'), [{ transform: thrust(-reach) }, { transform: move(0) }]);
    if (film.reply.wounded) stagger('hero', -1);
  }
  layer.querySelectorAll<SVGElement>('[data-fx-mark]').forEach(mark => {
    const counter = mark.dataset.fxMark === 'counter';
    const tilt = counter ? -1 : 1;
    const pose = (x: number, s: number) => 'translateX(' + x + 'px) scale(' + tilt * s + ',' + s + ')';
    run(mark, [
      { opacity: .12, transform: pose(counter ? reach * 2 : 0, fine ? .47 : 1) },
      { opacity: 1, transform: pose(counter ? reach * .6 : 0, 1), offset: .46 },
      { opacity: counter ? .9 : 0, transform: pose(0, fine ? 1.24 : 1) },
    ], duration, 0, 'ease-out');
  });
  layer.querySelectorAll('[data-fx-text]').forEach(node => run(node, phase === 'deal' ? [
    { transform: 'translateY(-8px)', opacity: 1 }, { transform: 'translateY(-14px)', opacity: 0 },
  ] : [
    { transform: 'translateY(6px)' }, { transform: 'translateY(-8px)' },
  ]));

  const fromDeck = phase === 'deal';
  const target = fromDeck ? anchor('deck') : phase === 'resolve' ? anchor('discard') : film.target === 'hero' ? hero : foe;
  const ids = fromDeck ? film.deal : phase === 'resolve' ? film.discard
    : phase === 'cast' && film.action.type === 'play' ? [film.action.uid] : [];
  // Read all geometry before mounting the flying faces.
  const cards = ids.map(uid => {
    const card = slip(root, uid);
    if (!card) return;
    const rect = phase === 'cast' && film.origin ? film.origin : cardRect(card, scope);
    return { card, rect };
  });
  cards.forEach((item, i) => {
    if (!item) return;
    const { card, rect } = item;
    const ghost = paintSlip(layer, card, rect);
    if (!ghost) return;
    const kind = fromDeck ? 'fxDeal' : phase === 'cast' ? 'fxSlip' : 'fxDiscard';
    card.dataset[kind] = String(i);
    ghost.dataset.fxFlight = kind;
    cleanup.push(() => { delete card.dataset[kind]; ghost.remove(); });
    const dx = target.x - rect.x, dy = target.y - rect.y;
    const bow = phase === 'cast' ? Math.sign((hero.x + foe.x) / 2 - rect.x || 1) * Math.min(110, scope.width * .13) : 0;
    const lift = phase === 'cast' ? -Math.min(95, Math.abs(dy) / 3) : -32;
    const stop = (t: number, scale: number, rotate: number, opacity: number) => {
      const arc = 2 * t * (1 - t);
      const x = dx * t + arc * bow, y = dy * t + arc * lift;
      return { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + (fine ? rotate : 0)
        + 'deg) scale(' + (fine ? scale : .86 + scale * .14) + ')', opacity };
    };
    const direction = Math.sign(dx || 1);
    if (phase === 'cast') {
      const path = layer.querySelector('.wj-fx-arc path');
      path?.setAttribute('d', 'M' + rect.x + ' ' + rect.y + 'Q' + (rect.x + dx / 2 + bow)
        + ' ' + (rect.y + dy / 2 + lift) + ' ' + target.x + ' ' + target.y);
      run(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], duration, 0, castCurve);
      run(ghost, [stop(0, 1, 0, 1), stop(.5, .79, 12 * direction, 1), stop(1, .35, 28 * direction, .22)],
        duration, 0, castCurve);
    } else if (fromDeck) {
      run(ghost, [stop(1, .22, -28, .12), stop(.5, .72, -11, .9), stop(0, 1, 0, 1)],
        film.travel, i * film.spacing);
    } else {
      run(ghost, [stop(0, 1, 0, 1), stop(.5, .6, -13 * direction, .8), stop(1, .1, -28 * direction, 0)],
        Math.round(duration * .72), i * duration * .26 / cards.length, accelerate);
    }
  });
  return () => cleanup.forEach(cancel => cancel());
}

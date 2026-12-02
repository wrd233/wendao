import type { DuelPoint } from './duelPatterns';

export const DUEL_FEEDBACK_LIMITS = { numbers: 28, particles: 96, effects: 36 } as const;
export const POJUN_FALL_TIME = .20;

export const DUEL_HIT_TONE = {
  normal: '#f1e5ce', critical: '#ffdc85', red: '#ff7966', poison: '#dea5ff',
  parry: '#92f7d7', thunder: '#ddd1ff',
} as const;

export type DuelHitTone = keyof typeof DUEL_HIT_TONE;
export type DuelEffectKind = 'thunder' | 'pojun' | 'poison' | 'chain' | 'lotus' | 'shell' | 'glide' | 'ripple' | 'parry' | 'break';

export type DuelEffect = DuelPoint & {
  kind: DuelEffectKind;
  life: number;
  duration: number;
  radius: number;
  target?: DuelPoint;
  relay?: DuelPoint;
};

type DuelInkParticle = DuelPoint & {
  vx: number; vy: number; radius: number; color: string; life: number; duration: number;
};

type DuelDamageNumber = DuelPoint & { text: string; tone: DuelHitTone; life: number; duration: number };

function retainLiving<T extends { life: number }>(items: T[], dt: number) {
  let count = 0;
  for (const item of items) {
    item.life -= dt;
    if (item.life > 0) items[count++] = item;
  }
  items.length = count;
}

export class DuelFeedback {
  readonly numbers: DuelDamageNumber[] = [];
  readonly particles: DuelInkParticle[] = [];
  readonly effects: DuelEffect[] = [];
  shake = 0;
  private inkTurn = 0;

  advance(dt: number, simulationDt: number) {
    retainLiving(this.numbers, dt);
    retainLiving(this.particles, dt);
    let activeEffects = 0;
    for (const effect of this.effects) {
      effect.life -= effect.kind === 'pojun' ? simulationDt : dt;
      if (effect.life > 0) this.effects[activeEffects++] = effect;
    }
    this.effects.length = activeEffects;
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    this.shake = Math.max(0, this.shake - dt);
  }

  effect(kind: DuelEffectKind, { x, y }: DuelPoint, radius: number, duration: number, target?: DuelPoint, relay?: DuelPoint) {
    if (this.effects.length === DUEL_FEEDBACK_LIMITS.effects) this.effects.shift();
    const effect = { kind, x, y, radius, duration, life: duration,
      target: target && { x: target.x, y: target.y }, relay: relay && { x: relay.x, y: relay.y } };
    this.effects.push(effect);
    return effect;
  }

  number({ x, y }: DuelPoint, damage: number | string, tone: DuelHitTone) {
    if (this.numbers.length === DUEL_FEEDBACK_LIMITS.numbers) this.numbers.shift();
    const duration = tone === 'red' ? .82 : .65;
    const text = typeof damage === 'string' ? damage
      : damage >= 10_000 ? damage.toExponential(1) : String(Math.max(1, Math.round(damage)));
    this.numbers.push({ x: x + Math.sin(this.inkTurn * 2.4) * 16, y, text, tone, duration, life: duration });
  }

  scatter({ x, y }: DuelPoint, tone: DuelHitTone, count: number, direction = 0) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length === DUEL_FEEDBACK_LIMITS.particles) this.particles.shift();
      const turn = ++this.inkTurn;
      const angle = direction + turn * 2.39996;
      const speed = 36 + turn % 7 * 18;
      const duration = .16 + turn % 5 * .035;
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: 1 + turn % 4 * .6, color: DUEL_HIT_TONE[tone], life: duration, duration });
    }
  }
}

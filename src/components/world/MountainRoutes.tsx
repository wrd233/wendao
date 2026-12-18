import {
  Activity, BookMarked, Flame, Landmark, Orbit, RotateCcw, ScrollText, ShoppingBag,
  Sparkles, Swords, UsersRound, Zap, type LucideIcon,
} from 'lucide-react';
import type { gameAttention } from '../../engine/attentionEngine';
import type { GameState, SystemId } from '../../types/game';
import { useSceneUi } from '../layout/SceneUi';

type Stamp = [SystemId, string, LucideIcon];
const gates: [string, Stamp[]][] = [
  ['修身', [
    ['combat', '锁妖塔', Swords], ['gear', '藏剑阁', Swords], ['cave', '洞府', Landmark],
    ['meridian', '经脉气海', Activity], ['talents', '问道星盘', Sparkles],
    ['laws', '天道法则', Orbit], ['prestige', '轮回台', RotateCcw],
  ]],
  ['经营', [
    ['market', '万宝仙坊', ShoppingBag], ['alchemy', '控火丹房', Flame],
    ['refining', '引雷台', Zap], ['codex', '万象仙录', BookMarked],
  ]],
  ['山外', [
    ['sect', '开宗立派', Landmark], ['clones', '元婴分身', UsersRound],
    ['school', '天下名门', ScrollText], ['arena', '论道台', Swords],
  ]],
];

/** Direct shortcuts stay direct. Only load their stamps when the drawer opens. */
export default function MountainRoutes({ visible, state, attention }: {
  visible: SystemId[];
  state: GameState;
  attention: ReturnType<typeof gameAttention>;
}) {
  const { navigateTo, openSheet, tracking } = useSceneUi();
  return gates.map(([title, entries]) => {
    const places = entries.filter(([id]) => visible.includes(id));
    return places.length > 0 && <nav className="mountain-routes" key={title} aria-label={title}>
      <h3>{title}</h3>
      {places.map(([id, name, Icon]) => {
        const label = id === 'sect' ? state.sect.name ?? name : id === 'prestige' && visible.includes('laws') ? '轮回飞升' : name;
        const signal = tracking === 'main' && (attention.landmarks[id] ?? attention.systems[id]?.[0]);
        const rescue = state.rescueEvent?.source === id;
        return (
          <button data-route={id} key={id} type="button" className={`hub-mountain-stamp${signal ? ' is-focus' : ''}${rescue ? ' is-rescue' : ''}`}
            onClick={() => rescue ? openSheet('shell:rescue-duel') : navigateTo(id)}
            title={signal ? `${label} · ${signal.label}` : label}>
            <span className="hub-landmark-icon" aria-hidden="true"><Icon size={16} /></span>
            <span className="hub-landmark-name">{label}</span>
            {signal && <i className="hub-landmark-dot is-focus" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>;
  });
}

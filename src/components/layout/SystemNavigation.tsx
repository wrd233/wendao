import { ScrollText } from 'lucide-react';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  BookMarked, Compass, Flame, Grid2X2, Landmark, LockKeyhole, Orbit, RotateCcw, Scroll, ShoppingBag, Sword, Swords,
  UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SYSTEM_DOMAINS, type DomainId } from '../../data/navigation';
import type { AttentionItem, gameAttention } from '../../engine/attentionEngine';
import type { SystemId } from '../../types/game';

const DOMAIN_ICONS: Record<DomainId, LucideIcon> = {
  cultivation: Wind, adventure: Compass, retreat: Landmark, legacy: Scroll,
};

const SYSTEM_NAV: Record<SystemId, { label: string; icon: LucideIcon }> = {
  talents: { label: '天赋星盘', icon: Sparkles },
  school: { label: '五大名门', icon: ScrollText },
  meridian: { label: '经脉破境', icon: Wind },
  cave: { label: '洞府灵田', icon: Grid2X2 },
  gear: { label: '藏剑道法', icon: Sword },
  combat: { label: '锁妖塔秘境', icon: Swords },
  refining: { label: '引雷台淬宝', icon: Zap },
  market: { label: '万宝仙坊', icon: ShoppingBag },
  alchemy: { label: '控火丹房', icon: Flame },
  clones: { label: '元婴分身', icon: UsersRound },
  sect: { label: '开宗立派', icon: Landmark },
  codex: { label: '万象仙录', icon: BookMarked },
  prestige: { label: '兵解转生', icon: RotateCcw },
  laws: { label: '天道法则', icon: Orbit },
};

function NavSignal({ items }: { items?: AttentionItem[] }) {
  if (!items?.length) return null;
  const focus = items.some((item) => item.level === 'focus');
  const count = items.reduce((sum, item) => sum + item.count, 0);
  const label = items.map((item) => `${item.label}${item.count > 1 ? ` ${item.count}` : ''}`).join('、');
  return (
    <>
      <span className="nav-signal" data-level={focus ? 'focus' : 'todo'} aria-hidden="true" title={label}>
        {!focus && count > 1 ? count : ''}
      </span>
      <span className="sr-only">，{label}</span>
    </>
  );
}

interface SystemNavigationProps {
  active: SystemId;
  unlocked: readonly SystemId[];
  attention: ReturnType<typeof gameAttention>;
  onNavigate: (system: SystemId) => void;
}

export function SystemNavigation({ active, unlocked, attention, onNavigate }: SystemNavigationProps) {
  const lastScene = useRef<Partial<Record<DomainId, SystemId>>>({});
  const domains = SYSTEM_DOMAINS.map((domain) => ({
    ...domain, systems: [...domain.systems].filter((system) => unlocked.includes(system)),
  }));
  const current = domains.find((domain) => domain.systems.includes(active)) ?? domains[0];
  useEffect(() => { lastScene.current[current.id] = active; }, [active, current.id]);
  return (
    <footer className="system-navigation">
      {current.systems.length > 1 && <nav className="system-nav" aria-label={`${current.label}子页签`}>
        {current.systems.map((system) => {
          const { icon: Icon, label } = SYSTEM_NAV[system];
          return (
            <button key={system} className="system-nav-button" aria-current={active === system ? 'page' : undefined}
              onClick={() => onNavigate(system)}>
              <Icon size={14} aria-hidden="true" />
              {system === 'prestige' && unlocked.includes('laws') ? '兵解与飞升' : label}
              <NavSignal items={attention.systems[system]} />
            </button>
          );
        })}
      </nav>}
      <nav className="domain-nav" aria-label="修仙主域">
        {domains.map(({ id, label, systems }) => {
          const Icon = DOMAIN_ICONS[id];
          const last = lastScene.current[id];
          const target = systems.find((system) => system === last) ?? systems[0];
          return (
            <button key={id} className="domain-nav-button" aria-current={current.id === id ? 'true' : undefined}
              aria-disabled={!target} aria-label={target ? undefined : `${label}（金丹解锁）`} title={target ? undefined : '金丹解锁'}
              onClick={() => { if (target) onNavigate(current.id === id ? active : target); }}>
              <span className="domain-glyph"><Icon size={20} aria-hidden="true" />{!target && <LockKeyhole size={10} aria-hidden="true" />}</span>
              <span>{label}</span>
              <NavSignal items={attention.domains[id]} />
            </button>
          );
        })}
      </nav>
    </footer>
  );
}

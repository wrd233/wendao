import {
  BookMarked, Compass, Flame, Grid2X2, Landmark, RotateCcw, Scroll, Sword, Swords,
  UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SYSTEM_DOMAINS, type DomainId } from '../../data/navigation';
import type { AttentionItem, gameAttention } from '../../engine/attentionEngine';
import type { SystemId } from '../../types/game';

const DOMAIN_ICONS: Record<DomainId, LucideIcon> = {
  cultivation: Wind, adventure: Compass, retreat: Landmark, legacy: Scroll,
};

const SYSTEM_NAV: Record<SystemId, { label: string; icon: LucideIcon }> = {
  meridian: { label: '经脉破境', icon: Wind },
  cave: { label: '洞府灵田', icon: Grid2X2 },
  gear: { label: '藏剑道法', icon: Sword },
  combat: { label: '锁妖塔秘境', icon: Swords },
  refining: { label: '引雷台淬宝', icon: Zap },
  alchemy: { label: '控火丹房', icon: Flame },
  clones: { label: '元婴分身', icon: UsersRound },
  sect: { label: '开宗立派', icon: Landmark },
  codex: { label: '万象仙录', icon: BookMarked },
  prestige: { label: '兵解转生', icon: RotateCcw },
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
  const domains = SYSTEM_DOMAINS.map((domain) => ({
    ...domain, systems: [...domain.systems].filter((system) => unlocked.includes(system)),
  })).filter((domain) => domain.systems.length > 0);
  const current = domains.find((domain) => domain.systems.includes(active)) ?? domains[0];
  return (
    <div className="system-navigation">
      <nav className="domain-nav" aria-label="修仙主域">
        {domains.map(({ id, label, systems }) => {
          const Icon = DOMAIN_ICONS[id];
          return (
            <button key={id} className="domain-nav-button" aria-current={current.id === id ? 'true' : undefined}
              onClick={() => onNavigate(current.id === id ? active : systems[0])}>
              <Icon size={17} aria-hidden="true" />
              {label}
              <NavSignal items={attention.domains[id]} />
            </button>
          );
        })}
      </nav>
      <nav className="system-nav" aria-label={`${current.label}子页签`}>
        {current.systems.map((system) => {
          const { icon: Icon, label } = SYSTEM_NAV[system];
          return (
            <button key={system} className="system-nav-button" aria-current={active === system ? 'page' : undefined}
              onClick={() => onNavigate(system)}>
              <Icon size={15} aria-hidden="true" />
              {label}
              <NavSignal items={attention.systems[system]} />
            </button>
          );
        })}
      </nav>
    </div>
  );
}

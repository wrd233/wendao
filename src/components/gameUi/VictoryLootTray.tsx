import { VictoryStamp } from './VictoryStamp';
import { RarityFrame } from '../visuals/RarityFrame';
import { useState, type ReactNode } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { GameSlotGrid, type GameSlot } from './GameSlotGrid';
import { ActionForgeButton } from './ActionForgeButton';
import { JadeCard } from './JadePopover';

export interface LootSlot extends GameSlot {
  detail: ReactNode;
}
export function LootGrid({ items, columns = 4 }: { items: LootSlot[]; columns?: number }) {
  const [picked, pick] = useState('');
  const item = items.find((x) => x.id === picked);
  return (
    <>
      <GameSlotGrid label="奖励" items={items} columns={columns} onPick={pick} />
      {item && (
        <JadeCard title={item.name} onClose={() => pick('')}>
          {item.detail}
        </JadeCard>
      )}
    </>
  );
}
export function VictoryLootTray({
  first,
  bossFirst = false,
  floor,
  time,
  items,
  children,
  smartAction,
  home,
  next,
  nextLabel = '再登下层',
  notice,
}: {
  first: boolean;
  bossFirst?: boolean;
  floor: number;
  time: ReactNode;
  items: LootSlot[];
  children?: ReactNode;
  smartAction?: { label: string; badge?: string; onClick: () => void } | null;
  home: () => void;
  next?: () => void;
  nextLabel?: string;
  notice?: string;
}) {
  return (
    <div className="ui-loot" data-boss-first={bossFirst || undefined}>
      <header>
        <VictoryStamp active={first || bossFirst} first={first}>{bossFirst && <RarityFrame rank="legendary" />}{bossFirst ? '首破' : first ? '首胜' : '破关'}</VictoryStamp>
        <div>
          {bossFirst && <em className="ui-loot-eyebrow">妖王秘匣已启</em>}
          <span className="ui-loot-floor">第 {floor} 层</span>
          <small>{time}</small>
        </div>
      </header>
      <div data-local-scroll className="ui-loot-scroll">
        {items.length ? (
          <LootGrid items={items} columns={Math.min(items.length, 4)} />
        ) : (
          <p>此战没有新增战利品</p>
        )}
        {children}
      </div>
      {smartAction && (
        <button type="button" className="ui-smart-cta" data-tower="smart-cta" onClick={smartAction.onClick}>
          <Sparkles size={15} aria-hidden="true" />
          <span>{smartAction.label}</span>
          {smartAction.badge && <em className="num-tabular">{smartAction.badge}</em>}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}
      {notice && <small>{notice}</small>}
      <div className="ui-bar">
        <ActionForgeButton tone="jade" onClick={home}>
          归山
        </ActionForgeButton>
        {next && (
          <ActionForgeButton tone="gem" data-tower="next" onClick={next}>
            {nextLabel}
          </ActionForgeButton>
        )}
      </div>
    </div>
  );
}

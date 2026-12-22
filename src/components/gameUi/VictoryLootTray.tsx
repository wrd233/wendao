import { useState, type ReactNode } from 'react';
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
  floor,
  time,
  items,
  children,
  home,
  next,
  nextLabel = '再登下层',
  notice,
}: {
  first: boolean;
  floor: number;
  time: ReactNode;
  items: LootSlot[];
  children?: ReactNode;
  home: () => void;
  next?: () => void;
  nextLabel?: string;
  notice?: string;
}) {
  return (
    <div className="ui-loot">
      <header>
        <strong className="ui-seal" data-first={first}>{first ? '首胜' : '破关'}</strong>
        <div>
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
      {notice && <small>{notice}</small>}
      <div className="ui-bar">
        <ActionForgeButton tone="jade" onClick={home}>
          归山
        </ActionForgeButton>
        {next && (
          <ActionForgeButton data-tower="next" onClick={next}>
            {nextLabel}
          </ActionForgeButton>
        )}
      </div>
    </div>
  );
}

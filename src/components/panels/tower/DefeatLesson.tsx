import { readLifetime } from '../../../engine/natalCraft/lifetime/core';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { useState } from 'react';
import { proveTowerRecovery } from '../../../engine/journeyGuidance/recovery';
import { useWorldStore } from '../../../store/worldStore';
import { Action } from '../../system';
import type { Stopped } from './towerRun';
import { ARTS } from './approach';

function review({ setup, result, defeat }: Stopped) {
  const s = useWorldStore.getState();
  const witness = defeat ?? null;
  const report = proveTowerRecovery(
    s,
    { witness, setup, result, saveEpoch: witness?.saveSession ?? -1 },
    { canStartBattle: true, detailed: true },
  );
  if (!report.inspection) return '战况或备药有变。先看塔前整备，再试原层。';
  const p = report.inspection.primary;
  if (!p) return '同敌推演中，试过的变招还没能取胜。可先回塔前调整，再试此层。';
  const body = p.action.kind === 'wear' && readLifetime(s).items.find((x) => x.id === p.action.id);
  const tip = {
    assist: '试试交给神识',
    guard: '留意白尖，临身时化解',
    form: '换用' + ARTS[p.plan.form].name,
    wear: body
      ? '试穿' +
        (body.name || RELIC_MAP[body.species].name) +
        ' · ' +
        (body.id.startsWith('old:') ? '旧藏' : body.id.replace(/^r(\d+)$/, '第 $1 印'))
      : '回塔前整备',
    enhance: '温养佩剑一重（先看花费）',
    retry: '沿用这身装备再试一次',
  }[p.action.kind];
  return '同敌推演曾取胜 · ' + tip + '。下一战仍看临场。';
}

export function DefeatLesson({ step }: { step: Stopped }) {
  const [hint, show] = useState<string>();
  return (
    <div style={{ color: 'var(--wd-jade)', fontSize: 'var(--wd-t2)' }}>
      {hint ? (
        <span role="status" data-review="">
          {hint}
        </span>
      ) : (
        <Action
          tone="secondary"
          size="compact"
          verb="回看此战"
          consequence="试找转机"
          onIntent={() => show(review(step))}
        />
      )}
    </div>
  );
}

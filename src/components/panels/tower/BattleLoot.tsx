import { BridgeView } from '../../BridgeView';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { getItemIdentity } from '../../../engine/itemCatalog';
import { compareLootLoadouts } from '../../../engine/loadoutPreview';
import { inkMedicine } from '../../../engine/towerFusion';
import { useWorldStore } from '../../../store/worldStore';
import { ItemMark } from '../../ItemMark';
import { JadePopover } from '../../gameUi';
import { SpotlightCoach } from '../../swordDeck/SpotlightCoach';
import { useSceneUi } from '../../layout/SceneUi';
import { patchOpening, useOpening } from '../../opening';
import { TrialReading, useTrial } from './Trial';
import type { Stopped, Rematch } from './towerRun';

const Encounter = lazy(() => import('../../relic/Encounter'));
function useFirstTry(floor: number) {
  const { tracking, guide, sheet } = useSceneUi();
  const { dismissed, gear } = useOpening();
  const first = useWorldStore(
    (s) => !s.reincarnationCount && !s.ascensionCount && !s.towerInk.gearPractice && s.bestTowerWave === 5 && s.realmIndex <= 2,
  );
  return floor === 5 && first && !sheet && !guide && tracking === 'main' && !dismissed && !gear?.retriedTower;
}
function skip() {
  patchOpening({ dismissed: true });
}
type Row = ReturnType<typeof compareLootLoadouts>['rows'][number];

function Trial({
  row,
  origin,
  floor,
  retry,
  close,
}: {
  row: Row;
  origin: string;
  floor: number;
  retry: (actual: Rematch) => void;
  close: () => void;
}) {
  const first = useFirstTry(floor);
  const dialog = useRef<HTMLDialogElement>(null);
  const [testing, test] = useState(false);
  const [answer, setAnswer] = useState('');
  const { id, preview } = row;
  const view = preview.status === 'ready' ? preview : null;
  const original = view?.displaced;
  const natal = useWorldStore((s) => s.natalWeaponId);
  const originalName =
    original === 'relic_wooden_sword' && natal !== original ? '青竹剑' : original && RELIC_MAP[original].name;
  useTrial(answer ? null : view);
  const pills = inkMedicine(useWorldStore.getState(), floor).spent.length;
  useEffect(() => {
    dialog.current?.showModal();
    patchOpening({ pendingConfirmation: true });
    return () => patchOpening({ pendingConfirmation: false });
  }, []);
  const showing = answer === '已换回' && original ? original : id;
  const title = showing === original && originalName ? originalName : RELIC_MAP[showing].name;
  return (
    <dialog
      className="trial-battle"
      ref={dialog}
      data-local-scroll
      data-choice={answer}
      onClose={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label="同层试装"
    >
      {first && (!testing || answer) && (
        <SpotlightCoach
          passive
          reveal=".echo-head,.echo-actions,.trial-battle > p,.trial-battle > small,.trial-battle > button,.trial-reading summary"
          step={answer ? 'again' : 'compare'}
          onSkip={skip}
          selector={answer ? '[data-trial=retry]' : '.trial-reading > div'}
          title={answer ? '再试这一层' : '一得一失'}
          hint={
            answer
              ? '用现在的装束再战。已领过的奖励不会重发。'
              : '先看得失，拿不准就试打一场。'
          }
        />
      )}
      <p>
        {answer || '尚未换装'} · {answer ? '再战第 ' + floor + ' 层' : origin}
      </p>
      <div className="echo-head">
        <ItemMark id={showing} name={title} size={testing && !answer ? 42 : 116} interactive />
        <h3>{title}</h3>
      </div>
      {view && !answer && !testing && <TrialReading view={view} />}
      {answer && <p>{answer === '已换上' ? '新装已生效' : '新物仍在行囊'} · 兵形不变</p>}
      {view && (
        <Suspense fallback="正在查验原物…">
          <Encounter
            species={id}
            slot={view.slot}
            floor={floor}
            answer={answer}
            decide={setAnswer}
            testing={testing}
            test={() => test(true)}
            originalName={originalName}
            pills={pills}
            retry={retry}
          />
        </Suspense>
      )}
      <button className="ink-action echo-exit" onClick={() => dialog.current?.close()}>
        回战果
      </button>
    </dialog>
  );
}

export function BattleLoot({ step, retry }: { step: Stopped; retry: (actual: Rematch) => void }) {
  const {
    leg: { receipt },
    setup: { floor },
  } = step;
  const first = useFirstTry(floor);
  const outfit = useWorldStore((s) => s.equippedBySlot);
  const choices = useMemo(() => {
    const state = useWorldStore.getState();
    const { form, stance, auto } = state.towerInk;
    return (
      receipt &&
      compareLootLoadouts(state, receipt, { floor, plan: { form, stance, auto }, saveEpoch: state.saveEpoch })
    );
  }, [receipt, floor, outfit]);
  const [selected, select] = useState<Row>();
  const recommended = choices?.recommended?.id;
  useEffect(() => {
    if (recommended) patchOpening({ acquiredRelicId: recommended });
  }, [receipt]);
  if (!receipt) return null;
  const gains = receipt.totals.filter((v) => v.delta > 0);
  const items = receipt.bouts.flatMap((b) =>
    b.receipt.collection.filter((v) => v.kind !== 'codex' && v.after),
  );
  function from(id:string) {
    const rows = receipt?.bouts.filter(b=>b.receipt.newRelicIds.includes(id));
    return rows?.length===1 ? '本次所得 · 第 '+rows[0].floor+' 层' : '来源未知';
  }
  return (
    <>
      {first && !selected && recommended && (
        <SpotlightCoach
          passive
          step="new-weapon"
          onSkip={skip}
          reveal=".trial-drops,.tf-kicker,.tf-result h3"
          title="新器入囊"
          selector="[data-try-relic][data-pick=true]"
          hint="点它看看换上后的得失。试穿时仍佩着原装。"
        />
      )}
      {choices?.rows.length ? (
        <div className="trial-drops">
          {choices.rows.map((row) => {
            const name = RELIC_MAP[row.id].name;
            return row.preview.action ? (
              <button
                key={row.id}
                data-try-relic={row.id}
                data-pick={recommended === row.id}
                onClick={() => select(row)}
              >
                <ItemMark id={row.id} size={72} />
                {name}
                <small>{from(row.id)}</small>
                <small>{recommended === row.id ? '比较一下 ›' : '看得失 ›'}</small>
              </button>
            ) : (
              <span key={row.id}>
                <ItemMark id={row.id} size={42} interactive />
                {name}
              </span>
            );
          })}
        </div>
      ) : null}
      {choices?.rows.length === 2 ? (
        <small>两件均已入袋</small>
      ) : (
        receipt.bouts.some(
          (b) => b.receipt.frontier.paidThroughAfter > b.receipt.frontier.paidThroughBefore,
        ) && <small>镇妖碑首通赏已入袋</small>
      )}
      {!!(gains.length || items.length) && (
        <div className="trial-gains">
          <JadePopover title="灵石与物品明细" trigger="灵石与物品明细">
            <div className="tf-gains">
              {receipt.bouts.map((b) => (
                <small
                  key={b.bout}
                  data-source-floor={b.floor}
                  data-frontier={b.wasFrontier}
                  data-wallet={JSON.stringify(
                    b.receipt.amounts.filter((a) => a.kind === 'herb' || a.id === 'spiritStones'),
                  )}
                >
                  第 {b.floor} 层 · {b.wasFrontier && b.won ? '首通' : '交锋'}{' '}
                  {b.receipt.amounts
                    .filter((a) => a.kind === 'herb' || a.id === 'spiritStones')
                    .map((a) => (getItemIdentity(a.kind, a.id)?.name ?? '') + ' +' + a.delta)
                    .join('　')}
                </small>
              ))}
              {[...gains, ...items].map(({ kind, id, ...rest }) => (
                <span key={kind + id}>
                  <ItemMark id={id} kind={kind} interactive />
                  {getItemIdentity(kind, id)?.name}
                  {'delta' in rest && ' +' + rest.delta}
                </span>
              ))}
            </div>
          </JadePopover>
        </div>
      )}
      <BridgeView q={{view:'after',floor}}/>
      <BridgeView q={{view:'coach',floor}}/>
      {selected && <Trial origin={from(selected.id)} row={selected} floor={floor} retry={retry} close={() => select(undefined)} />}
    </>
  );
}

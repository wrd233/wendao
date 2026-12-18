import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { getItemIdentity } from '../../../engine/itemCatalog';
import { compareLootLoadouts } from '../../../engine/loadoutPreview';
import { inkMedicine } from '../../../engine/towerFusion';
import { useWorldStore } from '../../../store/worldStore';
import { ItemMark } from '../../ItemMark';
import { SpotlightCoach } from '../../swordDeck/SpotlightCoach';
import { useSceneUi } from '../../layout/SceneUi';
import { patchOpening, useOpening } from '../../opening';
import { TrialReading, trialFor, useTrial } from './Trial';
import type { Stopped } from './towerRun';

const Encounter = lazy(() => import('../../relic/Encounter'));
function useFirstTry(floor: number) {
  const { tracking, guide, sheet } = useSceneUi();
  const { dismissed, gear } = useOpening();
  const first = useWorldStore(
    (s) => !s.reincarnationCount && !s.ascensionCount && s.bestTowerWave === 5 && s.realmIndex <= 2,
  );
  return floor === 5 && first && !sheet && !guide && tracking === 'main' && !dismissed && !gear?.retriedTower;
}
function skip() {
  patchOpening({ dismissed: true });
}
type Row = ReturnType<typeof compareLootLoadouts>['rows'][number];

function Trial({
  row,
  floor,
  retry,
  close,
}: {
  row: Row;
  floor: number;
  retry: () => void;
  close: () => void;
}) {
  const first = useFirstTry(floor);
  const dialog = useRef<HTMLDialogElement>(null);
  const [testing, test] = useState(false);
  const check = useRef<(() => boolean) | null>(null);
  const [stale, markStale] = useState(false);
  const [answer, setAnswer] = useState('');
  const { id, preview } = row;
  const view = preview.status === 'ready' ? preview : null;
  const original = view?.displaced;
  const natal = useWorldStore((s) => s.natalWeaponId);
  const originalName =
    original === 'relic_wooden_sword' && natal !== original ? '青竹剑' : original && RELIC_MAP[original].name;
  const undo = answer === '已换上' && original && view ? trialFor(original, view.slot, floor) : null;
  const { act, message } = useTrial(answer ? null : view);
  const equip = () => {
    if (testing && check.current && !check.current()) {
      markStale(true);
      test(false);
      return;
    }
    if (act('confirm')) setAnswer('已换上');
  };
  const restore = useTrial(undo, false);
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
      onClose={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label="同层试装"
    >
      {first && !testing && (
        <SpotlightCoach
          passive
          step={answer ? 'again' : 'compare'}
          onSkip={skip}
          selector={answer ? '[data-trial=retry]' : '.trial-reading > div'}
          title={answer ? '再试这一层' : '一得一失'}
          hint={
            answer
              ? '用现在的装束再战。已领过的奖励不会重发。'
              : '青色是所得，朱色是代价。换上或保留，都能再战。'
          }
        />
      )}
      <p>
        第 {floor} 层 · {answer || '试装，不会消耗原物'}
      </p>
      <ItemMark id={showing} name={title} size={96} interactive />
      <h3>{title}</h3>
      {view && !answer && (
        <>
          {original && <p>试替下{originalName}</p>}
          <TrialReading view={view} />
          {testing ? (
            <Suspense fallback="推演中…">
              <Encounter check={check} species={id} slot={view.slot} floor={floor} />
            </Suspense>
          ) : (
            <button
              className="ink-action"
              onClick={() => {
                markStale(false);
                test(true);
              }}
            >
              同敌试战
            </button>
          )}
          {stale && <p role="alert">开局有变，请重新试战。</p>}
          <button className="ink-primary" data-trial="equip" onClick={equip}>
            换上{RELIC_MAP[id].name}
          </button>
          <button
            className="ink-action"
            data-trial="keep"
            onClick={() => act('keep') && setAnswer('保留原装')}
          >
            保留原装
          </button>
        </>
      )}
      {answer && (
        <>
          <p>{answer === '已换上' ? '新装已生效' : '新物仍在行囊'} · 兵形不变</p>
          <button className="ink-primary" data-trial="retry" onClick={retry}>
            再战第 {floor} 层{pills ? ' · 用丹 ' + pills + ' 枚' : ''}
          </button>
          {undo?.action && original && (
            <button
              className="ink-action"
              data-trial="undo"
              onClick={() => restore.act('confirm', true) && setAnswer('已换回')}
            >
              换回{originalName}
            </button>
          )}
        </>
      )}
      {(message || restore.message) && <p role="alert">{message || restore.message}</p>}
      <button className="ink-action" onClick={() => dialog.current?.close()}>
        回战果
      </button>
    </dialog>
  );
}

export function BattleLoot({ step, retry }: { step: Stopped; retry: () => void }) {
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
  return (
    <>
      {first && !selected && recommended && (
        <SpotlightCoach
          passive
          step="new-weapon"
          onSkip={skip}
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
                <ItemMark id={row.id} size={52} />
                {name}
                <small>{recommended === row.id ? '试试新招 ›' : '看得失 ›'}</small>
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
        <details className="trial-gains">
          <summary>本段已入袋 · 查看明细</summary>
          <div className="tf-gains">
            {[...gains, ...items].map(({ kind, id, ...rest }) => (
              <span key={kind + id}>
                <ItemMark id={id} kind={kind} interactive />
                {getItemIdentity(kind, id)?.name}
                {'delta' in rest && ' +' + rest.delta}
              </span>
            ))}
          </div>
        </details>
      )}
      {selected && <Trial row={selected} floor={floor} retry={retry} close={() => select(undefined)} />}
    </>
  );
}

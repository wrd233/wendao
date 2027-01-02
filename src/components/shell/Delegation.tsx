import { useRef, useState } from 'react';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { WORLD_BOSS_MAP, type WorldBossId } from '../../data/playerLoopContract';
import { HERB_RESERVES, alchemyPrivileges, herbBill } from '../../engine/alchemyEngine';
import { canUseCaveBlueprint, planCaveRestoration } from '../../engine/caveBlueprint';
import type { DelegationQuote, DelegationRequest } from '../../engine/progressionEconomy/delegation';
import { readWorldBossState } from '../../engine/worldBossMetaEngine';
import { useWorldStore } from '../../store/worldStore';
import type { GameState } from '../../types/game';
import { exact } from './ResourceBook';
import { stoneBudget } from './wallet';
import { Action, JadeControl, OneLine, SilkScroll } from '../system';
import '../../styles/scenes/life.css';

const stopText = {
  stock: '药材不够，已停炉', reserve: '再投料会动用留草，已停炉', complete: '已到约定的炉数或存量',
  revoked: '已收回托付，已投的药不退', changed: '方子、火候或用料已变，请重新核对',
  offline: '这次只托了在线续炉，闭关已停', save: '未能保存，已停炉',
};
const materialNames: Record<string, string> = {
  guMortal: '凡阶仙蛊精粹', guImmortal: '仙阶仙蛊精粹', guVenerable: '尊阶仙蛊精粹',
  starJade: '尊者星陨玉', apertureMat: '仙窍灵材', sandCyan: '青星砂', sandViolet: '紫星砂',
};
const title = { warm: '文火续炉', cave: '照图补空位', boss: '批量扫荡' };
type Duty = { kind: 'warm' } | { kind: 'cave' } | { kind: 'boss'; bossId: WorldBossId };
const preview = (request: DelegationRequest) => ({ request, quote: useWorldStore.getState().previewDelegation(request) });

function defaults(duty: Duty): DelegationRequest {
  if (duty.kind === 'warm') return { kind: 'warm', batches: 1, reserve: 20, offline: false };
  if (duty.kind === 'cave') return { kind: 'cave', reserve: 100 };
  return { ...duty, count: 1 };
}

export function describeQuote(q: DelegationQuote) {
  if ('rows' in q) return PILL_MAP[q.order.recipeId].name + ' · 最多续 ' + q.order.remaining + ' 炉，每味留 ' +
    q.order.reserve + ' 株' + (q.order.offline ? '，闭关也续' : '，仅在线') +
    (q.order.target ? '，存到 ' + q.order.target + ' 枚就停' : '') + '。授权时不投药，每炉重查。';
  if (q.placements) return '补 ' + q.placements.length + ' 处，花 ' + exact(q.cost) + ' 灵石，至少留 ' +
    exact(q.request.reserve) + ' 灵石。' + q.conflicts + ' 处已占，原样保留。';
  const extras = Object.entries(q.materials).map(([key, n]) => String(n) + ' ' + materialNames[key]);
  return WORLD_BOSS_MAP[q.bossId].name + ' · 旧绩 ' + q.best + ' 管，按 90% 每令扫 ' + q.bars +
    ' 管。用 ' + q.count + ' 令，余 ' + q.left + ' 令。共得 ' + [q.crystals + ' 魂晶', q.essence + ' 器魄',
      ...extras, ...(q.immortalSource ? [q.immortalSource + ' 仙源'] : [])].join('、') + '。最高纪录与真杀不变。';
}

function rejected(s: GameState, r: DelegationRequest) {
  if (r.kind === 'boss') {
    const w = readWorldBossState(s);
    if (!w.records[r.bossId]?.bestBarsBroken) return '先亲自打破这位首领的血条，才可按旧绩扫荡。';
    if (!w.tickets) return '暂无讨伐令，等令恢复。';
    return '这回没扫。看看能否再讨这位旧敌，令还够不够。';
  }
  if (r.kind === 'cave') {
    if (!canUseCaveBlueprint(s) || !s.caveBlueprint) return '先在阵图铭心保存自己的阵图。';
    const p = planCaveRestoration(s);
    if (!p.missing) return p.conflicts ? p.conflicts + ' 处已占，原样保留。没有可补空位。' : '没有可补的空位。';
    if (p.placements.some(x => x.carriedWonder) && !r.useProof) return '这张图要用掉一次奇观实证。愿意用，再单独点选。';
    if (p.totalCost + r.reserve > s.spiritStones) return '整组需 ' + exact(p.totalCost) + ' 灵石，留石后不足，未补建。';
    return '再看看还剩多少灵石与空位，已种灵草和珍株不会移走。';
  }
  const k = s.alchemy, id = k.selectedRecipeId, recipe = PILL_MAP[id];
  if (k.batch) return '先等炉中丹成。';
  if (k.fireMode !== 'gentle' || s.spiritFire) return '请选文火并收起异火，压炉仍由你掌握。';
  if (recipe.battleOnly || recipe.hidden || k.signatures?.[id]) return '战备、秘方与题方只可亲炼。';
  if (!(k.gentleProof?.includes(id) ?? k.mastered?.[id] === 'gentle')) return '这方还没亲手用文火炼成。';
  const p = alchemyPrivileges(s);
  const row = herbBill(recipe, s.herbs, p.saveHerb, undefined, p.deepMaterials)
    .find(it => it.owned < it.need || it.left < r.reserve);
  if (row) return HERB_MAP[row.id].name + ' 现有 ' + row.owned + ' 株，须备 ' + row.need + ' 株，实用 ' +
    row.cost + ' 株，无法同时留足 ' + r.reserve + ' 株。';
  return '再看看续几炉、已有几枚、存够几枚停。还没投药。';
}

function QuoteRows({ quote, state, settled }: { quote: DelegationQuote; state: GameState; settled?: boolean }) {
  if ('rows' in quote) return (
    <div className="wd-duty-rows wd-num">
      <p style={{ margin: 0 }}>{settled ? '托付时同方存量' : '同方现存'} {quote.stored} 枚。每炉按下列用量复核。</p>
      {quote.rows.map(row => (
        <p key={row.id} style={{ margin: 0 }}>
          {HERB_MAP[row.id].name} · {settled ? '托付时有' : '有'} {row.owned} 株，须备 {row.need}，实用 {row.cost}，余 {row.left}
        </p>
      ))}
    </div>
  );
  if (!quote.placements) return null;
  const budget = stoneBudget(state);
  const after = state.spiritStones - (settled ? 0 : quote.cost);
  return (
    <div className="wd-duty-rows wd-num">
      <p style={{ margin: 0 }}>
        补后余 {exact(after)}。
        {budget && '距破境留石还差 ' + exact(Math.max(0, budget.price - after)) + ' 灵石。'}
      </p>
      <ul>
        {quote.placements.map(p => (
          <li key={p.row + '-' + p.col}>
            第 {p.row + 1} 行 {p.col + 1} 列 · {CAVE_BUILDING_MAP[p.buildingId].name}{p.carriedWonder && '（用一次实证）'}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Contract({ duty, origin, close }: { duty: Duty; origin: HTMLElement | null; close: () => void }) {
  const state = useWorldStore();
  const [{ request: r, quote }, set] = useState(() => preview(defaults(duty)));
  const [phase, setPhase] = useState<'review' | 'saving' | 'done' | 'failed'>('review');
  const [targetDraft, setTargetDraft] = useState(() => (r.kind === 'warm' && r.target ? String(r.target) : ''));
  const pending = useRef(false);
  const prefix = 'duty-' + (duty.kind === 'warm' ? 'alchemy' : duty.kind);
  const running = phase === 'saving';
  const done = phase === 'done';

  const change = (request: DelegationRequest) => {
    set(preview(request));
    setPhase('review');
  };

  async function confirm() {
    if (!quote || pending.current || phase !== 'review') return;
    pending.current = true;
    setPhase('saving');
    try {
      const live = useWorldStore.getState();
      const current = live.previewDelegation(r);
      const ok = JSON.stringify(current) === JSON.stringify(quote) && await live.confirmDelegation(quote);
      setPhase(ok ? 'done' : 'failed');
    } catch {
      setPhase('failed');
    } finally {
      pending.current = false;
    }
  }

  const bossTickets = r.kind === 'boss' ? readWorldBossState(state).tickets : 0;
  const caveNeedsProof = r.kind === 'cave' && planCaveRestoration(state).placements.some(p => p.carriedWonder);
  const eyebrow =
    r.kind === 'warm'
      ? `${PILL_MAP[state.alchemy.selectedRecipeId].name} · 只托亲炼过的文火熟方`
      : r.kind === 'cave'
        ? '只补本次空位，轮收另选，留养珍株不动'
        : `只扫这位旧敌 · 当前 ${bossTickets} 令`;

  return (
    <SilkScroll
      title={title[r.kind]}
      eyebrow={eyebrow}
      purpose="confirm"
      closePolicy={running ? 'locked' : 'dismissible'}
      origin={origin}
      onClose={running ? undefined : close}
      actions={
        done && quote ? (
          <Action tone="battle" size="compact" verb="收起" dataAttrs={{ 'data-duty-done': 'close' }} onIntent={close} />
        ) : (
          <>
            <Action
              tone="secondary"
              size="compact"
              verb="先不动"
              state={running ? 'disabled' : 'idle'}
              testId={prefix + '-cancel'}
              onIntent={close}
            />
            {phase === 'failed' && (
              <Action tone="secondary" size="compact" verb="再看花费" onIntent={() => change(r)} />
            )}
            <Action
              tone="battle"
              size="compact"
              verb={running ? '正在办' : r.kind === 'warm' ? '照此续炉' : r.kind === 'boss' ? '确认扫荡' : '确认补建'}
              state={running ? 'pending' : !quote || phase !== 'review' ? 'disabled' : 'idle'}
              testId={prefix + '-confirm'}
              onIntent={confirm}
            />
          </>
        )
      }
    >
      <section className="duty-paper wd-duty-paper" data-testid={prefix + '-preview'} data-eligible={quote ? 'yes' : 'no'}>
        {done && quote ? (
          <>
            <p role="status" className="wd-duty-quote" data-testid={prefix + '-result'}>
              {r.kind === 'warm' ? '已托付' : r.kind === 'boss' ? '已扫荡' : '已补建'} · {describeQuote(quote)}
            </p>
            <QuoteRows quote={quote} state={state} settled />
          </>
        ) : (
          <>
            <div className="wd-duty-fields" role="group" aria-label={title[r.kind]} aria-disabled={running || undefined}>
              {r.kind === 'warm' && (
                <>
                  <JadeControl
                    kind="step"
                    label="最多几炉"
                    unit="炉"
                    value={r.batches}
                    min={1}
                    max={50}
                    presets={[1, 3, 5, 10]}
                    disabled={running}
                    onDraft={(batches) => change({ ...r, batches })}
                  />
                  <JadeControl
                    kind="text"
                    label="存至几枚停（可空）"
                    placeholder="留空表示不设上限"
                    value={targetDraft}
                    disabled={running}
                    onDraft={(raw) => {
                      const digits = raw.replace(/[^\d]/g, '').slice(0, 5);
                      setTargetDraft(digits);
                      change({ ...r, target: digits === '' ? undefined : Math.max(1, Number(digits)) });
                    }}
                  />
                  <JadeControl
                    kind="single"
                    label="每味留草"
                    value={String(r.reserve)}
                    disabled={running}
                    options={HERB_RESERVES.map((n) => ({ value: String(n), label: `${n} 株` }))}
                    onDraft={(val) => change({ ...r, reserve: Number(val) })}
                  />
                  <JadeControl
                    kind="toggle"
                    label="闭关也可续炉"
                    onLabel="闭关也续"
                    offLabel="仅在线"
                    value={r.offline}
                    disabled={running}
                    onDraft={(offline) => change({ ...r, offline })}
                  />
                </>
              )}

              {r.kind === 'cave' && (
                <>
                  <JadeControl
                    kind="step"
                    label="至少留灵石"
                    unit="灵石"
                    value={r.reserve}
                    min={0}
                    max={Math.max(10_000, Math.floor(state.spiritStones))}
                    step={100}
                    presets={[0, 100, 500, 1000]}
                    disabled={running}
                    onDraft={(reserve) => change({ ...r, reserve })}
                  />
                  {caveNeedsProof && (
                    <JadeControl
                      kind="toggle"
                      label="同意使用一次奇观实证"
                      hint="默认不用，须本人单独点选"
                      onLabel="同意使用"
                      offLabel="暂不使用"
                      value={!!r.useProof}
                      disabled={running}
                      testId="duty-cave-proof"
                      onDraft={(useProof) => change({ ...r, useProof })}
                    />
                  )}
                </>
              )}

              {r.kind === 'boss' && (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  <JadeControl
                    kind="step"
                    label="使用讨伐令"
                    unit="令"
                    value={r.count === 'all' ? Math.max(1, bossTickets) : Math.max(1, r.count ?? 1)}
                    min={1}
                    max={Math.max(1, bossTickets)}
                    disabled={running || bossTickets < 1}
                    onDraft={(count) => change({ ...r, count })}
                  />
                  <div>
                    <Action
                      tone="secondary"
                      size="compact"
                      verb="全部"
                      pressed={r.count === 'all'}
                      state={running || bossTickets < 1 ? 'disabled' : 'idle'}
                      testId="duty-boss-all"
                      onIntent={() => change({ ...r, count: 'all' })}
                    />
                  </div>
                </div>
              )}
            </div>

            <p className="wd-duty-quote" data-testid={prefix + '-cost'}>
              {quote ? describeQuote(quote) : rejected(state, r)}
            </p>
            {quote && <QuoteRows quote={quote} state={state} />}
            {phase === 'failed' && (
              <OneLine kind="blocker" value="条件有变、别处正忙，或没能保存。再看一遍再定。" />
            )}
          </>
        )}
      </section>
    </SilkScroll>
  );
}

export function DutyButton({ duty, className, secondary = false }: {
  duty: Duty; className?: string; secondary?: boolean;
}) {
  const [open, show] = useState(false);
  const order = useWorldStore(s => duty.kind === 'warm' ? s.alchemy.order : undefined);
  const [failure, failed] = useState(false);
  const scope = useWorldStore(s => [s.saveEpoch, s.reincarnationCount, s.ascensionCount].join('/'));
  const [active, setActive] = useState(scope);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Action
        buttonRef={trigger}
        tone="secondary"
        size="compact"
        className={className ? `${className} duty-trigger` : 'duty-trigger'}
        verb={order ? '收回托付 · 余 ' + order.remaining + ' 炉' : title[duty.kind]}
        testId={secondary ? undefined : 'duty-' + (duty.kind === 'warm' ? 'alchemy' : duty.kind)}
        dataAttrs={{
          'data-kiln': order ? 'revoke' : undefined,
        }}
        onIntent={(e) => {
          if (order) {
            failed(!useWorldStore.getState().revokeWarmOrder());
            return;
          }
          failed(false);
          e.currentTarget.focus({ preventScroll: true });
          setActive(scope);
          show(true);
        }}
      />
      {failure && <span role="alert" className="wd-t1" style={{ color: 'var(--wd-loss)' }}>收回未保存，请重试。</span>}
      {open && active === scope && (
        <Contract
          duty={duty}
          origin={trigger.current}
          close={() => {
            show(false);
            queueMicrotask(() => trigger.current?.focus({ preventScroll: true }));
          }}
        />
      )}
    </>
  );
}

export function WarmOrder({ secondary = false }: { secondary?: boolean }) {
  const { order, stopped } = useWorldStore(s => s.alchemy);
  return (
    <>
      <DutyButton duty={{ kind: 'warm' }} secondary={secondary} />
      {secondary && stopped && <p role="status" className="wd-t2" style={{ margin: 0 }}>{stopText[stopped]}</p>}
      {secondary && order && (
        <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
          {PILL_MAP[order.recipeId].name} · 每味留 {order.reserve} 株 · {order.offline ? '闭关可续' : '仅在线'}。收回后不再投料，已投不退。
        </p>
      )}
    </>
  );
}

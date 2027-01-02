import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { InkDialog } from '../modals/InkDialog';
import { exact } from './ResourceBook';
import { stoneBudget } from './wallet';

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
  if ('rows' in quote) return <>
    <p>{settled ? '托付时同方存量' : '同方现存'} {quote.stored} 枚。每炉按下列用量复核。</p>
    {quote.rows.map(row => <p key={row.id}>{HERB_MAP[row.id].name} · {settled ? '托付时有' : '有'} {row.owned} 株，须备 {row.need}，实用 {row.cost}，余 {row.left}</p>)}
  </>;
  if (!quote.placements) return null;
  const budget = stoneBudget(state);
  const after = state.spiritStones - (settled ? 0 : quote.cost);
  return <>
    <p>补后余 {exact(after)}。
      {budget && '距破境留石还差 ' + exact(Math.max(0, budget.price - after)) + ' 灵石。'}</p>
    <ul>{quote.placements.map(p => <li key={p.row + '-' + p.col}>
      第 {p.row + 1} 行 {p.col + 1} 列 · {CAVE_BUILDING_MAP[p.buildingId].name}{p.carriedWonder && '（用一次实证）'}
    </li>)}</ul>
  </>;
}

function Contract({ duty, close }: { duty: Duty; close: () => void }) {
  const state = useWorldStore();
  const [{ request: r, quote }, set] = useState(() => preview(defaults(duty)));
  const [phase, setPhase] = useState<'review' | 'saving' | 'done' | 'failed'>('review');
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
  return createPortal(<InkDialog title={title[r.kind]} onClose={running ? undefined : close}>
    <section className="duty-paper" data-testid={prefix + '-preview'} data-eligible={quote ? 'yes' : 'no'}>
      {done && quote ? <>
        <p role="status" data-testid={prefix + '-result'}>{r.kind === 'warm' ? '已托付' : r.kind === 'boss' ? '已扫荡' : '已补建'} · {describeQuote(quote)}</p>
        <QuoteRows quote={quote} state={state} settled />
        <button type="button" className="ink-primary" onClick={close}>收起</button>
      </> : <>
        <fieldset disabled={running}>
          {r.kind === 'warm' && <>
            <legend>{PILL_MAP[state.alchemy.selectedRecipeId].name} · 只托亲炼过的文火熟方</legend>
            <label>最多几炉<input type="number" min={1} value={r.batches || ''} onChange={e => change({ ...r, batches: Number(e.target.value) })} /></label>
            <label>存至几枚停（可空）<input type="number" min={1} value={r.target ?? ''} onChange={e =>
              change({ ...r, target: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
            <div role="group" aria-label="每味留草">每味留草 {HERB_RESERVES.map(n =>
              <button type="button" key={n} aria-pressed={r.reserve === n} onClick={() => change({ ...r, reserve: n })}>{n}</button>)}</div>
            <label><input type="checkbox" checked={r.offline} onChange={e => change({ ...r, offline: e.target.checked })} />闭关也可续炉</label>
          </>}
          {r.kind === 'cave' && <>
            <legend>只补本次空位，轮收另选，留养珍株不动</legend>
            <label>至少留灵石<input type="number" min={0} value={r.reserve} onChange={e => change({ ...r, reserve: Number(e.target.value) })} /></label>
            {planCaveRestoration(state).placements.some(p => p.carriedWonder) &&
              <label><input type="checkbox" checked={!!r.useProof} onChange={e => change({ ...r, useProof: e.target.checked })} />同意使用一次奇观实证</label>}
          </>}
          {r.kind === 'boss' && <>
            <legend>只扫这位旧敌 · 当前 {readWorldBossState(state).tickets} 令</legend>
            <label>使用讨伐令<input type="number" min={1} value={r.count === 'all' ? readWorldBossState(state).tickets : r.count || ''}
              onChange={e => change({ ...r, count: Number(e.target.value) })} /></label>
            <button type="button" aria-pressed={r.count === 'all'} onClick={() => change({ ...r, count: 'all' })}>全部</button>
          </>}
        </fieldset>
        <p data-testid={prefix + '-cost'}>{quote ? describeQuote(quote) : rejected(state, r)}</p>
        {quote && <QuoteRows quote={quote} state={state} />}
        {phase === 'failed' && <p role="alert">条件有变、别处正忙，或没能保存。再看一遍再定。</p>}
        <div className="sheet-actions">
          <button type="button" className="ink-action" data-testid={prefix + '-cancel'} disabled={running} onClick={close}>先不动</button>
          {phase === 'failed' && <button type="button" className="ink-action" onClick={() => change(r)}>再看花费</button>}
          <button type="button" className="ink-primary" data-testid={prefix + '-confirm'} disabled={!quote || phase !== 'review'} onClick={confirm}>
            {running ? '正在办' : r.kind === 'warm' ? '照此续炉' : r.kind === 'boss' ? '确认扫荡' : '确认补建'}
          </button>
        </div>
      </>}
    </section>
  </InkDialog>, document.body);
}

export function DutyButton({ duty, className = 'ink-action', secondary = false }: {
  duty: Duty; className?: string; secondary?: boolean;
}) {
  const [open, show] = useState(false);
  const order = useWorldStore(s => duty.kind === 'warm' ? s.alchemy.order : undefined);
  const [failure, failed] = useState(false);
  const scope = useWorldStore(s => [s.saveEpoch, s.reincarnationCount, s.ascensionCount].join('/'));
  const [active, setActive] = useState(scope);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button type="button" ref={trigger} aria-haspopup={order ? undefined : 'dialog'} data-kiln={order ? 'revoke' : undefined} className={className + ' duty-trigger'}
      data-testid={secondary ? undefined : 'duty-' + (duty.kind === 'warm' ? 'alchemy' : duty.kind)}
      onClick={e => {
        if (order) return failed(!useWorldStore.getState().revokeWarmOrder());
        failed(false);
        e.currentTarget.focus({ preventScroll: true }); setActive(scope); show(true);
      }}>
      {order ? '收回托付 · 余 ' + order.remaining + ' 炉' : title[duty.kind]}
    </button>
    {failure && <span role="alert">收回未保存，请重试。</span>}
    {open && active === scope && <Contract duty={duty} close={() => {
      show(false);
      queueMicrotask(() => trigger.current?.focus({ preventScroll: true }));
    }} />}
  </>;
}

export function WarmOrder({ secondary = false }: { secondary?: boolean }) {
  const { order, stopped } = useWorldStore(s => s.alchemy);
  return <>
    <DutyButton duty={{ kind: 'warm' }} secondary={secondary} className={secondary ? 'ink-action' : 'kiln-stamp'} />
    {secondary && stopped && <p role="status">{stopText[stopped]}</p>}
    {secondary && order && <p>{PILL_MAP[order.recipeId].name} · 每味留 {order.reserve} 株 · {order.offline ? '闭关可续' : '仅在线'}。收回后不再投料，已投不退。</p>}
  </>;
}

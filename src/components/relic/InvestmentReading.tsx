import { useRef, useState } from 'react';
import { toGrandStageRef } from '../../data/grandTowerContract';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { readInvestment } from '../../engine/progressionEconomy/investment';
import { commitOriginalAction23, previewOriginalAction23 } from '../../store/natalCraft';
import { useWorldStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { stoneBudget } from '../shell/wallet';
import { Action, JadeLedger, OneLine } from '../system';
import '../../styles/scenes/armory.css';

const reasons: Record<string, string> = {
  AUTO_ONLY: '当前为手动出招，仅能估算自动出招的阵容。',
  UNSUPPORTED_MODE: '当前出阵方式不支持同关比较。',
  GRAND_ONLY: '仅能估算六百关的阵容。',
  INVALID_FLOOR: '请回塔前确认要挑战的关卡。',
};

const pct = (gain: number) => (gain > 0 ? '+' : '') + (gain * 100).toFixed(2) + '%';

function SymmetricalBar({ gain }: { gain: number }) {
  const widthPct = Math.min(50, Math.abs(gain) * 100);
  const sign = gain > 0 ? 'pos' : gain < 0 ? 'neg' : 'zero';
  return (
    <div className="wd-invest-bar-track" aria-hidden="true">
      <span className="wd-invest-bar-zero" />
      {sign !== 'zero' && (
        <span
          className="wd-invest-bar-fill"
          data-sign={sign}
          style={{ width: `${Math.max(4, widthPct)}%` }}
        />
      )}
    </div>
  );
}

function Reading({ floor, onClose }: { floor?: number; onClose: () => void }) {
  const refresh = () => readInvestment(useWorldStore.getState(), floor);
  const [quote, setQuote] = useState(refresh);
  const [target, setTarget] = useState<number>();
  const [message, setMessage] = useState('');
  const stones = useWorldStore(s => s.spiritStones);

  function buy(row: Extract<NonNullable<typeof quote>['choices'][number], { ok: true }>) {
    if (floor !== undefined) return;
    const live = useWorldStore.getState();
    const book = readLifetime(live);
    const sameWeapon = row.command.objectId === book.slots.weapon;
    const current = refresh();
    const offer = current?.choices.find((x) => x.to === row.to);
    if (
      !sameWeapon ||
      !offer?.ok ||
      offer.command.objectId !== row.command.objectId ||
      offer.cost !== row.cost ||
      current?.cap !== quote?.cap ||
      offer.intrinsic !== row.intrinsic ||
      JSON.stringify(offer.combatQuote) !== JSON.stringify(row.combatQuote) ||
      offer.attained !== row.attained ||
      quote?.from !== current?.from ||
      quote?.floor !== current?.floor ||
      offer.delay !== row.delay
    ) {
      setMessage('兵器、关口或花费有变。再看一眼要用多少灵石。');
      setQuote(current);
      return;
    }
    const ticket = previewOriginalAction23({ type: 'growth', action: offer.command });
    const result = ticket.ok && commitOriginalAction23(ticket.ticket, { deliberate: true });
    setMessage(
      result && result.ok && !result.duplicate
        ? `已至 ${row.attained} 级 · 实用 ${result.receipt!.cost.stones.toLocaleString('zh-CN')} 灵石`
        : '本次未耗灵石，请检查兵器状态。',
    );
    setTarget(undefined);
    setQuote(refresh());
  }

  if (!quote) {
    return (
      <div className="wd-invest-panel" data-investment="">
        <p className="wd-t2">只推演凡界下一道新关的出阵主兵。回到塔前整备后可再看。</p>
      </div>
    );
  }

  const liveState = useWorldStore.getState();
  const budget = stoneBudget(liveState);
  const selected =
    target ??
    quote.choices.find((q) => q.ok && q.to === quote.next)?.to ??
    quote.choices.filter((q) => q.ok).at(-1)?.to ??
    quote.choices[0]?.to;
  const activeChoice = quote.choices.find((q) => q.to === selected);

  return (
    <div className="wd-invest-panel wd-num" data-investment="">
      {message && <OneLine kind="risk" value={message} />}

      <p className="wd-t2">
        <strong>
          {toGrandStageRef(quote.floor).label} · 当前阵容 · 主兵 {quote.from} 级
        </strong>
      </p>

      <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
        {quote.wait === null
          ? '还有别的条件没齐，或往后收的灵石会变。眼下算不准何时破境。'
          : quote.wait === 0
            ? '现在就能冲关。'
            : `先不花灵石，闭关约 ${quote.wait} 分钟可冲关。`}
      </p>

      {quote.choices.length === 0 ? (
        <p className="wd-t2">本段淬锋已满，先查看星级与境界上限。</p>
      ) : (
        <div className="wd-invest-tiers" role="group" aria-label="目标等级">
          {quote.choices.map((q) => (
            <Action
              key={q.to}
              tone="secondary"
              size="compact"
              verb={`${q.to} 级`}
              pressed={q.to === selected}
              testId={'investment-level-' + q.to}
              onIntent={() => { setQuote(refresh()); setTarget(q.to); setMessage(''); }}
            />
          ))}
        </div>
      )}

      {activeChoice && (
        <section style={{ display: 'grid', gap: 'var(--wd-space-8)' }} aria-label="所选档位推演">
          <strong className="wd-t3">
            {activeChoice.ok
              ? `当前 ${quote.from} 级 → 实达 ${activeChoice.attained} 级`
              : `目标 ${activeChoice.to} 级`}
          </strong>

          {activeChoice.ok ? (
            <>
              <div className="wd-t2" style={{ display: 'grid', gap: '4px' }}>
                <p>
                  需 {activeChoice.cost.toLocaleString('zh-CN')} 灵石
                  {' · '}用后还剩 {Math.max(0, stones - activeChoice.cost).toLocaleString('zh-CN')} 灵石
                  {budget && budget.price > 0
                    ? ` · 破境留石 ${budget.held.toLocaleString('zh-CN')}`
                    : ''}
                </p>
                {budget && budget.price > 0 && stones - activeChoice.cost < budget.price && (
                  <p style={{ color: 'var(--wd-loss)' }}>
                    动用后，破境前还需再补{' '}
                    {(budget.price - Math.max(0, stones - activeChoice.cost)).toLocaleString('zh-CN')} 灵石。
                  </p>
                )}
                <p style={{ color: 'var(--wd-quiet)' }}>
                  {activeChoice.priceMinutes !== null ? `约合 ${activeChoice.priceMinutes} 分钟挂机` : '攒石时长待定'}
                  {activeChoice.delay !== null
                    ? activeChoice.delay === 0
                      ? ' · 不推迟冲关'
                      : ` · 冲关约晚 ${activeChoice.delay} 分钟`
                    : ' · 冲关会晚多久尚不确定'}
                </p>
              </div>

              {activeChoice.combatQuote.available ? (
                <div className="wd-invest-metrics">
                  <div className="wd-invest-metric-card">
                    <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>本关估计每秒伤害</span>
                    <strong
                      className="wd-t3"
                      style={{
                        color:
                          activeChoice.combatQuote.targetDpsGain > 0
                            ? 'var(--wd-gain)'
                            : activeChoice.combatQuote.targetDpsGain < 0
                              ? 'var(--wd-loss)'
                              : 'var(--wd-ink)',
                      }}
                    >
                      {pct(activeChoice.combatQuote.targetDpsGain)}
                    </strong>
                    <SymmetricalBar gain={activeChoice.combatQuote.targetDpsGain} />
                  </div>
                  <div className="wd-invest-metric-card">
                    <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>· 本关预计能承受的伤害</span>
                    <strong
                      className="wd-t3"
                      style={{
                        color:
                          activeChoice.combatQuote.targetEhpGain > 0
                            ? 'var(--wd-gain)'
                            : activeChoice.combatQuote.targetEhpGain < 0
                              ? 'var(--wd-loss)'
                              : 'var(--wd-ink)',
                      }}
                    >
                      {pct(activeChoice.combatQuote.targetEhpGain)}
                    </strong>
                    <SymmetricalBar gain={activeChoice.combatQuote.targetEhpGain} />
                  </div>
                </div>
              ) : (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                  暂不能估算本关战斗。{reasons[activeChoice.combatQuote.reason] ?? '本关缺少同阵对照。'}
                </p>
              )}

              <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                主兵本体变化 {pct(activeChoice.intrinsic)}
              </p>

              {floor === undefined ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)', paddingTop: 'var(--wd-space-4)' }}>
                  <Action tone="secondary" size="compact" verb="保留原状" onIntent={onClose} />
                  <Action
                    tone="battle"
                    size="compact"
                    verb={`升至 ${activeChoice.attained} 级`}
                    price={`用 ${activeChoice.cost.toLocaleString('zh-CN')} 灵石`}
                    onIntent={() => buy(activeChoice)}
                  />
                </div>
              ) : (
                <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                  战报来路只作比较，需淬锋请回藏剑阁亲手决定。
                </p>
              )}
            </>
          ) : (
            <p className="wd-t2" style={{ color: 'var(--wd-loss)' }}>
              {activeChoice.shortfall
                ? `按逐级花费还差 ${activeChoice.shortfall.toLocaleString('zh-CN')} 灵石。免费跳级可省下部分花费。`
                : '当前无法淬锋，请先检查兵器状态。'}
            </p>
          )}
        </section>
      )}

      <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
        若提前一小时过这关，可多得约 {formatNumber(quote.extraPerHour)} 灵石。两条路线追平后不再多算。
      </p>
      <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
        推演按此关与此阵容，实战还看道压与招式。合卷重开可再看一遍。
      </p>
    </div>
  );
}

export function InvestmentReading({ floor }: { floor?: number }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <span data-ui="v16" style={{ display: 'inline-flex' }}>
      <Action
        buttonRef={triggerRef}
        tone="secondary"
        size="compact"
        verb="锋芒推演"
        ariaLabel="打开锋芒推演比较档位"
        testId="investment-open"
        dataAttrs={{ 'data-guide': 'read-weapon-quote', 'aria-haspopup': 'dialog' }}
        onIntent={() => setOpen(true)}
      />
      {open && (
        <JadeLedger
          mode="dialog"
          subject="锋芒推演"
          origin={triggerRef.current}
          onClose={() => setOpen(false)}
          footer={<Action tone="secondary" size="compact" verb="收起" onIntent={() => setOpen(false)} />}
        >
          <Reading floor={floor} onClose={() => setOpen(false)} />
        </JadeLedger>
      )}
    </span>
  );
}

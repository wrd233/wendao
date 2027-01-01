import './investment.css'
import { useState } from 'react'
import { toGrandStageRef } from '../../data/grandTowerContract'
import { readInvestment } from '../../engine/progressionEconomy/investment'
import { useWorldStore } from '../../store/worldStore'
import { readLifetime } from '../../engine/natalCraft/lifetime/core'
import { previewOriginalAction23, commitOriginalAction23 } from '../../store/natalCraft'
import { JadeCard } from '../gameUi/JadePopover'
import { formatNumber } from '../../utils/format'

const reasons: Record<string, string> = {
  AUTO_ONLY: '当前为手动出招，仅能估算自动出招的阵容。',
  UNSUPPORTED_MODE: '当前出阵方式不支持同关比较。',
  GRAND_ONLY: '仅能估算六百关的阵容。',
  INVALID_FLOOR: '请回塔前确认要挑战的关卡。',
}
const pct = (gain: number) => (gain > 0 ? '+' : '') + (gain * 100).toFixed(2) + '%'
function Reading({ floor }: { floor?: number }) {
  const refresh = () => readInvestment(useWorldStore.getState(), floor)
  const [quote, setQuote] = useState(refresh)
  const [target, setTarget] = useState<number>()
  const [message, setMessage] = useState('')
  function buy(row: Extract<NonNullable<typeof quote>['choices'][number], { ok: true }>) {
    const live = useWorldStore.getState()
    const book = readLifetime(live)
    const sameWeapon = row.command.objectId === book.slots.weapon
    const current = refresh()
    const offer = current?.choices.find((x) => x.to === row.to)
    if (
      !sameWeapon ||
      !offer?.ok ||
      offer.cost !== row.cost ||
      offer.attained !== row.attained ||
      quote?.from !== current?.from ||
      quote?.floor !== current?.floor ||
      offer.delay !== row.delay
    ) {
      setMessage('兵器、关位或花费已变，请核对新价格。')
      setQuote(current)
      return
    }
    const ticket = previewOriginalAction23({ type: 'growth', action: row.command })
    const result = ticket.ok && commitOriginalAction23(ticket.ticket, { deliberate: true })
    setMessage(
      result && result.ok && !result.duplicate
        ? '已至 ' + row.attained + ' 级 · 实付 ' + result.receipt!.cost.stones.toLocaleString('zh-CN') + ' 灵石'
        : '本次未扣款，请检查兵器状态。',
    )
    setTarget(undefined)
    setQuote(refresh())
  }
  if (!quote) return <p>只试算凡界下一道新关的出阵主兵。回到备战后可再看。</p>
  const selected =
    target ??
    quote.choices.find((q) => q.ok && q.to === quote.next)?.to ??
    quote.choices.filter((q) => q.ok).at(-1)?.to ??
    quote.choices[0]?.to
  return (
    <div className="growth-reading num-tabular" data-investment="">
      {message && <div role="status">{message}</div>}
      <strong>
        {toGrandStageRef(quote.floor).label} · 当前阵容 · 主兵 {quote.from} 级
      </strong>
      <p>
        {quote.wait === null
          ? '仍有其他门槛或产出会变，暂不估算破境时间。'
          : quote.wait === 0
            ? '现在就能冲关。'
            : '先不花灵石，闭关约 ' + quote.wait + ' 分钟可冲关。'}
      </p>
      {quote.choices.length === 0 && <p>本段淬锋已满，先查看星级与境界上限。</p>}
      {!!quote.choices.length && (
        <div className="growth-choices" role="group" aria-label="目标等级">
          {quote.choices.map((q) => (
            <button type="button" key={q.to} data-testid={'investment-level-' + q.to} aria-pressed={q.to === selected} onClick={() => setTarget(q.to)}>
              {q.to} 级
            </button>
          ))}
        </div>
      )}
      {quote.choices
        .filter((q) => q.to === selected)
        .map((q) => (
          <section key={q.to}>
            <strong>{q.ok ? '淬锋至 ' + q.attained + ' 级' : '目标 ' + q.to + ' 级'}</strong>
            {q.ok ? (
              <>
                <p>
                  {q.cost.toLocaleString('zh-CN')} 灵石
                  {q.priceMinutes !== null && ' · 约合 ' + q.priceMinutes + ' 分钟挂机'}
                  {q.delay !== null && (q.delay === 0 ? ' · 不推迟冲关' : ' · 冲关约晚 ' + q.delay + ' 分钟')}
                </p>
                <p>
                  主兵伤害变化 {pct(q.intrinsic)}
                  {q.combatQuote.available ? (
                    <>
                      {' '}
                      · 本关估计每秒伤害 <b>{pct(q.combatQuote.targetDpsGain)}</b> · 折合承伤能力{' '}
                      {pct(q.combatQuote.targetEhpGain)}
                    </>
                  ) : (
                    ' · 暂不能估算本关战斗。' + (reasons[q.combatQuote.reason] ?? '本关缺少同阵对照。')
                  )}
                </p>
                {!floor && (
                  <button type="button" className="ink-action" onClick={() => buy(q)}>
                    花 {q.cost.toLocaleString('zh-CN')} 灵石升至 {q.attained} 级
                  </button>
                )}
              </>
            ) : (
              <p>
                {q.shortfall
                  ? '按逐级付费还差 ' + q.shortfall.toLocaleString('zh-CN') + ' 灵石。免费跳级可省下部分花费。'
                  : '当前无法淬锋，请先检查兵器状态。'}
              </p>
            )}
          </section>
        ))}
      <p>若提前一小时过这关，可多得约 {formatNumber(quote.extraPerHour)} 灵石。两条路线追平后不再多算。</p>
      <small>估算按此关与此阵容，实战还看道压与招式。合卷重开可刷新。</small>
    </div>
  )
}

export function InvestmentReading({ floor }: { floor?: number }) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className="ui-info investment-trigger" aria-haspopup="dialog"
      data-testid="investment-open" data-guide="read-weapon-quote"
      onClick={e => { e.currentTarget.focus({ preventScroll: true }); setOpen(true) }}>淬锋试算</button>
    {open && <JadeCard title="淬锋试算" onClose={() => setOpen(false)}>
      <Reading floor={floor} />
    </JadeCard>}
  </>
}

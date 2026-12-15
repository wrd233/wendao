import { useState } from 'react'
import { Circle, Gem, Orbit, ScrollText, Sword, Swords } from 'lucide-react'
import {
  abyssLayer, guardianAt, GUARDIAN_RESPONSES, TALENTS, talentCost,
  previewAscension, previewReturn, type Inheritance, type Talent,
} from '../../../game/heaven'
import { Sheet, Vista } from './Ornament'
import { number } from './Trial'
import type { PageProps } from './useHeaven'

const choices = [
  { id: '空行', key: 'none', Icon: Circle, name: '空行' },
  { id: '空核', key: 'core', Icon: Orbit, name: '二代空核' },
  { id: '铭器', key: 'item', Icon: Sword, name: '归云铭器' },
] as const
type Life = PageProps['view']['ascension']

function Purse({ s }: { s: Life }) {
  return <dl className="h15-line"><div><dt>灵气</dt><dd>{number(s.qi)}</dd></div>
    <div><dt>神识</dt><dd>{number(s.spirit)}</dd></div>
    <div><dt>灵石</dt><dd>{number(s.stones)}</dd></div></dl>
}

export function Gate({ view, locked, run, go }: PageProps) {
  const { ascension: s, trial } = view
  const [choice, choose] = useState<Inheritance | null>(null)
  const [review, show] = useState(false)
  if (s.plane === '上界') return <>
    <Vista tag="登临" title="太初真仙" caption="此身已过天门。旧业留在人间，所悟随你而来。" />
    <section className="h15-desk">
      <div className="h15-heading"><div><small>纪元 {s.epoch} · 第 {s.life} 世</small>
        <h2>登临纸</h2></div><b>仙源 {s.source}</b></div>
      <Purse s={s}/>
      <div className="h15-story">
        <h3>随行 · {s.heritage}</h3>
        {s.mapped && <p>原 {s.mapped.originalGeneration} 代核，外显一代。产气 {s.mapped.qi}、聚识 {s.mapped.spirit}、养器 {s.mapped.forge}。</p>}
        <p>凡间前沿已封存，兵解仍为 {s.rebirths} 次。过门只结新证，不会因重读再发。</p>
      </div>
      {!s.read ? <button className="h15-gold" data-action="read-result" disabled={locked}
        onClick={async () => { if (await run({ type: 'read' })) go('abyss') }}>看混沌深渊</button>
        : <button data-action="to-abyss" onClick={() => go('abyss')}>返回上界深渊</button>}
    </section>
  </>
  const ready = trial?.status === 'ready'
  const offer = choice && previewAscension(s, choice)
  return <>
    <Vista tag={ready ? '待定' : '留世'} title="天门将启" caption="一份传承。此去，哪一件随你同行？" />
    <section className="h15-desk" aria-label="传承去向">
      <div className="h15-heading"><div><small>三择一 · 尚未交割</small><h2>纪元传承</h2></div>
        {offer && <b>仙源 +{offer.gain}</b>}</div>
      <div className="h15-choices">
        {choices.map(({ id, key, Icon, name }) =>
          <button key={id} data-action={'heir-' + key} aria-pressed={choice === id}
            onClick={() => choose(id)}><Icon/><span>{name}</span></button>)}
      </div>
      <div className="h15-story">
        <h3>随行 · {choice ?? '待选'}</h3>
        {!choice ? <p>在囊空核与有铭的玄天真器最多带一件，也可明选空行。</p>
          : offer?.mapped ? <p>原 {offer.mapped.originalGeneration} 代，外显一代。产气 {s.core.qi} → {offer.mapped.qi}，聚识 {s.core.spirit} → {offer.mapped.spirit}，养器 {s.core.forge} → {offer.mapped.forge}。</p>
          : choice === '铭器' ? <p>归云真器保留原铭、题名和来历。二代核留在原地。</p>
          : <p>核与归云均留世。空行不抹去已经发生的真胜。</p>}
        <p>候潮已赠清玄，不在行囊。其余财物按原约留世。</p>
        {offer?.blocked.length ? <p className="h15-warn">{offer.blocked.join('；')}</p> : null}
      </div>
      {ready ? <button data-action="preview-gate" className="h15-gold"
        disabled={!offer || !!offer.blocked.length || locked} onClick={() => show(true)}>预览交割</button>
        : <button data-action="to-thunder" onClick={() => go('thunder')}>尚需渡劫，回九霄</button>}
    </section>
    {review && choice && offer && <Sheet title="最后核对 · 天门交割" close={() => show(false)}>
      <dl>
        <div><dt>随行</dt><dd>{choice}，仅此一份</dd></div>
        <div><dt>留世</dt><dd>旧业及 {number(s.stones)} 石</dd></div>
        <div><dt>转化</dt><dd>{s.dust} 星尘得道韵 +{offer.daoGain}，散去 {offer.dustScattered}</dd></div>
        <div><dt>登临</dt><dd>纪元 +1，仙源 +{offer.gain}</dd></div>
      </dl>
      <p>仙源明细：首登 {offer.first}、真胜 {offer.domains}、实核 {offer.core}、已悟之律 {offer.laws}。</p>
      <p>换太初真仙新身，得 42,000,000 气、9,500 识、30,000 石。旧身封存，兵解不增。确认后不可撤销。</p>
      <div className="h15-pair">
        <button data-action="cancel-gate" onClick={() => show(false)}>取消留世</button>
        <button className="h15-gold" data-action="confirm-gate" disabled={locked} onClick={() => {
          show(false); void run({ type: 'ascend', inheritance: choice })
        }}>确认登临</button>
      </div>
    </Sheet>}
  </>
}

const gifts: readonly Talent[] = ['返照', '四象', '种庭', '仙藏', '推演', '道体']
const rankName = (rank: number) => rank === 0 ? '太初真仙' : guardianAt(rank - 1)?.rankName

function Mirror({ s, close, locked, run }: Pick<PageProps, 'locked' | 'run'> & { s: Life; close: () => void }) {
  const [carryStones, take] = useState(0)
  const [keep, keepItem] = useState(false)
  const candidate = s.archive.at(-1)?.subject ?? null
  const carryItem = keep ? candidate : null
  const offer = previewReturn(s, carryStones, carryItem)
  return <Sheet title="因果镜 · 重入凡尘" close={close}>
    <dl>
      <div><dt>下一世</dt><dd>第 {s.life + 1} 世，纪元仍为 {s.epoch}</dd></div>
      <div><dt>新得道果</dt><dd>+{offer.gain}（阶差 {offer.rank}，深度 {offer.depth}）</dd></div>
      <div><dt>保留</dt><dd>{rankName(s.rank)} · 历世 {s.peak} 层 · 余 {s.source} 源</dd></div>
    </dl>
    <div className="h15-options" role="group" aria-label="回凡主格只选一项">
      <button data-action="carry-none" aria-pressed={!carryStones && !keep} onClick={() => { take(0); keepItem(false) }}>空行</button>
      <button data-action="carry-max" disabled={!offer.maxStones} aria-pressed={carryStones > 0}
        onClick={() => { take(offer.maxStones); keepItem(false) }}>携 {number(offer.maxStones)} 石</button>
      {candidate && <button data-action="carry-item" aria-pressed={keep}
        onClick={() => { take(0); keepItem(true) }}>{candidate.slice(5)}</button>}
    </div>
    <p>新身炼气，20 气、10 识、{number(75 + carryStones)} 石。余 {number(s.stones - carryStones)} 石留业。仙源不重发，上界攻击不带入凡塔。</p>
    {offer.blocked.length > 0 && <p className="h15-warn">{offer.blocked.join('；')}</p>}
    <div className="h15-pair">
      <button data-action="cancel-return" onClick={close}>留在上界</button>
      <button className="h15-gold" data-action="confirm-return" disabled={locked || !!offer.blocked.length}
        onClick={() => { close(); void run({ type: 'return', carryStones, ...(carryItem ? { carryItem } : {}) }) }}>确认回凡</button>
    </div>
  </Sheet>
}

export function Upper({ view, locked, run }: PageProps) {
  const s = view.ascension
  const [sheet, show] = useState<'mirror' | 'duel' | 'gifts' | null>(null)
  const guardian = guardianAt(s.rank)
  const ready = guardian && s.floor === guardian.at
  const target = guardian?.at ?? s.floor + 1
  const layer = abyssLayer(ready ? s.floor : s.floor + 1)
  const duel = s.lastDuel
  const close = () => show(null)
  return <>
    <Vista tag={guardian ? '仙阶' : '无尽'} title={rankName(s.rank) ?? '真仙'}
      caption={ready ? guardian.cue : '深渊第 ' + layer.n + ' 层 · ' + layer.ward + '护，' + layer.weather + '候。'}>
      <button className="h15-mirror" data-action="preview-return" disabled={locked} onClick={() => show('mirror')}>
        <Orbit size={18} />因果镜回凡</button>
    </Vista>
    <section className="h15-desk h15-upper">
      <div className="h15-heading"><div><small>历世最高 {s.peak} 层 · {s.materials} 份仙纹余材</small>
        <h2>混沌深渊 <span>第 {s.floor} 层</span></h2></div>
        <button data-action="gifts" onClick={() => show('gifts')}><Gem size={17}/>天赋详解</button>
      </div>
      <div className="h15-omen">
        <span>{ready ? '守关' : '下一层'} · {layer.phase}</span><span>势压 {number(layer.pressure)}</span><span>抗 {layer.resist}%</span>
      </div>
      <div className="h15-pair">
        {ready ? <button data-action="promote" className="h15-gold" disabled={locked} onClick={() => show('duel')}>
          <Swords size={18}/>挑战{guardian.name} · 胜得 {guardian.reward} 源</button>
          : <>
            {guardian && <button data-action="one" disabled={locked} onClick={() => run({ type: 'clear', to: s.floor + 1 })}>探一层</button>}
            <button data-action="advance" className="h15-gold" disabled={locked}
              onClick={() => run({ type: 'clear', to: target })}>{guardian ? '探至 ' + target + ' 层' : '探无尽 · ' + target + ' 层'}</button>
          </>}
      </div>
      <div className="h15-achievement">
        <small>深渊 +{s.abyssSource} · 晋阶 +{s.guardianSource} 源</small>
        {s.lastLayer && !s.lastLayer.won ? <small className="h15-warn">止于第 {s.lastLayer.n} 层</small>
          : duel && <small>{duel.name} · {duel.response}{duel.won ? '取胜' : '未破'}</small>}
      </div>
      <h3><Gem size={16} />仙源天赋 <small>余 {s.source} 源</small></h3>
      <div className="h15-talents">
        {gifts.map(id => {
          const level = s.talents[id]
          const price = talentCost(id, level)
          const full = level >= TALENTS[id].max
          return <button key={id} data-action={'buy-' + id} title={TALENTS[id].effect}
            disabled={locked || full || s.source < price} onClick={() => run({ type: 'buy', id })}>
            <span>{id} <small>{level}/{TALENTS[id].max}</small></span>
            <b>{full ? '已满' : price + ' 源'}</b>
          </button>
        })}
      </div>
    </section>
    {sheet === 'duel' && ready && <Sheet title={guardian.name + ' · ' + guardian.rankName + '关'} close={close}>
      <p>{guardian.patterns}。</p><h3>{guardian.cue}</h3>
      <p>择一招迎战，若败，仍留在本域末层。</p>
      <div className="h15-options">
        {GUARDIAN_RESPONSES.map(response => <button key={response} data-action={'respond-' + response}
          disabled={locked} onClick={() => { close(); void run({ type: 'guard', response }) }}>{response}</button>)}
      </div>
    </Sheet>}
    {sheet === 'mirror' && <Mirror s={s} run={run} locked={locked} close={close}/>}
    {sheet === 'gifts' && <Sheet title="天赋与仙源" close={close}>
      <dl>{gifts.map(id => <div key={id}><dt>{id}</dt><dd>{TALENTS[id].effect}</dd></div>)}</dl>
      <p>每次买一阶，价格随已购阶数增加。太初道忆与不灭阵图不再售卖。</p>
    </Sheet>}
  </>
}

export function Returned({ view, page }: PageProps & { page: Parameters<PageProps['go']>[0] }) {
  const s = view.ascension
  const up = s.archive.at(-2)
  const back = s.archive.at(-1)
  if (page === 'gate' && up && back) return <>
    <Vista tag="旧卷" title="天门旧契" caption="旧日已交割。重读这两卷，不再结算仙源与道果。" />
    <section className="h15-desk">
      <div className="h15-heading"><div><small>纪元 {up.epoch} · 第 {up.life} 世</small><h2>登临旧契</h2></div>
        <b>当时 +{up.gain} 源</b></div>
      <div className="h15-story">
        <h3><ScrollText size={17}/>登临 · {up.heritage}</h3>
        <p>旧身携行：{up.subject?.slice(5) ?? '无'}。星尘已转 {up.dustSpent}、散去 {up.dustScattered}。</p>
      </div>
      <div className="h15-story">
        <h3>回凡 · 第 {back.life} 世</h3>
        <p>道果 +{back.gain}，携行：{back.subject?.slice(5) ?? (back.carriedStones ? number(back.carriedStones) + ' 石' : '无')}。兵解仍为 {s.rebirths} 次。</p>
      </div>
    </section>
  </>
  if (page === 'thunder') return <>
    <Vista tag="初醒" title="雷声已远" caption="旧证可查，不能替新身挡这一世的雷。" />
    <section className="h15-desk">
      <div className="h15-heading"><div><small>纪元 {s.epoch} · 第 {s.life} 世</small><h2>尚未临劫</h2></div></div>
      <Purse s={s}/>
      <div className="h15-story">
        <h3>当前 · 炼气初醒</h3>
        <p>熟路止于已证的大乘圆满。须重新修满、取本人明证，神识达到 32,400，方可再渡九劫。</p>
        <p>本卷到此止笔。新世的修行不在本次试玩内。</p>
      </div>
    </section>
  </>
  return <>
    <Vista tag="初醒" title="重入凡尘" caption="山河还是旧时颜色，身上已没有上界的力。" />
    <section className="h15-desk">
      <div className="h15-heading"><div><small>纪元 {s.epoch} · 第 {s.life} 世</small><h2>炼气初醒</h2></div><b>余 {s.source} 仙源</b></div>
      <Purse s={s}/>
      <div className="h15-story">
        <h3><ScrollText size={17}/>历世仙录</h3>
        <p>{rankName(s.rank)} · 深渊最高 {s.peak} 层。已领深渊 {s.abyssSource} 源、晋阶 {s.guardianSource} 源。</p>
        <p>熟路止于已证的大乘圆满。复境须再修，登临须再渡九劫。</p>
        <p>新世未择命。上界攻势不入凡塔。</p>
      </div>
    </section>
  </>
}

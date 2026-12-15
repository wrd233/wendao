import { useState } from 'react'
import { DAOS, demoWorks, pairRule, tryLoadout } from '../../../game/dao'
import { canReturn, hallExample, seatExample, treasuryView, veinExample } from '../../../game/sect'
import { clues, policies, readSect, returnProof, scenes, type RecordBook } from './diary'
import { Ink } from './Ink'
import { Sheet } from './Sheet'
import { useDiary } from './useDiary'
import './ink.css'

export const sectTabs = ['dao', 'people', 'council'] as const
type Page = typeof sectTabs[number]
type Detail = 'works' | 'friend' | 'halls' | 'history'
const labels = { dao: '七道与作品树', people: '清玄与故人', council: '宗门议事与兴衰' }
const chapters = { dao: '壹', people: '贰', council: '叁' }
const sheets = { works: '《回潮》 · 一根两枝', friend: '重逢旧渡', halls: '四堂工约', history: '长生录 · 东峰兴衰' }
const sceneText = { guard: '南阵当值', rescue: '有人落水', handover: '替手到场' }
const policyHelp = { council: '留足下季公储', autonomy: '东峰自支其份', founder: '祖师获八成授权' }
const entries = <K extends string, V,>(items: Record<K, V>) => Object.entries(items) as [K, V][]
const verdictName = (key?: string) => key && Object.hasOwn(scenes, key) ? scenes[key as keyof typeof scenes] : '尚待来信'

type Controls = {
  data: RecordBook; commit: (action: string) => void; blocked: boolean; show: (detail: Detail) => void
}

function Compass({ data, commit, blocked }: Controls) {
  const { selected } = data
  const fit = tryLoadout(selected)
  const points = DAOS.map((dao, i) => {
    const a = i * Math.PI * 2 / DAOS.length
    return { dao, x: 50 + 38.5 * Math.sin(a), y: 50 - 38.5 * Math.cos(a) }
  })
  const active = points.filter(p => selected.includes(p.dao))
  return <div className="g14-orbit" role="group" aria-label="七道权柄试配">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="38.5" fill="none" stroke="#f7d496" strokeOpacity=".5" strokeWidth=".22"/>
      <circle cx="50" cy="50" r="31" fill="none" stroke="#c6edce" strokeOpacity=".45" strokeWidth=".55" strokeDasharray=".22 1.54"/>
      <circle cx="50" cy="50" r="19.5" fill="none" stroke="#d7c899" strokeOpacity=".47" strokeWidth=".2"/>
      {active.map(p => <line key={p.dao} x1="50" y1="50" x2={p.x} y2={p.y} stroke="#ffe0a2" strokeWidth=".53" />)}
    </svg>
    <div className="g14-core"><small>炼虚</small><strong data-qa="budget">{fit.used} <i>/</i> {fit.budget}</strong><small>当世承载</small></div>
    {points.map(({ dao, x, y }) => {
      const on = selected.includes(dao)
      return <button type="button" key={dao} aria-pressed={on} aria-disabled={blocked}
        aria-label={dao + '道权柄'} className="g14-point" onClick={() => commit('试配:' + dao)}
        style={{ left: x + '%', top: y + '%' }}>
        {dao}{on && <span aria-hidden="true">✓</span>}
      </button>
    })}
  </div>
}

function Advice({ data, show }: Controls) {
  const selected = data.selected
  const fit = tryLoadout(selected)
  const pair = selected.length === 2 ? pairRule(selected[0], selected[1]) : null
  return <>
    <div className="g14-kicker">当世试配 · 七道旧证</div>
    <h1>{selected.length === 0 ? '静候起意' : selected.join(' · ') + ' 道'}</h1>
    <p>轻点左近的道印，启用或放下权柄。每道占两份，曾经所学不会因此舍去。</p>
    <div className="g14-slots" aria-label={'已占 ' + fit.used + ' 份，尚余 ' + fit.remaining + ' 份'}>
      {Array.from({ length: fit.budget }, (_, i) => <i key={i} data-filled={i < fit.used} />)}
    </div>
    <div className="g14-verse" aria-live="polite" data-qa="pair">
      {pair ? <><b>若两道相接</b><p>{pair.change}。</p><small>还须有{pair.requires.join('与')}，试配不等于实证。</small></> :
        <><b>{selected.length ? '再试一道' : '从一方道印开始'}</b><p>同一条船遇险，剑可回锋护舟，阵能另立一眼。两道互借，又要让出什么？</p></>}
    </div>
    <button className="g14-gold" type="button" onClick={() => show('works')}>翻看《回潮》作品树 <span>↗</span></button>
  </>
}

function Ferry({ data, commit, show, blocked }: Controls) {
  const decision = data.decision
  return <>
    <div className="g14-kicker">南阵 · 师命守渡</div>
    <h1>清玄如何选</h1>
    <p>清玄答应值守一夜，也曾立愿护住渡口的人。换一处情境，听他自己作答。</p>
    <div className="g14-trio" role="group" aria-label="守阵试演">
      {entries(sceneText).map(([key, label]) => <button key={key} type="button" aria-disabled={blocked}
        aria-pressed={decision?.choice === key} onClick={() => commit('南阵:' + key)}>{label}</button>)}
    </div>
    <div className="g14-verse" data-qa="decision" aria-live="polite">
      <b>{decision ? verdictName(decision.choice) : '还没有动静'}</b>
      <p>{decision?.reason ?? '旧舟泊在南岸。先看阵中无事时，清玄会作何打算。'}</p>
      {decision && <small>若无师命：{verdictName(decision.withoutOrder)} · {decision.breaches ? '原约未守' : '原约未破'}</small>}
    </div>
    <button type="button" className="g14-gold" onClick={() => show('friend')}>去旧渡看故人 <span>↗</span></button>
  </>
}

function Hearing({ data, commit, blocked, show }: Controls) {
  const funds = treasuryView(data.fund)
  return <>
    <div className="g14-kicker">东湾修堤 · 门风对照</div>
    <h1>请拨八百石</h1>
    <p>三议都从真余 1000 石算起。公议、自治只作对照；奉祖若获准，会在这份试玩公库实拨一次。</p>
    <div className="g14-policies" role="group" aria-label="分别按三门风请款">
      {entries(policies).map(([key, label]) => {
        const prior = data.requests[key]
        return <button key={key} type="button" aria-label={label + '请款'} aria-disabled={blocked || !!prior}
          data-final={prior?.approved} onClick={() => { if (!prior) commit('议款:' + key) }}>
          <b>{label}</b><span>{prior?.text ?? policyHelp[key]}</span><i>{!prior ? '请议 ›' : prior.approved ? '已拨' : '未批'}</i>
        </button>
      })}
    </div>
    <p data-qa="balance" aria-live="polite">公库现余 <b>{funds.balance} 石</b> · 下季可安置 <b>{funds.places} 人</b></p>
    <div className="g14-actions">
      <button type="button" onClick={() => show('halls')}>四堂工约</button>
      <button type="button" className="g14-gold" onClick={() => show('history')}>翻阅十年兴衰 <span>↗</span></button>
    </div>
  </>
}

function Works() {
  const works = demoWorks()
  const [opening, study] = useState(works[0].id)
  const copy = works.find(w => w.id === opening)!
  return <>
    <div className="g14-tree">
      {works.map(w => <button key={w.id} type="button" aria-pressed={w.id === opening}
        onClick={() => study(w.id)}>{w.id} · {w.title}</button>)}
    </div>
    <article data-qa="work" className="g14-verse">
      <h3>{copy.title}</h3>
      <small>原作 {copy.rootAuthor} {copy.parentId ? ' · 改作 ' + copy.author + ' · 承自 ' + copy.parentId : ' · 原本'}</small>
      <dl>
        <dt>来由</dt><dd>{copy.reason}</dd>
        <dt>改处</dt><dd>{copy.change}</dd>
        <dt>适用</dt><dd>{copy.condition}</dd>
        <dt>失效</dt><dd>{copy.failure}</dd>
        <dt>亲试</dt><dd>{copy.trial.before} → {copy.trial.after}</dd>
      </dl>
    </article>
    <p>清玄曾获准研习、改作原本。能读其来历，并不等于得了转授秘段的许可。</p>
  </>
}

function OldFriend({ data, commit, blocked }: Controls) {
  return <>
    <div className="g14-kicker">另一次重逢 · 舟边试演</div>
    <h3>他见过这条旧船</h3>
    <p>清玄与你曾同修一舟。今日见面，试着照从前那样帮忙。是否开口，取决于他看到了什么。</p>
    <div className="g14-clues">
      {entries(clues).map(([key, clue]) => <button type="button" key={key} aria-label={clue.observation}
        aria-disabled={blocked} onClick={() => commit('旧渡:' + key)}>
        {clue.observation}<span>{data.encounters.includes(key) ? '已见' : '试做'}</span>
      </button>)}
    </div>
    <div className="g14-verse" aria-live="polite" data-qa="recognition">
      <b>{data.friend.speaker ? '清玄先开口' : '他还没有开口'}</b>
      <p>{data.encounters.length ? data.friend.reason : '远岸一盏灯，他在系缆。'}</p>
    </div>
  </>
}

function Halls() {
  const h = hallExample(), v = veinExample()
  return <>
    <div className="g14-kicker">一人 · 一个有效工时</div>
    <dl>
      <dt>采掘</dt><dd>存量足时采 {h.mining} 矿，不能再把这份工折成脉石。</dd>
      <dt>药园</dt><dd>有三畦田，能顾到 {h.beds} 畦。代压另付神识。</dd>
      <dt>战堂</dt><dd>实训得 {h.training} 香火，三万六千为限。</dd>
      <dt>探险</dt><dd>待舟回岸再交货。十件中私得 {h.privatePaid} 件、公得 {h.publicPaid} 件。</dd>
    </dl>
    <div className="g14-verse"><b>玉壶易主</b><p>半时交割，两地实收 {v.first} 与 {v.second} 石，同一时段不重领。</p></div>
    <small>亲传席从三席起，独立传成后按序看：{seatExample().join(' → ')}。逐师不会空出旧席。</small>
  </>
}

function History({ data, blocked, commit }: Controls) {
  const line = data.lineage
  const done = line.master === line.founder && line.year === 20
  const first = !line.history.length
  const button = first ? '交印给李掌门' : line.year < 20 ? '再看十年' : '议事过半公开承认，复掌'
  return <>
    <div className="g14-kicker">东峰 · 掌印人 {line.master}</div>
    <h3>{first ? '若将这枚印交给后人' : '第 ' + line.year + ' 年'}</h3>
    <p>每十天地年查传人、可用地、粮路与近十年授业。此页推演一条固定旧事，不推进其他世界。</p>
    <ol className="g14-log" data-qa="years" aria-live="polite">{line.history.map((note, i) => <li key={i}>{note}</li>)}</ol>
    {line.year === 20 && !done && <p>{canReturn(line, returnProof(line, false)) ? '可凭私函复掌。' :
      '仅有两封私函，还不能复掌。若三位议事人里有两位公开承认，方可交印。'}</p>}
    {done ? <div className="g14-verse"><b>复掌东峰</b><p>从前已赠之物仍属受赠人。</p></div> :
      <button type="button" className="g14-gold" aria-disabled={blocked} onClick={() =>
        commit(first ? '记事:传印' : line.year < 20 ? '记事:十载' : '记事:复掌')}>{button}</button>}
  </>
}

export interface SectFeatureProps {
  initialTab?: Page
  onTabChange?: (tab: Page) => void
}
export function SectFeature({ initialTab = 'dao', onTabChange }: SectFeatureProps) {
  const [tab, setTab] = useState<Page>(initialTab)
  const [detail, show] = useState<Detail | null>(null)
  const diary = useDiary()
  if (!diary.binding || diary.problem) return <section className="g14-box g14-loading" role="status">
    {diary.problem ? <><p>别卷未能核验，未替换原件。{diary.problem}</p>
      <button type="button" onClick={diary.retry}>重新读取</button></> : '沿江寻旧迹…'}
  </section>
  const { view, mode } = diary.binding
  const data = readSect(view.snapshot)
  const blocked = diary.busy || mode !== 'writer'
  const controls: Controls = { data, blocked, show, commit: action => {
    if (!blocked) diary.submit(action)
  } }
  const lease = mode === 'writer' ? null : <div className="g14-lease">
    <span>{mode === 'observer' ? '旁观中' : '只读'}</span>
    <button type="button" onClick={diary.refresh}>重读</button>
    {mode === 'observer' && <button type="button" className="g14-gold" onClick={diary.takeOver}>接管续写</button>}
  </div>
  const panel = () => {
    switch (detail) {
      case 'works': return <Works />
      case 'friend': return <OldFriend {...controls} />
      case 'halls': return <Halls />
      case 'history': return <History {...controls} />
    }
  }
  return <section className="g14-box" data-role={mode} data-pointer={view.pointer}
    data-revision={view.snapshot.world.version.value} aria-busy={diary.busy}>
    <header className="g14-top">
      <div className="g14-brand"><i>试演</i><strong>芦津别卷</strong><span>问鼎长生录</span></div>
      <nav aria-label="别卷">
        {sectTabs.map(key => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined}
          onClick={() => { if (!diary.busy) { setTab(key); diary.clear(); onTabChange?.(key) } }}>
          <i>{chapters[key]}</i>{labels[key]}
        </button>)}
      </nav>
      <span className="g14-seal">{diary.busy ? '落笔中' : mode === 'writer' ? '已存本机' : '已验旧卷'}</span>
    </header>
    <div className="g14-leaf" key={tab}>
      <div className={'g14-art g14-art-' + tab}>
        <Ink setting={tab} rescue={data.decision?.choice === 'rescue'} />
        {tab === 'dao' ? <Compass {...controls} /> : <div className="g14-inscription">
          <span>{tab === 'people' ? '芦津南岸' : '东峰正殿'}</span>
          <strong>{tab === 'people' ? '渡口一诺' : '同门有约'}</strong>
        </div>}
        {tab !== 'dao' && <div className="g14-caption">
          {tab === 'people' ? '「守住这一夜，也要守住渡头的人。」' : '「印可相授，私物不随掌印而迁。」'}
        </div>}
      </div>
      <div className="g14-copy" data-local-scroll="">
        {lease}
        <div className="g14-prose">
          {tab === 'dao' ? <Advice {...controls} /> : tab === 'people' ? <Ferry {...controls} /> : <Hearing {...controls} />}
        </div>
        {!detail && diary.notice && <div className="g14-note" role="alert">{diary.notice}</div>}
      </div>
    </div>
    {detail && <Sheet title={sheets[detail]} onClose={() => show(null)}>
      {lease}
      {panel()}
      {diary.notice && <div className="g14-note" role="alert">{diary.notice}</div>}
    </Sheet>}
  </section>
}

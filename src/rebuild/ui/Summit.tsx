import { ms } from '../../game/contracts'
import { calendarAt } from '../../game/time'
import { fieldView } from '../app/clockField'
import { arenaStatus, type Grand } from '../app/grand'
import { personalView, trialPending } from '../app/personal'
import { Action, Heading, Line, quantity, type Page } from './controls'
import { purseNote } from './demo'
import { nameOf, swordLine } from './evening'

export function destination(game: Grand) {
  const { trip, at, nowMs } = game.voyage.body
  return trip ? '往' + trip.to + ' · 余 ' + Math.ceil((trip.arrivalMs - nowMs) / 1000) + ' 秒' : at ?? '途中'
}

export function inscription(game: Grand) {
  const { year, month, day, season } = calendarAt(ms(BigInt(game.time)))
  return '景和' + (year === '1' ? '元' : year) + '年 · ' + month + '月' + day + '日 · ' + season
}

// Only show a human sentence here. The complete, unmodified provenance and
// operation IDs live in the receipt sheet, even if a domain quotes an ID.
export function plainNews(text: string) {
  const readable = text.split(/(?:op|event|batch|world|person|item|rule):|[a-f\d]{8}-(?:[a-f\d]{4}-){3}|[a-f\d]{40,}/i)[0]
  return readable.replace(/[·，：；\s]+$/, '') || '已收入长生录'
}

function suggested(game: Grand): { page: Page; text: string } {
  const { self } = game.personal
  const { growth, fate, road } = self
  const p = personalView(game)
  if (growth.r === 11 || trialPending(game.personal) || (growth.r === 10 && p.next.includes('天门'))) return { page: 'heaven', text: p.next }
  if ((fate && !fate.chosen) || road?.status === 'running') return { page: 'rebirth', text: p.next }
  if (game.start === 'lujin' && !game.evening.gift.settlement) {
    if (!game.evening.production.state.growing) return { page: 'field', text: '在药坡种下青灵草' }
    if (game.evening.production.pills === '0') return { page: 'field', text: '照看第一炉聚气丹' }
    if (!game.evening.combat.reports.late) return { page: 'fight', text: '换用迟归，再试寒潭' }
    if (game.evening.gift.canChoose) return { page: 'mirror', text: '在镜前决定候潮去向' }
  }
  return { page: p.next.includes('洞府') ? 'cave' : 'cultivation', text: p.next }
}

export function Summit({ game, go }: { game: Grand; go: (page: Page) => void }) {
  const { gift, combat } = game.evening
  const person = personalView(game)
  const field = fieldView(game)
  const { frontier } = game.activities.tower
  const { cleared } = arenaStatus(game)
  const next = suggested(game)
  const fieldSummary = field.remainingMs !== null ? '炉余 ' + Math.ceil(field.remainingMs / 1000) + ' 秒' :
    field.growing ? '青灵草 ' + field.herbs : '未落种'
  return <>
    <Heading mark={'第 ' + person.life + ' 世　·　纪元 ' + person.epoch} title={person.realm} />
    <dl className="r10-resources">
      {([['灵气', person.qi], ['神识', person.mind], [person.sealedStones ? '灵石合计' : '灵石', person.stones]] as const).map(([title, n]) =>
        <div key={title}><dt>{title}</dt><dd>{quantity(n)}</dd></div>)}
    </dl>
    {person.sealedStones > 0 && <p className="lj-quiet r10-purse">{purseNote(person)}</p>}
    <Action name="recommended" primary className="lj-main-way r10-next" onClick={() => go(next.page)}>
      {next.text} <span aria-hidden="true">›</span>
    </Action>
    <div className="lj-register">
      <Line action={game.start === 'lujin' ? 'nav-field' : 'cave'} label="洞府" value={fieldSummary + ' · 聚气丹 ' + field.pills} />
      <Line action="tower" label="锁妖塔" value={frontier.status === 'gate' ? '第 ' + (cleared + 1) + ' 层 · 等你入关'
        : cleared ? '已过 ' + cleared + ' 层' : '尚未登塔'} />
      {game.personal.self.growth.r >= 10 &&
        <Line action="nav-heaven" label="天门" value={trialPending(game.personal) ? '续渡九雷' :
          game.personal.self.growth.r === 11 ? '上界与归途' : '九霄仙劫'} />}
      <Line action="nav-world" label="九州行程" value={destination(game)} />
      {game.start === 'lujin' &&
        <Line action="nav-fight" label="寒潭旧战" value={combat.reports.late ? '迟归试胜 · ' + combat.reports.late.seconds + ' 秒'
          : '照水败 · ' + combat.reports.original.seconds + ' 秒'} />}
      {(game.start === 'lujin' || (game.start === 'fresh' && (gift.borrowed || gift.givenNow || gift.settlement))) && <>
        <Line action="book" label="候潮" value={'剑归' + nameOf(gift.owner) + ' · ' + person.stones + ' 石'} />
        <p className="lj-quiet">{swordLine(gift)}</p>
      </>}
    </div>
    <Action name="receipt" className="lj-recent">
      <span>近事<b>长生录账本 ›</b></span>
      <small>{game.latest && game.latest === game.summary ? '时序已记入本卷，查看明细。' : plainNews(game.latest || '山门初开')}</small>
    </Action>
  </>
}

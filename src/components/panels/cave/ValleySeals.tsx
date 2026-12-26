import { battleWaves } from '../../../engine/caveDao/defenseWaves'
import { HEROES, MONSTERS } from '../../../data/caveDao/defenseData'
import { TICKS } from '../../../engine/caveDao/defenseField'
import type { Defense, Wave } from '../../../engine/caveDao/defenseTypes'
import { extent, type Aim, type HeraldBox } from './valleyHands'

type Charm = 'hero' | 'clone' | 'meteor'
function Sigil({ icon, evolved }: { icon: Charm; evolved: boolean }) {
  return <svg className="vyl-sigil" viewBox="0 0 50 50" fill="none" stroke="currentColor" aria-hidden="true">
    {icon === 'hero' ? <>
      <circle cx="27" cy="22" r="18" fill="#b99855" stroke="#efd292"/>
      <path d="M4 40L18 29L20 25L18 16L24 10L28 11L25 6L29 4L33 7L31 11L34 15L31 21L34 23L30 24L28 27L26 27L26 31L34 36L41 47H5Z" fill="#091e23" stroke="#182b2c"/>
      <path d="M17 18Q18 28 3 29M20 15Q19 22 6 20M28 9L42 7M27 11L28 6M30 31L22 38L17 31L13 33L21 45M12 36L17 42" stroke="#e7dba9" strokeWidth="1.5"/>
      <path d="M40 17L33 37L29 39L34 40Z" fill="#e7dba9"/>
    </> : icon === 'clone' ? <>
      {[0, 1].map(i => <g key={i} transform={'translate(' + (i ? 7 : -5) + ' 3) rotate(' + (i ? 14 : -14) + ' 25 25)'}>
        <path d="M25 5L28 12L27 30L25 33L23 30L22 12Z" fill="currentColor"/>
        <path d="M18 29L25 33L32 29M25 32V41" strokeWidth="2"/>
        <path d="M25 39Q24 43 21 41"/>
      </g>)}
      <path d="M6 23Q11 33 25 25Q39 16 44 23M4 26Q10 36 27 27Q39 20 45 24"/>
    </> : <>
      {evolved && Array.from({ length: 8 }, (_, i) => <path key={i} transform={'rotate(' + (i * 45) + ' 25 25)'} d="M19 5H31M20 8H23M26 8H30" strokeWidth="2"/>)}
      <path d="M42 6Q38 21 27 36A10 10 0 1 1 13 21Q17 18 24 11L20 20L35 7L27 19Z" fill="#e88c4e"/>
      <path d="M39 18Q33 28 30 35M34 31L43 27M10 18L16 9" strokeWidth="1.5"/>
      <path d="M18 36C12 35 12 29 19 26L17 31L26 23Q25 36 18 36Z" fill="#ffecaf" stroke="none"/>
    </>}
  </svg>
}

function Ring({ left, total }: { left: number; total: number }) {
  const portion = Math.min(1, Math.max(0, left / total))
  return <svg className="vyl-clock" viewBox="0 0 60 60" fill="none" aria-hidden="true">
    <circle cx="30" cy="30" r="28" stroke="#dcb577" opacity=".35" strokeDasharray="1 4"/>
    <circle cx="30" cy="30" r="27" stroke="currentColor" strokeWidth="2" pathLength="100"
      strokeLinecap="round" strokeDasharray={portion * 100 + ' 100'} transform="rotate(-90 30 30)"/>
  </svg>
}

export function Seals({ game: g, selected, teach, onAim }: {
  game: Defense; selected?: Aim['type']; teach?: number; onAim: (unit: Charm) => void
}) {
  const evolved = !!g.options.cores
  const names = { hero: HEROES[g.options.hero].name.slice(-2), clone: '急召分身', meteor: evolved ? '洞天陨星' : '天降陨火' }
  const tips = {
    hero: '点路移动阵主。' + HEROES[g.options.hero].desc,
    clone: '点路召唤分身，拦截地面怪，持续12秒。',
    meteor: '点路连砸3次陨火，每次造成' + (evolved ? 195 + 15 * Math.min(3, g.options.cores) : 158) + '法伤。',
  }
  return <nav aria-label="阵主法印" className="vyl-seals">
    {(['hero', 'clone', 'meteor'] as const).map(icon => {
      const left = icon === 'hero' ? g.hero.respawn : icon === 'clone' ? g.cloneCd : g.meteorCd
      const seconds = Math.ceil(left / TICKS)
      return <button key={icon} type="button" data-action={icon === 'clone' ? 'summon' : icon}
        data-cooldown={left} aria-label={tips[icon] + (left ? ' · 还要' + seconds + '秒' : '')}
        title={tips[icon]} aria-pressed={selected === icon}
        disabled={!!left || (!!teach && (teach !== 3 || icon !== 'clone' || selected === 'clone'))}
        onClick={() => onAim(icon)}>
        <span className="vyl-jewel">
          <Sigil icon={icon} evolved={evolved}/>
          {left > 0 && <b>{seconds}</b>}
          <Ring left={icon === 'hero' && !left ? g.hero.hp : left} total={icon === 'hero' ? (left ? 10 * TICKS : g.hero.maxHp) : TICKS * (icon === 'clone' ? g.talents.seal >= 4 ? 13 : 16 : g.talents.seal >= 5 ? 36 : 45)} />
        </span>
        <span className="vyl-mantra">{names[icon]}</span>
      </button>
    })}
  </nav>
}

export function Herald({ game: g, wave, box, blocked, call }: {
  game: Defense; wave: Wave; box: HeraldBox; blocked: boolean; call: () => void
}) {
  const first = wave.groups[0]
  const line = MONSTERS[first.kind].name + '×' + first.count
  const roads = new Set(wave.groups.map(group => group.path))
  const lane = g.map.paths.length === 1 ? '' : ' · ' + (roads.size > 1 ? '多路' : ['北径', '南径', '北径', '南径'][first.path] ?? '支径')
  const next = wave.groups.map(t => MONSTERS[t.kind].name + '×' + t.count).join('、') + lane
  const seconds = Math.ceil(g.nextWave / TICKS)
  const action = g.wave ? '提前开波' : '开阵'
  const title = action + ' · ' + next + '，获得灵气' + g.bounty + '，还剩' + seconds + '秒'
  return <button className="vyl-herald" type="button" data-action="early" data-bounty={g.bounty}
    title={title} aria-label={title} style={extent(box)} disabled={blocked} onClick={call}>
    <span><Ring left={g.nextWave} total={(g.wave ? battleWaves(g)[(g.wave - 1) % battleWaves(g).length].gap : 18) * TICKS}/>
      {seconds}</span>
    <i aria-hidden="true" style={{ left: box.tail }}/>
    <span><b>{action} +{g.bounty}</b><small>{line}{lane}</small></span>
  </button>
}

export function ValleyHead({ g, speed, pause, toggle, open, skip, lesson, locked }: {
  g: Defense; speed: number; pause: () => void; toggle: () => void; open: () => void; skip: () => void; lesson?: number; locked: boolean
}) {
  return <header className="vyl-head">
    <div className="vyl-sash">
      <span data-danger={g.hearts < 10}>门血 <b>{g.hearts}</b></span>
      <span>灵气 <b>{g.qi}</b></span>
      {!lesson && <span>波 <b>{g.wave}</b>{!g.endless && '/' + battleWaves(g).length}</span>}
    </div>
    {lesson ? <button type="button" data-action="skip-lesson" onClick={skip}>跳过演练</button>
      : <nav aria-label="护山行令" inert={locked}>
        <button type="button" data-action="pause" onClick={pause} aria-label="暂停" title="暂停">
          <svg width="20" height="18" aria-hidden="true" viewBox="0 0 20 18"><path d="M6 2V16M14 2V16" stroke="currentColor" strokeWidth="3"/></svg>
        </button>
        <button type="button" data-action="speed" onClick={toggle} aria-pressed={speed === 2}
          aria-label={'当前' + (speed === 1 ? '常速' : '二倍速') + '，切换速度'}>{speed}×</button>
        <button type="button" data-action="menu" onClick={open} aria-label="阵令，演练与退阵" title="演练与退阵">令</button>
      </nav>}
  </header>
}

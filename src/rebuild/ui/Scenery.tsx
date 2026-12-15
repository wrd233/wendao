import peak from '../../../public/art/summit/heaven.webp?url'
import storm from '../../../public/art/summit/storm.webp?url'
import hall from '../../../public/art/spirit/hall.webp?url'
import { Mountain } from '../features/cultivation/Mountain'
import { Scene } from '../features/world/Scene'
import pine from '../../../public/art/summit/pine.webp?url'
import spring from '../../../public/art/summit/spring.webp?url'
import tide from '../../../public/art/summit/tide.webp?url'
import sky from '../../../public/art/summit/void.webp?url'
import stone from '../../../public/art/summit/stone.webp?url'
import cloud from '../../../public/art/summit/cloud.webp?url'
import crane from '../../../public/art/summit/crane.webp?url'
import linen from '../../../public/art/summit/linen.webp?url'
import snow from '../../../public/art/summit/snow.webp?url'
import vessel from '../../../public/art/spirit/ding.webp?url'
import reflection from '../../../public/art/spirit/soul.webp?url'
import retreat from '../../../public/art/scene-sanctuary.jpg?url'
import pharmacy from '../../../public/art/scene-alchemy.jpg?url'
import { Action, group, type Frame } from './controls'
import type { FrostEvent } from '../../game/combat'

function Compass() {
  return <g fill="none" stroke="#f3cf8c">
    <circle r="183" strokeOpacity=".6" />
    <circle r="171" strokeWidth="6" strokeDasharray="1 11" />
    <circle r="146" strokeDasharray="78 13.73" strokeOpacity=".72" />
    {Array.from({ length: 8 }, (_, i) => <g key={i} transform={'rotate(' + i * 45 + ')'}>
      <path d="M-6 180 0 201 6 180 0 162Z" fill="#d4aa5d" />
      <path d="M0 163v-9" />
    </g>)}
  </g>
}

function Relic({ empty = false }: { empty?: boolean }) {
  return <svg className={empty ? 'lj-sheath' : 'lj-relic'} viewBox="0 0 450 450" aria-hidden="true">
    <defs>
      <linearGradient id="bronze" x2=".7" y2="1">
        <stop stopColor="#e8c078" /><stop offset=".5" stopColor="#f6dda0" /><stop offset="1" stopColor="#966223" />
      </linearGradient>
    </defs>
    {!empty && <g transform="translate(225 225)"><Compass /></g>}
    <g transform="translate(225 225) rotate(23)" strokeLinejoin="round">
      {empty ? <>
        <path d="M-21-153H21L14 147Q0 169-14 147Z" fill="#143b38" stroke="#e8cc96" strokeWidth="2" />
        <path d="M-13-138-8 130M-9-138-5 130" stroke="#73958a" fill="none" />
        <path d="M-24-157H24V-137H-24ZM-19-52H19V-42H-19ZM-15 133H15L13 150Q0 167-13 150Z" fill="url(#bronze)" />
        <ellipse cy="-157" rx="23" ry="7" fill="#0c2528" stroke="#efd59b" strokeWidth="4" />
        <path d="M16-47C76-19 4 36 56 92M16-47C38-28 48 22 47 76" fill="none" stroke="#bc4933" strokeWidth="6" />
      </> : <>
        <path d="M-18-94H18L12 136 0 181-12 136Z" fill="#def0d9" stroke="#f9dd9a" strokeWidth="2" />
        <path d="M0-94H17L11 135 0 176Z" fill="#3a7473" />
        <path d="M-12-23H14M-11 47H12M-10 117H11" stroke="#7eaba0" strokeWidth="2" />
        <path d="M-8-168H8V-84H-8Z" fill="#235856" stroke="#d9ad66" strokeWidth="2" />
        <path d="M-7-160 8-155M-7-148 8-143M-7-136 8-131M-7-124 8-119M-7-112 8-107" stroke="#dcc384" strokeWidth="5" />
        <path d="M-69-100-27-93 0-112 27-93 69-100 53-79 22-82 0-65-22-82-53-79ZM-12-176H12V-165H-12Z" fill="url(#bronze)" />
        <circle cy="-89" r="10" fill="#225654" stroke="#ffecb5" strokeWidth="2" />
        <path d="M1-171C-94-185-36-20-126-4M1-171C-64-170-46-53-106 9" stroke="#b5462a" strokeWidth="6" fill="none" />
        <path d="M-1-173C-91-185-40-30-125-6" stroke="#df764d" strokeWidth="2" fill="none" />
      </>}
    </g>
  </svg>
}

// Two layers of ink and one return trail illustrate the selected record. No hit detection.
function Frost({ frame, current }: { frame: Frame; current?: FrostEvent }) {
  const open = frame.page === 'win' || current?.contact === '露'
  const arc = open ? 'M127 277Q235 33 493 146Q430 300 146 287' : 'M127 277Q235 33 493 146Q393 261 288 244'
  return <svg className="lj-frost" viewBox="0 0 660 425" aria-hidden="true">
    <defs>
      <linearGradient id="scaleWash" x2=".32" y2="1">
        <stop stopColor="#c2e3dc" /><stop offset=".5" stopColor="#598895" /><stop offset="1" stopColor="#172e43" />
      </linearGradient>
      <linearGradient id="iceWash" x2="0" y2="1">
        <stop stopColor="#dcfdfb" /><stop offset="1" stopColor="#406594" stopOpacity=".3" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="#a8d2df" opacity=".52">
      <circle cx="458" cy="185" r="157" /><circle cx="458" cy="185" r="146" strokeWidth="5" strokeDasharray="1 12" />
      <path d="M458 23 596 266H320ZM458 345 320 103H596Z" />
    </g>
    <path d="M548 383C486 311 277 434 398 246S542 92 468 117L443 76C618 14 579 182 475 276S668 256 605 388Z"
      fill="url(#scaleWash)" stroke="#163343" strokeWidth="6" />
    <path d="M479 84Q633 54 449 262T564 372" stroke="#c2e9df" fill="none" strokeWidth="3" opacity=".74" />
    <path d="M444 303Q493 205 553 139" stroke="#376076" strokeWidth="13" strokeDasharray="2 12" fill="none" />
    <path d="M517 108 552 58 487 76 524 14 440 67 419 21 403 92 324 128 354 144 444 128 360 162 415 158 472 131 529 123 509 117Z"
      stroke="#def3eb" strokeWidth="2" fill="url(#scaleWash)" />
    <path d="M389 111 416 99" stroke="#ffd590" strokeWidth="5" />
    <path d="M357 137C258 178 320 54 259 87M354 137C271 91 264 193 235 134" stroke="#fbeac3" strokeWidth="1.6" fill="none" />
    <g opacity={open ? .32 : .86} transform={open ? 'translate(33 145) rotate(19 280 240)' : ''}>
      <path d="M261 341 241 174 285 219 273 128 324 289 302 344Z" stroke="#b6f8fe" fill="url(#iceWash)" />
      <path d="M242 175 294 301 278 154M287 257 324 288" fill="none" stroke="#e8fffc" strokeWidth="2" />
    </g>
    <path d="M35 369Q150 334 254 363T619 368L638 394 426 407 183 391 14 399Z" fill="#102737" />
    <path d="M43 371Q173 357 257 371T558 378" fill="none" stroke="#a3b9ac" strokeWidth="2" />
    <path d="M91 362 123 287 84 319 48 306 113 264 115 242Q130 213 144 243L142 265 195 281 173 300 147 289 177 363Z"
      stroke="#dbc9a3" strokeWidth="2" fill="#142d39" />
    <path d="M116 253q-34-15-57 0t-33 4" stroke="#172a35" fill="none" strokeWidth="5" />
    <path d={arc} stroke="#ffd378" strokeWidth="9" fill="none" opacity=".5" className="lj-glow" />
    <path d={arc} stroke="#fff5bf" strokeWidth="2.7" fill="none" />
    {current && <path transform={current.move === '来' ? 'translate(136 275)' : current.move === '回' ? 'translate(293 245)' : 'translate(432 130)'}
      d="M0-30 5-4 23 0 4 5 0 30-5 4-23 0-4-5Z" fill="#fffcdc" stroke="#cb933e" strokeWidth="2" />}
  </svg>
}

type SceneProps = {
  frame: Frame; current?: FrostEvent; secondLife: boolean; inSheath: boolean
  opening?: boolean; identity?: string; life?: string; rank?: number; holes?: number
  tower?: number; destination?: string; legacy?: boolean; upper?: boolean
}

function Pagoda({ cleared }: { cleared: number }) {
  return <svg viewBox="0 0 360 430" className="lj-frost" aria-hidden="true">
    <defs>
      <radialGradient id="bells"><stop stopColor="#ffe8a5"/><stop offset="1" stopColor="#dfa956" stopOpacity="0"/></radialGradient>
    </defs>
    <g transform="translate(180 182) scale(.78)"><Compass /></g>
    <g fill="#12282a" stroke="#dac089" strokeWidth="1.3" strokeLinejoin="round">
      <path d="M179 99V18l-5 20 6 9 6-9-6-16M166 78h28l-14-24z"/>
      {Array.from({length: 10}, (_, i) => {
        const step = 9 - i
        const w = 45 + step * 5
        const lit = cleared >= 5 * (i + 1)
        return <g key={i} transform={'translate(180 ' + (350 - i * 29) + ')'}>
          <rect x={-w * .68} y="-24" width={w * 1.36} height="36"/>
          <path d={'M-' + w + ' -16Q-' + w + ' -10 0 -32Q' + w + ' -9 ' + w + ' -16Q' + (w - 5) + ' -3 0 -6Q-' + (w - 5) + ' -3 -' + w + ' -16Z'}/>
          <path d={'M-' + w + ' -13v13m' + (2*w) + ' 0v-13'}/>
          {[-1,0,1].map(n => <rect key={n} width="8" height="11" x={-4 + n * w * .4} y="-2" fill={lit ? '#ffe3a1' : '#435654'} stroke="none"/>)}
          {lit && <ellipse rx={w * .68} ry="20" fill="url(#bells)" opacity=".56" stroke="none"/>}
        </g>
      })}
      <path d="M111 363h138v8H111zM94 371h172v10H94zM80 381h200v12H80z"/>
    </g>
  </svg>
}

function illustration({ frame, current, secondLife, inSheath, identity, life, rank = 0, holes = 0,
  tower = 0, destination, legacy, opening, upper }: SceneProps) {
  const page = frame.page
  if (page === 'cultivation') return { backdrop: pine, caption: identity, location: '修行 · 周天六穴',
    art: <Mountain rank={rank} holes={holes} thunder={rank === 1} returner={secondLife} /> }
  if (page === 'tower') return { backdrop: storm, caption: tower ? '已破 ' + tower + ' 层' : '初闯塔门',
    location: tower > 50 ? '锁妖塔 · 千层十四域' : '锁妖塔 · 每五层一盏灯', art: <Pagoda cleared={tower} /> }
  if (page === 'world' || page === 'chronicle') return {
    backdrop: tide, caption: page === 'world' ? destination : '长生录',
    location: page === 'world' ? '九州 · 驿路' : '历世 · 人间事', art: <Scene stele={page === 'chronicle'} /> }
  if (page === 'sect') return { backdrop: tide, caption: '山门', location: '七道 · 宗门',
    art: <img className="lj-ding" src={hall} alt="" /> }
  if (page === 'heaven') return { backdrop: upper ? sky : peak, caption: upper ? '混沌深渊' : '九霄仙劫',
    location: upper ? '上界 · 五仙阶' : '天门 · 身地时',
    art: <svg className="lj-relic" viewBox="-225 -225 450 450"><Compass /></svg> }
  if (page === 'gear') return { backdrop: storm, caption: '器法图鉴', location: '物篇 · 图录不等于实持',
    art: <svg className="lj-relic" viewBox="-225 -225 450 450" aria-hidden="true"><Compass /></svg> }
  if (page === 'market') return { backdrop: tide, caption: '南岸渡', location: '市坊 · 水路寄售', art: <Scene stele={false} /> }
  if (page === 'book') {
    return { backdrop: retreat, caption: legacy ? '物证' : '候潮', location: legacy ? '旧卷 · 未见此剑' : '长生录 · 青竹剑', art: <Relic empty={legacy} /> }
  }
  if (group(page) === 'fight') {
    return { backdrop: sky, caption: '玄冥妖尊', location: page === 'win' ? '寒潭 · 冰解' : '寒潭 · 筑基旧战', art: <Frost frame={frame} current={current} /> }
  }
  if (page === 'cave' || page === 'field') {
    return { backdrop: pharmacy, caption: '赤炎丹台', location: '药庐 · 聚气丹',
      art: <><div className="lj-ripples" /><img className="lj-ding" src={vessel} alt="" /></> }
  }
  if (page === 'mirror' || page === 'rebirth') {
    return { backdrop: sky, caption: '因果镜', location: '镜中 · 两岸',
      art: <><img className="lj-reflection" src={reflection} alt="" />
        <svg className="lj-relic" viewBox="-225 -225 450 450"><Compass /></svg></> }
  }
  const friend = page === 'friend'
  const born = secondLife
  return {
    backdrop: friend ? tide : upper ? peak : born ? spring : pine,
    caption: friend ? '清玄' : opening ? '一卷起，万象生' : identity,
    location: friend ? '渡口故人 · 芦津' : opening ? '景和元年 · 仙山' : life,
    art: <>
      <img className="lj-rock" src={stone} alt="" />
      <img className="lj-robe" src={friend ? snow : born || rank < 2 ? linen : crane} alt="" />
      <img className="lj-cloud" src={cloud} alt="" />
      {friend && <Relic empty={!inSheath} />}
    </>,
  }
}

export function Scenery(props: SceneProps) {
  const scene = illustration(props)
  return <aside className="lj-scene" aria-label="眼前景色">
    <div className="lj-art" aria-hidden="true" style={{ backgroundImage: 'url(' + scene.backdrop + ')' }}>{scene.art}</div>
    <header className="lj-brand">
      {props.opening ? <span><i>仙山</i>问鼎长生录</span> : <>
        <Action name="summit" className="r10-brand" aria-label="问鼎长生录 · 归山"><i>仙山</i>问鼎长生录</Action>
        <div className="r10-top-actions">
          <Action name="directory" aria-label="行至 · 所有去处">行至</Action>
          <Action name="settings" aria-label="卷印 · 存档与设置">卷印</Action>
        </div>
      </>}
    </header>
    <div className="lj-caption"><small>{scene.location}</small>{scene.caption}</div>
  </aside>
}

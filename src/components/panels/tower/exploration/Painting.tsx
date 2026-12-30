import { useState, type CSSProperties } from 'react';
import { scrolls } from '../../../../data/exploration';
import type { explorationView, ScrollId, Spot } from '../../../../engine/exploration';

type View = ReturnType<typeof explorationView>;
type Point = readonly [number, number];
type Composition = [Point, Point, Point];

// Landmarks measured within each plate; the mobile cut is a distinct painting.
const frames: Record<ScrollId, [Composition, Composition]> = {
  pool:  [[[18,45], [56,73], [70,32]], [[19,41], [52,65], [70,34]]],
  tomb:  [[[14,46], [41,58], [86,63]], [[18,43], [48,58], [78,67]]],
  kiln:  [[[19,70], [52,43], [89,46]], [[20,69], [53,39], [78,53]]],
  ferry: [[[11,40], [51,54], [81,70]], [[20,41], [58,49], [76,66]]],
  star:  [[[14,40], [56,40], [83,64]], [[15,39], [51,25], [78,56]]],
};
const ratios: Record<ScrollId, [number, number]> = {
  pool: [1.77778, 0.56263],
  tomb: [2, 0.56284],
  kiln: [1.77778, 0.56263],
  ferry: [2.20859, 0.56263],
  star: [1.77778, 0.56263],
};
const labels = ['stele', 'pool', 'plum'];
function anchor(id: ScrollId, spot: Spot): CSSProperties {
  const [wide, tall] = frames[id];
  const [x, y] = wide[spot], [u, v] = tall[spot];
  return { '--east': x + '%', '--south': y + '%', '--u': u + '%', '--v': v + '%' } as CSSProperties;
}

export function Landscape({ id, stage = false }: { id: ScrollId; stage?: boolean }) {
  const [ready, setReady] = useState(false);
  const url = import.meta.env.BASE_URL + 'art/exploration/' + id;
  return <picture className={stage ? 'ink-avg-wall xe-theatre-wall' : 'xe-plate'} data-ready={ready} aria-hidden="true">
    <source media="(orientation: portrait)" srcSet={url + '-p.webp'} />
    <img src={url + '.webp'} alt="" draggable={false} decoding="async"
      onLoad={() => setReady(true)} onError={() => setReady(false)} />
  </picture>;
}

/** These paths use the same measured plate coordinates as the touch targets.
 * In still mode the run of light remains legible without a travelling wave. */
function Thread({ id }: { id: ScrollId }) {
  return <svg className="xe-thread" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
    {frames[id].map(([a, b, c], orientation) => {
      const [x, y] = b;
      const d = id === 'star' ? 'M'+a+' L'+b+' '+c :
        id === 'kiln' ? 'M'+a+' C'+x+' 78 '+(x-24)+' 35 '+b+' S'+(x+22)+' 61 '+c :
        id === 'tomb' ? 'M'+a+' Q'+(x-12)+' '+(y-11)+' '+b+' Q'+(x+16)+' '+(y+11)+' '+c :
        id === 'ferry' ? 'M'+a+' Q'+(x-6)+' '+(y+10)+' '+b+' Q'+(x+14)+' '+(y-10)+' '+c :
        'M'+a+' C'+a[0]+' 62 '+(x-14)+' '+(y-2)+' '+b+' S'+(c[0]+6)+' 61 '+c;
      return <g key={orientation}>
        <path d={d} vectorEffect="non-scaling-stroke" strokeWidth="3" stroke="#142821" opacity=".33" />
        <path d={d} vectorEffect="non-scaling-stroke" strokeWidth="1.35" stroke="currentColor" strokeDasharray="10 5 2 6" />
      </g>;
    })}
  </svg>;
}

/** One small, local alteration to the painting. The ink left behind depends on
 * what the player chose; the scene is still legible with all motion disabled. */
function Resonance({ id, view }: { id: ScrollId; view: View }) {
  const ember = view.core?.choice;
  const latter = view.deep?.choice;
  const mark = (spot: Spot, side: number = 0) => ({
    ...anchor(id, spot), '--shift': side + '%',
  }) as CSSProperties;
  const bell = view.history.includes('echo');
  return <div className="xe-after" aria-hidden="true" data-resonance={id} data-core={ember} data-deep={latter}>
    {id === 'pool' && <>
      <svg style={mark(1,-4)} className="xe-bell" viewBox="0 0 86 78" fill="none" strokeLinecap="round">
        <g stroke="#d8e5d3" opacity=".7">
          <path d="M4 55Q24 59 56 56M34 59Q55 62 80 55M14 54Q43 49 72 53" />
          <path d="M40 58l4 5-3 4 6 2-3 5M26 62l11-3m14 4 13-6M30 68l17-1M37 71h13" opacity=".54" />
        </g>
        <path d="M42 56Q51 33 72 31Q55 36 42 56Q27 52 18 37Q29 39 42 56" fill="#82a99b"/>
        <path d="M20 38Q35 49 42 56Q41 40 29 31Q46 40 42 56Q56 39 69 33" stroke="#d6d6a4"/>
        {bell ? <>
          <path d="M41 54Q37 35 47 26" stroke="#e1d7a9" strokeWidth="1.35" />
          <path d="M44 32Q31 25 50 7Q58 28 44 32" fill="#b0cbd0" />
          <path d="M44 31Q45 21 50 7Q52 25 44 31" fill="#f2ebda"/>
          {!view.history.includes('frost') && <g fill="#fffadb">
            <circle cx="53" cy="20" r="1.4"/><circle cx="41" cy="15" r="2"/><circle cx="60" cy="28" r="1"/>
          </g>}
        </> : <>
          <path d="M41 54Q30 0 58 9Q63 10 65 17" stroke="#e1d7a9" strokeWidth="1.4" />
          <path d="M51 31Q57 13 65 15Q74 14 81 25L75 24L72 29L66 26L62 31L58 27Z" fill="#dfedeb" />
          <path d="M61 31Q60 20 66 15L70 28" fill="#9cb9cb" />
        </>}
      </svg>
      {ember !== undefined && <svg className="xe-petal" style={ember ? mark(2,-9) : mark(0,8)} viewBox="0 0 42 42">
        {[0,72,144,216,288].map(angle => <path key={angle} transform={'rotate('+angle+' 21 21)'}
          d="M21 22Q6 11 16 4Q30-2 29 10Q30 17 21 22" fill="currentColor" opacity=".79" />)}
        <circle cx="21" cy="21" r="4" fill="#ffdf99" />
      </svg>}
    </>}
    {id === 'tomb' && <>
      <svg className="xe-chord" style={mark(1)} viewBox="0 0 200 94" fill="none" stroke="currentColor">
        <path d="M5 19Q28 58 99 79Q49 56 5 19M190 7Q178 45 99 79Q158 55 190 7" fill="currentColor" stroke="none"/>
        <path d="M19 12Q42 48 99 79Q164 49 177 22M9 38Q36 67 99 79Q157 70 194 32" opacity=".76"/>
        <path d="M36 36l-3 -14 -2 9 -11 4 11 1 4 10ZM162 38l2 -11 2 8 8 2 -7 2 -4 10Z" fill="currentColor" stroke="none"/>
      </svg>
      {ember === 0 && <span className="xe-name" style={mark(0,7)}>阿荻</span>}
    </>}
    {id === 'kiln' && <svg className="xe-fire" style={mark(1)} viewBox="0 0 136 116" fill="currentColor">
      <path d="M66 108Q31 91 38 44Q53 84 64 51T58 2Q96 29 71 64T100 31Q116 97 66 108" opacity=".42"/>
      <path d="M63 104Q39 91 50 65Q62 88 78 56Q85 83 71 87Q87 89 94 73Q94 100 63 104"/>
      <ellipse cx="68" cy="106" rx="64" ry="3" opacity=".65"/>
    </svg>}
    {id === 'ferry' && <span className="xe-lanterns" style={mark(ember ? 1 : 0)}>{[0,1,2].map(n =>
      <i key={n} style={{animationDelay:n * .2 + 's'}} />)}</span>}
    {id === 'star' && <svg className="xe-stars" style={mark(1)} viewBox="0 0 224 110" fill="none" stroke="currentColor">
      <path d="M9 71L28 34 64 11 86 37 125 34 166 62 211 46M28 34L86 37M125 34l15 50 26-22" strokeWidth=".8" />
      {[[9,71],[28,34],[64,11],[86,37],[125,34],[166,62],[211,46],[140,84]].map(([x,y],i) =>
        <path key={x} d={'M'+x+' '+y+'m0 -5l1 4 4 1-4 1-1 5-1-5-4-1 4-1Z'} fill="currentColor" opacity={ember === 1 && i === 6 ? 0 : 1} />)}
    </svg>}
  </div>;
}

export function Painting({ id, view, sense, focus, inspect }: {
  id: ScrollId; view: View; sense: boolean; focus?: Spot; inspect: (spot: Spot) => void;
}) {
  return <div className="xe-world" data-sense={sense && focus === undefined} data-focus={focus}>
    <div className="xe-print" style={{
      '--wide-ratio': ratios[id][0], '--tall-ratio': ratios[id][1],
      ...(focus === undefined ? {} : anchor(id, focus)),
    } as CSSProperties}>
      <Landscape id={id} />
      {view.complete && <Resonance id={id} view={view} />}
      {sense && focus === undefined && <><Thread id={id} /><i className="xe-sweep" aria-hidden="true" /></>}
      {focus === undefined && ([0,1,2] as const).map(spot => {
        const status = view.spots[spot];
        const { name } = scrolls[id].spots[spot];
        const meeting = view.readySpot === spot;
        const label = status.again || (meeting && view.ready === 'deep') ? '再悟' :
          meeting ? '奇遇' : status.ready ? '' : status.seen ? '旧迹' : '未至';
        return <button type="button" key={spot} style={anchor(id,spot)} data-spot={spot}
          className="xe-marker" data-clue={id === 'pool' ? labels[spot] : spot}
          data-seen={status.seen} data-again={label === '再悟'} data-ready={status.ready || meeting}
          data-meeting={meeting ? view.ready : undefined}
          aria-label={'察看' + name + (label ? ' · ' + label : '')} onClick={() => inspect(spot)}>
          <i aria-hidden="true" />
          <span>{name}</span>
          {label && (sense || meeting || status.again) && <em>{label}</em>}
        </button>;
      })}
    </div>
  </div>;
}

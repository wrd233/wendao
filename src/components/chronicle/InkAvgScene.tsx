import { type ReactNode, memo, useEffect, useId, useState } from 'react';
import type { TiandaoMood } from '../../engine/chronicle/tiandaoSchema';
import type { StoryBeat } from '../../data/storyScript';
import { castAt, mirrorInk, portraitFile } from './InkAvgBlocking';
import { Brazier } from './TiandaoVignette';

const landscape = {
  gate: 'scene-sanctuary', mountain: 'hub-mountain', snow: 'scene-market', mist: 'hub-mountain',
  lantern: 'scene-market', rain: 'hub-mountain', blade: 'scene-cave', incense: 'scene-alchemy',
};

function Weather({ mood }: { mood: TiandaoMood }) {
  // Short, independent strokes rather than a full-screen post-process.
  const count = { rain: 74, snow: 39, mist: 0, lantern: 13, blade: 9, incense: 17 }[mood];
  return <div className="ink-avg-weather">
    {Array.from({ length: count }, (_, i) => {
      const period = (mood === 'rain' ? .82 : 6.6) * (1 + (i * 47 % 13) / 20);
      return <i key={i} style={{
        left: (i * 61 % 117 - 3) + '%', top: (i * 43 % 89) + '%',
        animationDuration: period + 's', animationDelay: -period * (i * 7 % 31) / 31 + 's',
      }} />;
    })}
  </div>;
}

// Bring the first mountain down to water level. Tiny broken reflections
// across the foreground keep the ferry on the river rather than in the sky.
function River() {
  return <div className="ink-avg-river">
    <svg viewBox="0 0 980 260" preserveAspectRatio="none" fill="none">
      <path d="M0 53q140-12 272 5L67 62l179 2-56 4L0 65zm980-5q-98 6-297 5l91 4-32 4q164-4 238-2z"
        fill="#b1cbcc" opacity=".27" />
      <g stroke="#b9dddd" strokeWidth="1.2" opacity=".4">
        {Array.from({ length: 67 }, (_, i) => {
          const y = i * 47 % 170;
          return <path key={i} d={'M' + (i * 71 % 980) + ' ' + (y + 64) + 'l' + (7 + (i * 13 % 90)) + ' ' + (i % 3 - 1)} />;
        })}
      </g>
      <g stroke="#bfdde1" opacity=".38">
        {Array.from({ length: 27 }, (_, i) => <ellipse key={i} cx={i * 167 % 980} cy={100 + i * 31 % 154}
          rx={5 + i * 23 % 28} ry={1 + i % 4} />)}
      </g>
    </svg>
  </div>;
}

function Ferry() {
  return <svg className="ink-avg-skiff" viewBox="0 0 420 172" fill="none">
    <path fill="#071919" d="M53 98q140 27 305-10l-15 17-69 15-122 3-62-6z" />
    <path d="M57 96q140 26 300-9m-251 26 86 5 119-12" stroke="#b4b69d" strokeWidth="1.2" />
    <path d="M100 103q-2-35 29-40l81-2q24 1 30 41l-19 2q-6-32-18-30t-16 32z" fill="#0c1b1e" />
    <path d="M100 101q3-39 29-39l79-2q22-1 32 39m-119-30q-12 20-9 33m21-35-8 35m23-38-10 38m26-37-10 36m26-34-10 36m15-2q0-28 17-30t20 28"
      stroke="#9e8861" strokeWidth="1.2" />
    <path d="m265 101 8-23-5-15 8-8 12 1 8 12-8 7 4 24-10-3-2-14-8 19zM260 56l17-12 23 11-22 4z" fill="#0b171a" />
    <path d="m251 15 75 105m-65-65 16-12 22 11M80 100V53h16v6" stroke="#86775d" strokeWidth="2"/>
    <path d="M25 124h110l-72 3 156 3-56 5 92-4m9-4 109-6-34 4 53 1m-294 11 23 1-14 4 38 2m23 6 101 1 25-4h87" stroke="#7fa7a9" opacity=".58" />
    <g className="ink-avg-ember">
      <circle cx="96" cy="66" r="31" fill="#ffbb5d" opacity=".07" />
      <circle cx="96" cy="66" r="15" fill="#ffbb5d" opacity=".15" />
      <rect x="91" y="58" width="10" height="16" rx="5" fill="#ffda92" />
      <path d="M96 73v8m-8 40h21l-18 7h11l-6 5 15 1m-20 6 5 1" stroke="#efbc70" strokeWidth="2" />
    </g>
  </svg>;
}

// The prologue opens on paper with no words. A brush lies across the
// far margin — the space for the first vow has not yet been taken.
function FirstLeaf() {
  const id = useId();
  return <svg className="ink-avg-leaf" viewBox="0 0 500 244" fill="none">
    <defs>
      <linearGradient id={id + 'p'} x1="0" y1="0" x2=".25" y2="1">
        <stop stopColor="#8b704e" /><stop offset=".18" stopColor="#d2be8a" />
        <stop offset=".55" stopColor="#eee3c4" /><stop offset=".94" stopColor="#b7a478" /><stop offset="1" stopColor="#785d3b" />
      </linearGradient>
      <linearGradient id={id + 'r'}>
        <stop stopColor="#0c1415" /><stop offset=".42" stopColor="#8b7554" />
        <stop offset=".54" stopColor="#493921" /><stop offset="1" stopColor="#141714" />
      </linearGradient>
    </defs>
    <path d="m10 194 72-105h326l82 112-87 20H63Z" fill="#0d1b1c" opacity=".78"/>
    <path d="m37 196 45-127h336l45 127Z" fill="#334d48" stroke="#be9d5e" strokeWidth="2"/>
    <path d="m76 183 32-102h284l32 102Z" fill={'url(#' + id + 'p)'}/>
    <path d="m85 177 29-91h272l29 91Z" stroke="#b59760" strokeWidth="1"/>
    {Array.from({ length: 17 }, (_, i) => <path key={i} d={'M' + (122 + i * 16) + ' 90l' + (i - 8) * 3.4 + ' 82'} stroke="#744d29" opacity=".16" />)}
    {[false, true].map(flip => <g key={String(flip)} transform={flip ? 'translate(500 0) scale(-1 1)' : undefined}>
      <path d="M23 204 72 64l19 1-41 139z" fill={'url(#' + id + 'r)'} stroke="#9b875d"/>
      <path d="m25 193 28 2-5 12-27-2zM70 67l21 1 2-8-20-1z" fill="#bb9960"/>
      <path d="M18 211q11-5 30 0l-3 10-28-3z" fill="#2b2522" stroke="#ceab71"/>
    </g>)}
    <path d="M342 146q4-17 12-23l16 7q-5 15-28 16" fill="#1c201e"/>
    <path d="m352 124 93-107 6 4-84 110z" fill="#63341f" stroke="#d1ac6c" strokeWidth="1.2" />
    <path d="m354 123 16 7m-11-14 16 7" stroke="#111614" strokeWidth="5"/>
    <path d="m357 120 16 8" stroke="#dfab63" />
  </svg>;
}

function Player({ actor }: { actor: ReturnType<typeof castAt>[number] }) {
  const [lit, setLit] = useState(false);
  return <div className="ink-avg-actor" data-portrait={actor.id} data-side={actor.mark}
    data-active={actor.speaking} data-visible={actor.visible && lit}
    data-expression={actor.face} data-mirror={mirrorInk(actor.id, actor.mark)}>
    <div className="ink-avg-print">
      <img alt="" draggable={false} decoding="async" src={import.meta.env.BASE_URL + portraitFile(actor.id)}
        onLoad={() => setLit(true)} onError={() => setLit(false)} />
    </div>
  </div>;
}

export const InkAvgScene = memo(function InkAvgScene({ beats, index, mood, setting, landscapeArt }: {
  beats: readonly StoryBeat[]; index: number; mood: TiandaoMood; setting?: 'gate' | 'mountain'; landscapeArt?: ReactNode;
}) {
  const cast = castAt(beats, index);
  const count = cast.filter(x => x.visible).length;
  const prop = setting ?? mood;
  const sky = landscape[prop];
  const river = !landscapeArt && (prop === 'rain' || prop === 'mist');
  // Warm just the next actor, within a scene already opened by the reader.
  // Portrait ids do not travel through CSS, HTML or a remote asset resolver.
  const upcoming = beats.slice(index + 1).find(b => b.portrait && !cast.some(a => a.id === b.portrait));
  const next = upcoming?.portrait && portraitFile(upcoming.portrait);
  useEffect(() => {
    if (!next) return;
    const image = new Image();
    image.decoding = 'async';
    image.src = import.meta.env.BASE_URL + next;
    void image.decode().catch(() => {});
  }, [next]);
  return <>
    <div className="ink-avg-land" aria-hidden="true" data-cast={count}
      data-bank={river ? 'river' : undefined}>
      {landscapeArt ?? <div className="ink-avg-wall" style={{ backgroundImage: 'url("' + import.meta.env.BASE_URL + 'art/' + sky + '.webp")' }} />}
      <div className="ink-avg-haze" />
      {river && <><River /><Ferry /></>}
      {!landscapeArt && prop === 'incense' && <svg className="ink-avg-smelter" viewBox="24 0 280 148" fill="none"><Brazier /></svg>}
      <Weather mood={mood} />
      {prop === 'gate' && <div className="ink-avg-table"><FirstLeaf /></div>}
    </div>
    <div className="ink-avg-cast" aria-hidden="true" data-cast={count}>
      {cast.map(actor => <Player key={actor.id} actor={actor} />)}
    </div>
  </>;
});

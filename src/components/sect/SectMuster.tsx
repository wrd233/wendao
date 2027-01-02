import { memo, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { SPIRIT_ROOTS, type SpiritVein } from '../../data/sect';
import { RTS_DOCTRINES, daoAuthorities, type RtsRivalSectId, type RtsRoot } from '../../data/sectRts';
import { RIVAL_BY_ID, VEIN_RTS_OPPONENTS } from '../../data/sectRivals';
import type { SectRtsLaunchConfig } from '../../engine/sectRtsBridge';
import { createSectRts } from '../../engine/sectRtsEngine';
import type { Disciple } from '../../types/longLife';
import { getPowerMode, paintDpr, subscribePower } from '../../utils/powerProfile';
import { useSceneUi } from '../layout/SceneUi';
import type { RtsLaunchBlocker } from '../panels/SectRtsBriefing';
import { drawSectRts, drawSectRtsTerrain, type BattleMotion } from './sectRtsCanvas';
import { dioramaBoard } from './sectRtsDiorama';
import { SectRtsFrames } from './sectRtsPresentation';
import banner from './sectRtsBanners.webp';
import company from './sectRtsBannersWide.webp';
import musterStyles from './sectRtsMuster.css?inline';

type VeinMap = keyof typeof VEIN_RTS_OPPONENTS;
type Stage = typeof import('./SectRtsStage').default;
type Face = [atlas: 2 | 3, cell: number];
const portraits: Face[] = [[2, 0], [2, 1], [3, 1], [3, 0], [3, 2], [3, 3]];
const captains: Record<RtsRivalSectId, [face: Face, words: string, response: string]> = {
  chixiao: [[2, 2], '鼓声未歇，我的剑火便到你营前。', '先护前哨'],
  houtu: [[3, 4], '老夫坐镇此关，等你来破。', '绕关合围'],
  qinglan: [[3, 6], '听见剑鸣时，四面都是我的人。', '分头截敌'],
  guichao: [[3, 7], '你且渡江，看潮水听谁号令。', '错开渡江'],
  yaowang: [[3, 5], '借我一息春风，便还你满山青锋。', '截其援军'],
  youming: [[3, 8], '你盯着我，谁来照看身后？', '留兵护家'],
  taixuan: [[2, 3], '万宗之上，还有你一席之地么？', '避锋夺泉'],
};
const specialties: Record<RtsRoot, string> = {
  fire: '疾行破城', metal: '多路合围', earth: '固守营建', water: '冰封遏敌', wood: '生生不息',
};

function Portrait({ face: [count, index] }: { face: Face }) {
  const step = 100 / (count - 1);
  return <span className="muster-portrait" aria-hidden="true" style={{
    backgroundImage: 'url(' + (count === 2 ? banner : company) + ')',
    backgroundSize: count * 100 + '%',
    backgroundPosition: (index % count) * step + '% ' + Math.floor(index / count) * step + '%',
  }} />;
}

// The campaign clock is never mounted here. Only the artist's clock advances;
// changing commander replaces the initial image, not an ongoing simulation.
const MusterBoard = memo(function MusterBoard({ launch, mapId }: {
  launch: SectRtsLaunchConfig | null; mapId: VeinMap;
}) {
  const landscape = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ground = landscape.current!;
    const canvas = overlay.current!;
    const base = ground.getContext('2d');
    const ctx = canvas.getContext('2d');
    if (!base || !ctx) return;
    const battle = launch && createSectRts(mapId, launch.root, launch.ai, launch.attackBonus, launch.trait, launch);
    const ink: BattleMotion = { reduced: false, now: 0, nodes: new WeakMap(), ripples: new Map(),
      impact: null, sealWave: null, sovereignWave: null };
    let board = dioramaBoard(0, 0, mapId);
    function draw(now: number) {
      if (document.hidden || !battle || !board.width || !ctx) return;
      ink.now = now;
      drawSectRts(ctx, board, battle, null, null, .5, null, null, null, null, ink);
    }
    const frames = new SectRtsFrames(window, {
      covered: () => document.hidden || !battle || ink.reduced, wake() {},
      frame(now, paint) { if (paint) draw(now); },
    });
    const resize = () => {
      frames.stop();
      if (document.hidden || !canvas.offsetWidth) return;
      // offsetWidth, not getBoundingClientRect: the camera push is a compositor
      // transform, not a change to the map's projection or the pixel budget.
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      const dpr = paintDpr();
      board = dioramaBoard(width, height, mapId);
      ink.reduced = getPowerMode() === 'still';
      ink.eco = getPowerMode() === 'eco';
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      for (const layer of [canvas, ground]) {
        if (layer.width !== w) layer.width = w;
        if (layer.height !== h) layer.height = h;
      }
      base.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSectRtsTerrain(base, board, mapId);
      if (!battle) ctx.clearRect(0, 0, width, height);
      else draw(performance.now());
      frames.sync();
    };
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const off = subscribePower(resize);
    document.addEventListener('visibilitychange', resize);
    resize();
    return () => {
      size.disconnect();
      frames.stop();
      document.removeEventListener('visibilitychange', resize);
      off();
    };
  }, [launch, mapId]);
  return <div className="muster-board" data-muster-board={mapId} aria-hidden="true">
    <canvas ref={landscape} /><canvas ref={overlay} />
  </div>;
}, (a, b) => a.mapId === b.mapId && JSON.stringify(a.launch) === JSON.stringify(b.launch));

function Ensign({ enemy, face, house, name, subtitle }: {
  enemy?: boolean; face?: Face; house: string; name: string; subtitle: string;
}) {
  return <div className="muster-general" data-side={enemy ? 'enemy' : 'player'}>
    <div className="muster-pennant" aria-hidden="true">{house.slice(0, 1)}</div>
    {face && <Portrait face={face} />}
    <div className="muster-name">
      <span>{house}</span><strong>{name}</strong><span>{subtitle}</span>
    </div>
  </div>;
}

export function SectMuster({
  id, launch, command, vein, disciples, deployedId, commander, sectName, sectTier,
  onChoose, onStart, alternate, roster, blocker,
}: {
  id: string;
  launch: SectRtsLaunchConfig | null;
  command: string;
  vein: SpiritVein;
  disciples: Disciple[];
  deployedId?: number;
  commander?: Disciple;
  sectName: string | null;
  sectTier: number;
  onChoose: (id: number) => void;
  onStart: (launch: SectRtsLaunchConfig, stage: Stage) => void;
  alternate: ReactNode;
  roster: ReactNode;
  blocker?: RtsLaunchBlocker | null;
}) {
  const { closeSheet, openSheet, back, guide } = useSceneUi();
  const dialog = useRef<HTMLDialogElement>(null);
  const [drawer, show] = useState<'roster' | 'alternate' | null>(null);
  const [stage, prepare] = useState<Stage>();
  const [error, fail] = useState(false);
  const [launching, depart] = useState<SectRtsLaunchConfig | null>(null);
  const [attempt, retry] = useState(0);
  const readyAt = useRef(0);
  const defense = id === 'sect:defense';
  const mapId = vein.id as VeinMap;
  const enemy = RIVAL_BY_ID[launch?.builds.enemy.sectId ?? VEIN_RTS_OPPONENTS[mapId][0]];
  const [enemyFace, words, response] = captains[enemy.id];
  const canRead = daoAuthorities(sectTier).allowIntel;
  const origin = useRef<HTMLElement | null>(null);
  const fold = useRef<HTMLButtonElement>(null);
  const position = disciples.findIndex(d => d.id === commander?.id);
  const root = commander?.root as RtsRoot | undefined;

  useLayoutEffect(() => {
    const paper = dialog.current!;
    const trigger = document.activeElement;
    paper.showModal();
    return () => {
      paper.close();
      if (trigger instanceof HTMLElement && trigger.isConnected && !document.querySelector('dialog[open]')) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);
  useLayoutEffect(() => {
    if (drawer) fold.current?.focus({ preventScroll: true });
    else origin.current?.focus({ preventScroll: true });
  }, [drawer]);
  useLayoutEffect(() => {
    let current = true;
    // Hand the already-resolved component to the caller. No Suspense fallback
    // or second start prompt can replace a painted board during entry.
    import('./SectRtsStage').then(
      view => { if (current) prepare(() => view.default); },
      () => { if (current) { fail(true); depart(null); } },
    );
    return () => { current = false; };
  }, [attempt]);

  const enter = useEffectEvent(() => {
    if (launching && launch && stage && launch.invasionSerial === launching.invasionSerial &&
      launch.discipleId === launching.discipleId && launch.deputyId === launching.deputyId &&
      launch.mapId === launching.mapId) onStart(launch, stage);
    else depart(null);
  });
  useEffect(() => {
    // On a slow connection the first tap still counts. Keep the same live
    // terrain under the camera until the code arrives; never start twice.
    if (!launching || !stage) return;
    const timer = window.setTimeout(enter, Math.max(0, readyAt.current - performance.now()));
    return () => window.clearTimeout(timer);
  }, [launching, stage]);

  return <dialog data-ui="v16" data-scene="sect" className="sect-muster-scene" data-sheet={id} ref={dialog} aria-label={vein.name}
    data-depart={!!launching} aria-busy={!!launching && !stage} onCancel={event => {
      event.preventDefault();
      if (drawer) show(null);
      else closeSheet();
    }}>
    <style href="sect-muster-scene" precedence="scene">{musterStyles}</style>
    <MusterBoard mapId={mapId} launch={launch} />
    <div className="muster-wash" />
    <div className="muster-faceoff" inert={!!drawer || !!launching}>
      <header className="muster-title">
        <h2>{vein.name}</h2>
        <div role="group" aria-label="选择应战方式">
          <span aria-current="true">{defense ? '守山夺脉战' : '亲临夺脉'}</span>
          <button type="button" aria-expanded={drawer === 'alternate'} onClick={e => { origin.current = e.currentTarget; show('alternate'); }}>
            {defense ? '老祖擂台战' : '遣徒出征'}
          </button>
        </div>
      </header>
      <button type="button" className="muster-fold" data-muster-roster aria-label="查看阵容与军情" aria-expanded={drawer === 'roster'}
        onClick={e => { origin.current = e.currentTarget; show('roster'); }}>阵容</button>
      <button type="button" className="muster-close" onClick={closeSheet} aria-label="关闭弹窗">×</button>
      {back && <button type="button" className="muster-back" onClick={back.restore}>返回{back.label}</button>}
      <Ensign key={commander?.id ?? 'idle'} face={portraits[position % portraits.length]} house={sectName ?? '山门'}
        name={commander?.name ?? '虚席待将'} subtitle={root ? SPIRIT_ROOTS[root].name + ' · ' + specialties[root] : '须有弟子挂帅'} />
      <Ensign enemy face={enemyFace} house={enemy.name} name={enemy.commander}
        subtitle={canRead ? RTS_DOCTRINES[enemy.doctrine].name + ' · ' + response : '敌将 · ' + enemy.title} />
      <p className="muster-bark">「{words}」</p>
      {(blocker || error || guide?.sheet === id) && <div className="muster-note" role="status">
        {error ? <>战旗未至。<button type="button" onClick={() => { fail(false); retry(n => n + 1); }}>重试</button></>
          : blocker ? <>{blocker.text}
            {blocker.targetSheet && blocker.actionLabel &&
              <button type="button" onClick={() => openSheet(blocker.targetSheet!)}>{blocker.actionLabel}</button>}
          </> : guide?.hint}
      </div>}
      <footer>
        <div className="muster-roll" role="group" aria-label="挂帅弟子" data-local-scroll>
          {disciples.map((disciple, index) => <button type="button" key={disciple.id} data-muster-commander={disciple.id}
            disabled={deployedId === disciple.id} aria-pressed={commander?.id === disciple.id}
            aria-label={disciple.name + (disciple.id === deployedId ? '出征中' : '挂帅')}
            onClick={event => {
              if (disciple.id !== commander?.id) inkSynth.playChime(index % 5 + 1);
              onChoose(disciple.id);
              event.currentTarget.scrollIntoView({ block: 'nearest' });
            }}>
            <span><Portrait face={portraits[index % portraits.length]} /></span>
            <small>{disciple.id === deployedId ? '出征中' : disciple.name}</small>
          </button>)}
        </div>
        <button type="button" className="muster-drum" data-guide={defense ? 'sect-defense' : 'sect-vein-' + vein.id}
          disabled={!launch || error || !!launching} aria-label={command} onClick={() => {
            if (!launch || error || launching) return;
            readyAt.current = performance.now() + (getPowerMode() === 'still' ? 0 : 320);
            inkSynth.playInk('擂鼓出征', .36, [
              ['brush', 920, 106, .09, .044], ['sine', 158, 63, .35, .09],
              ['triangle', 204, 101, .24, .025, .08], ['sine', 660, 642, .64, .015, .16],
            ]);
            depart(launch);
          }}>
          <span>{command === '强攻 60 秒' ? '亲临强攻' : command}</span>
        </button>
      </footer>
    </div>
    {launching && !stage && <p className="muster-arriving" role="status">战旗将至…</p>}
    {drawer && <div className="muster-shade" onClick={event => {
      if (event.target === event.currentTarget) show(null);
    }}>
      <section className="muster-details" aria-label={drawer === 'roster' ? '阵容与军情' : '另择战法'}>
        <header>
          <h3>{drawer === 'roster' ? '阵容与军情' : defense ? '老祖擂台战' : '遣徒出征'}</h3>
          <button type="button" ref={fold} onClick={() => show(null)}>收起</button>
        </header>
        <div className="sheet-body" data-local-scroll>{drawer === 'roster' ? roster : alternate}</div>
      </section>
    </div>}
  </dialog>;
}

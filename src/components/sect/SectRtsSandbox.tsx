import { useEffect, useReducer, useRef, type PointerEvent } from 'react';
import { ArrowLeft, Flame, Pause, RotateCcw } from 'lucide-react';
import {
  RTS_AI_LABELS, RTS_COMMANDERS, RTS_FAITH_CAP, RTS_MAP_IDS, RTS_NODE_LABELS, RTS_ROOTS, RTS_SKILLS,
  rtsMap, rtsMapName, rtsRootName, type RtsAi, type RtsBonus, type RtsMapId, type RtsRatio, type RtsRoot, type RtsSkill,
} from '../../data/sectRts';
import {
  RTS_DURATION, RTS_STEP, armyPosition, castCommanderSkill, conversionCost, convertToTower,
  createSectRts, dispatchTroops, nodeCapacity, nodeProduction, sideTotals, skillReady, skillTarget, stepSectRts,
  upgradeCost, upgradeNode, type RtsBattle, type RtsNode,
} from '../../engine/sectRtsEngine';
import { boardPoint, drawSectRts, hitNode, type BoardSize, type DragLine, type Point } from './sectRtsCanvas';
import './sectRtsSandbox.css';

const RATIOS = [0.25, 0.5, 1] as const;
const OWNER_NAMES = { player: '我方', enemy: '敌方', neutral: '中立' };
const timeLabel = (remaining: number) => `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;

interface Press extends DragLine {
  pointer: number;
  start: Point;
  moved: boolean;
}

export default function SectRtsSandbox() {
  const battleRef = useRef<RtsBattle>(null);
  const battle = battleRef.current ??= createSectRts('jade_spring', 'fire');
  const controls = useRef({
    ratio: 0.5 as RtsRatio, speed: 1, paused: false,
    selected: null as string | null, armed: null as RtsSkill | null, press: null as Press | null,
  }).current;
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useRef<BoardSize>({ width: 0, height: 0, scale: 1 });

  useEffect(() => {
    const board = stage.current!;
    const surface = canvas.current!;
    const ctx = surface.getContext('2d')!;
    const resize = () => {
      const { width, height } = board.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio, 2);
      size.current = { width, height, scale: Math.min(1.24, Math.max(0.84, width / 700)) };
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(board);
    resize();

    let previous = performance.now();
    let hudAt = previous;
    let remaining = 0;
    let previousBattle = battleRef.current!;
    let frame = 0;
    const animate = (now: number) => {
      const active = battleRef.current!;
      if (active !== previousBattle) {
        remaining = 0;
        previousBattle = active;
      }
      if (!controls.paused && !active.result) {
        remaining += Math.min((now - previous) / 1000, 0.12) * controls.speed;
        while (remaining >= RTS_STEP && !active.result) {
          stepSectRts(active, RTS_STEP);
          remaining -= RTS_STEP;
        }
        if (active.result || now - hudAt >= 120) {
          refresh();
          hudAt = now;
        }
      }
      if (controls.selected && active.nodes[controls.selected].owner !== 'player') controls.selected = null;
      const drag = controls.press?.moved ? controls.press : null;
      drawSectRts(ctx, size.current, active, controls.selected, drag, controls.ratio, controls.armed);
      previous = now;
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [battleRef, controls]);

  function restart(map = battle.mapId, root = battle.sides.player.root, ai = battle.ai, bonus = battle.bonus) {
    battleRef.current = createSectRts(map, root, ai, bonus);
    controls.selected = controls.armed = controls.press = null;
    controls.paused = false;
    refresh();
  }

  function chooseSkill(slot: RtsSkill) {
    if (controls.armed === slot) {
      controls.armed = null;
    } else if (skillReady(battle, slot)) {
      controls.selected = null;
      if (skillTarget(battle, slot) === 'none') castCommanderSkill(battle, slot);
      else controls.armed = slot;
    }
    refresh();
  }

  function applySkill(target: string | number) {
    if (controls.armed && castCommanderSkill(battle, controls.armed, target)) controls.armed = null;
    refresh();
  }

  function chooseNode(node: RtsNode, keyboard = false) {
    if (controls.armed) {
      applySkill(node.id);
      return;
    }
    const from = controls.selected;
    if (from && from !== node.id && (keyboard || node.owner !== 'player') && dispatchTroops(battle, from, node.id, controls.ratio)) {
      controls.selected = null;
    } else {
      controls.selected = node.owner === 'player' && from !== node.id ? node.id : null;
    }
    refresh();
  }

  function pointerPoint(event: PointerEvent<HTMLDivElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || battle.result || controls.press || (event.target as Element).closest('.rts-orders')) return;
    const point = pointerPoint(event);
    if (controls.armed) {
      if (skillTarget(battle, controls.armed) === 'army') {
        const army = battle.armies.find((item) => {
          if (item.side !== 'player') return false;
          const pos = boardPoint(size.current, armyPosition(battle, item));
          return Math.hypot(point.x - pos.x, point.y - pos.y) <= 25;
        });
        if (army) applySkill(army.id);
      } else {
        const target = hitNode(battle, size.current, point);
        if (target) applySkill(target.id);
      }
      return;
    }
    const node = hitNode(battle, size.current, point);
    if (node?.owner !== 'player') {
      if (node && controls.selected) chooseNode(node);
      else {
        controls.selected = null;
        refresh();
      }
      return;
    }
    controls.press = { pointer: event.pointerId, from: node.id, point, start: point, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const press = controls.press;
    if (press?.pointer !== event.pointerId) return;
    press.point = pointerPoint(event);
    press.moved ||= Math.hypot(press.point.x - press.start.x, press.point.y - press.start.y) > 7;
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const press = controls.press;
    if (press?.pointer !== event.pointerId) return;
    controls.press = null;
    if (press.moved) {
      const target = hitNode(battle, size.current, pointerPoint(event));
      if (target && dispatchTroops(battle, press.from, target.id, controls.ratio)) controls.selected = null;
      refresh();
    } else {
      chooseNode(battle.nodes[press.from]);
    }
  }

  const commander = RTS_COMMANDERS[battle.sides.player.root];
  const nodes = Object.values(battle.nodes);
  const player = sideTotals(battle, 'player');
  const enemy = sideTotals(battle, 'enemy');
  const selected = controls.selected ? battle.nodes[controls.selected] : undefined;
  const cost = selected && upgradeCost(battle, selected);
  const playerFaith = battle.sides.player;
  const remaining = Math.ceil(RTS_DURATION - battle.time);
  const hint = controls.armed ? `${commander[controls.armed]} · ${commander[controls.armed === 'minor' ? 'minorTip' : 'majorTip']}` :
    controls.paused ? '战局已暂停' : rtsMap(battle.mapId).tactic;

  return (
    <main className="rts-sandbox" aria-label="宗道 · 九州夺脉战" onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      controls.armed = controls.selected = null;
      refresh();
    }}>
      <header className="rts-header">
        <a className="rts-back" href="./" aria-label="返回仙山" title="返回仙山"><ArrowLeft size={18} /></a>
        <div className="rts-heading">
          <h1>九州夺脉战</h1>
          <span>宗道演武</span>
        </div>
        <div className="rts-settings">
          <label>灵脉<select value={battle.mapId} onChange={(event) => {
            const map = event.target.value as RtsMapId;
            restart(map, battle.sides.player.root, rtsMap(map).defaultAi);
          }}>
            {RTS_MAP_IDS.map((map) => <option key={map} value={map}>{rtsMapName(map)}</option>)}
          </select></label>
          <label title={commander.passive}>主帅<select value={battle.sides.player.root} onChange={(event) => restart(battle.mapId, event.target.value as RtsRoot)}>
            {RTS_ROOTS.map((root) => <option key={root} value={root}>{rtsRootName(root)}</option>)}
          </select></label>
          <label>对手<select value={battle.ai} onChange={(event) => restart(battle.mapId, battle.sides.player.root, event.target.value as RtsAi)}>
            {Object.entries(RTS_AI_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label title="己方攻城伤害加成">攻城<select value={battle.bonus} onChange={(event) => restart(battle.mapId, battle.sides.player.root, battle.ai, Number(event.target.value) as RtsBonus)}>
            <option value={0}>0%</option><option value={0.1}>+10%</option><option value={0.15}>+15%</option>
          </select></label>
        </div>
      </header>

      <div className="rts-stage" ref={stage} data-map={battle.mapId}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
        onLostPointerCapture={(event) => { if (controls.press?.pointer === event.pointerId) controls.press = null; }}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="rts-score" aria-label="战局统计">
          <span data-side="player">我方 <b>{player.nodes}</b><small>{player.troops} 兵</small></span>
          <time aria-label="剩余时间" data-urgent={remaining <= 20}>{timeLabel(remaining)}</time>
          <span data-side="enemy"><small>{enemy.troops} 兵</small><b>{enemy.nodes}</b> 敌方</span>
        </div>
        {nodes.map((node) => (
          <button key={node.id} type="button" className="rts-point" style={{ left: `${node.x}%`, top: `${node.y}%` }}
            disabled={!!battle.result} aria-pressed={node.id === controls.selected}
            aria-label={`${node.name}，${OWNER_NAMES[node.owner]}，${Math.floor(node.troops)}/${nodeCapacity(node)} 兵，${node.level} 阶`}
            onClick={(event) => { if (event.detail === 0) chooseNode(node, true); }} />
        ))}
        {controls.armed && skillTarget(battle, controls.armed) === 'army' && battle.armies.filter((army) => army.side === 'player').map((army) => {
          const point = armyPosition(battle, army);
          return <button key={army.id} type="button" className="rts-point rts-army-target"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            aria-label={`由${battle.nodes[army.from].name}攻向${battle.nodes[army.to].name}的${army.troops}兵`}
            onClick={(event) => { if (event.detail === 0) applySkill(army.id); }} />;
        })}
        {selected?.owner === 'player' && !battle.result && (
          <div className="rts-orders" data-above={selected.y > 46} role="group" aria-label={`${selected.name}操作`}
            style={{ left: `clamp(96px, ${selected.x}%, calc(100% - 96px))`, top: `${selected.y}%` }}>
            <strong>{selected.name} <small>· {RTS_NODE_LABELS[selected.kind]} · {Math.floor(selected.troops)}/{nodeCapacity(selected)}</small></strong>
            {cost === undefined && selected.kind !== 'camp' ? <span>{selected.kind === 'shrine' ? '+4.5 香火/秒' : selected.kind === 'portal' ? '可派兵至敌后前哨' : '已达最高阶'}</span> :
              <div>
                {cost !== undefined && <button type="button" disabled={selected.troops < cost}
                  onClick={() => { upgradeNode(battle, selected.id); refresh(); }}>升阶 {cost}兵</button>}
                {selected.kind === 'camp' && <button type="button" disabled={selected.troops < conversionCost(battle, selected)}
                  onClick={() => { convertToTower(battle, selected.id); refresh(); }}>改塔 {conversionCost(battle, selected)}兵</button>}
              </div>}
            {nodeProduction(battle, selected) > 0 && <span>产兵 {Number(nodeProduction(battle, selected).toFixed(2))}/秒</span>}
          </div>
        )}
        <div className="rts-field-notes">
          <span>{commander.passive}</span>
          <span role="status">{hint}</span>
          <span>拖兵或依次点选据点</span>
        </div>
        {battle.result && (
          <div className="rts-result" role="status">
            <div>
              <p>{battle.time >= RTS_DURATION ? '时限已到 · 占点 70% / 兵力 30%' : '战局结束'}</p>
              <h2>{battle.result === 'player' ? '夺脉告捷' : battle.result === 'enemy' ? '演武落败' : '平分灵脉'}</h2>
              <p>{player.nodes} : {enemy.nodes} 据点　·　{player.troops} : {enemy.troops} 兵</p>
              <button type="button" onClick={() => restart()}>再战一局</button>
            </div>
          </div>
        )}
      </div>

      <footer className="rts-dock" aria-label="演武指令">
        <div className="rts-ratios" role="group" aria-label="派兵比例">
          {RATIOS.map((ratio) => <button key={ratio} type="button" aria-pressed={ratio === controls.ratio}
            onClick={() => { controls.ratio = ratio; refresh(); }}>{ratio * 100}%</button>)}
        </div>
        <div className="rts-faith" title="香火：自然回复 2.5/秒，每座神坛额外 +4.5/秒">
          <span><Flame size={13} aria-hidden="true" />{Math.floor(playerFaith.faith)}<small>/{RTS_FAITH_CAP}</small></span>
          <progress aria-label="香火" max={RTS_FAITH_CAP} value={playerFaith.faith} />
        </div>
        <div className="rts-skills">
          {(['minor', 'major'] as const).map((slot) => {
            const time = Math.ceil(playerFaith.readyAt[slot] - battle.time);
            const tip = commander[slot === 'minor' ? 'minorTip' : 'majorTip'];
            return <button key={slot} type="button" aria-label={`${commander[slot]}，${RTS_SKILLS[slot].cost} 香火，${tip}`}
              title={tip} aria-pressed={controls.armed === slot} disabled={!skillReady(battle, slot)} onClick={() => chooseSkill(slot)}>
              <span className="rts-skill-name">{commander[slot]}</span><span className="rts-skill-short">{commander[slot].slice(0, 2)}</span>
              <small>{time > 0 ? `${time}s` : RTS_SKILLS[slot].cost}</small>
            </button>;
          })}
        </div>
        <div className="rts-transport">
          <button type="button" aria-label={`倍速 ${controls.speed} 倍`} onClick={() => { controls.speed = controls.speed === 1 ? 1.5 : 1; refresh(); }}>
            {controls.speed}×
          </button>
          <button type="button" aria-label={controls.paused ? '继续' : '暂停'} title={controls.paused ? '继续' : '暂停'}
            disabled={!!battle.result} onClick={() => { controls.paused = !controls.paused; refresh(); }}>
            {controls.paused ? <span aria-hidden="true">▶</span> : <Pause size={15} />}
          </button>
          <button type="button" aria-label="重开" title="重开" onClick={() => restart()}><RotateCcw size={15} /></button>
        </div>
      </footer>
    </main>
  );
}

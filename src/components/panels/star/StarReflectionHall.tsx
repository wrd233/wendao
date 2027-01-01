import { CheckCircle2, Shield, Sparkles, Swords } from 'lucide-react';
import { DAO_LADDER, DAO_ORDINALS } from '../../../data/daoLadder';
import { STAR_CHESS_STAGES, STAR_REFLECTIONS, type StarTacticMode } from '../../../data/starGuardians';
import { starIconAsset } from '../../../data/towerEcology';
import { daoTier } from '../../../engine/daoLadderEngine';
import { canUseReflection, maxReflectionSlots, readStarGuardians } from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';
import { DaoGate } from '../../layout/SingularityEntry';

const TACTICS: readonly { id: StarTacticMode; name: string; desc: string }[] = [
  { id: 'balanced', name: '攻守均衡', desc: '护道人满怒立刻释放大招，稳步推进。' },
  { id: 'interrupt', name: '见兆打断', desc: '控场大能盯住妖王红圈预警留大打断。' },
  { id: 'protect', name: '贴身护主', desc: '全员收拢主角身侧，优先保血盾与救援。' },
];

export function StarReflectionHall() {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const starTier = daoTier(state, 'talent_sovereign');
  const refCap = maxReflectionSlots(state);
  const tiers = DAO_LADDER.talent_sovereign.tiers;

  return (
    <div className="sg-panel" data-local-scroll>
      {/* 星道七重证道总览 */}
      <section className="sg-card">
        <div className="sg-card-head">
          <div>
            <h3>星道七重 · 当前【{DAO_ORDINALS[starTier]}】（{starTier} / 7 重）</h3>
            <p className="sg-sub">与剑道、阵道、商道、宗道并列的完整 7 重路线：抽护道大能上阵，还能叠加锁妖塔战前【大道附身】！</p>
          </div>
          {starTier < 7 && <DaoGate id="talent_sovereign" tier={(starTier + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7} />}
        </div>
        <div className="sg-ladder-grid">
          {tiers.map(([name, , task, reward], idx) => {
            const num = idx + 1;
            const done = starTier >= num;
            const next = starTier + 1 === num;
            return (
              <div key={name} className={`sg-ladder-step ${done ? 'is-done' : next ? 'is-next' : ''}`}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {done && <CheckCircle2 size={13} color="#4fd1c5" aria-hidden />}
                  {num}重 · {name}
                </strong>
                <div style={{ fontSize: 11, color: '#a69f91', marginTop: 3 }}>{task}</div>
                <div style={{ fontSize: 11, color: '#e5b95c', marginTop: 3 }}>解锁：{reward}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 六大「诸道映星」跨道共鸣 */}
      <section className="sg-card">
        <div className="sg-card-head">
          <div>
            <h3>诸道映星（已激活 {sg.activeReflections.length} / {refCap} 槽）</h3>
            <p className="sg-sub">
              {refCap === 0
                ? '星道修到 4 重（宗师）开第 1 槽，6 重开双槽：把别的大道机制直接映射进护道小队，与爬塔【大道附身】同时叠加！'
                : '免费随时切换跨道共鸣（与锁妖塔战前【大道附身】独立叠加；剑道「剑星同鸣」与「孤星破军」二选一）。'}
            </p>
          </div>
        </div>
        <div className="sg-reflection-grid">
          {STAR_REFLECTIONS.map((ref) => {
            const active = sg.activeReflections.includes(ref.id);
            const allowed = canUseReflection(state, ref.id);
            return (
              <article key={ref.id} className={`sg-reflection-card ${active ? 'is-active' : ''}`}>
                <div className="sg-card-head" style={{ marginBottom: 4 }}>
                  <h3>星 × {ref.daoName} · {ref.name}</h3>
                  <span className="sg-rank-badge">{active ? '生效中' : allowed ? '可用' : `需${ref.daoName.slice(0, 2)}入门`}</span>
                </div>
                <p className="sg-sub" style={{ margin: 0 }}>{ref.tagline}</p>
                <ul>
                  {ref.effects.map((line) => <li key={line}>{line}</li>)}
                </ul>
                <button
                  type="button"
                  className={active ? 'ink-action' : allowed ? 'ink-primary' : 'ink-action'}
                  disabled={!active && !allowed}
                  onClick={() => state.toggleStarReflection(ref.id)}
                >
                  {active ? '卸下此映星' : allowed ? '激活映星法则' : '前置未达'}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* 战前 AI 战术指令（星道 5 重斗转星移） */}
      <section className="sg-card">
        <div className="sg-card-head">
          <div>
            <h3>战前星兆战术与「斗转星移」</h3>
            <p className="sg-sub">
              {starTier >= 5
                ? '已解锁战场主动技【斗转星移 (F 键)】：让护阵同伴移到首领身前，拉回气血见底的辅战同伴并齐发大招。'
                : '星道 5 重（大宗师）解锁战中【斗转星移】与精细 AI 战术指令，当前可提前预设。'}
            </p>
          </div>
          <span className="ink-tag ink-tag-gold sg-inline-row">
            <img src={starIconAsset('star_talisman')} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
            F 键斗转星移
          </span>
        </div>
        <div className="sg-pool-tabs">
          {TACTICS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="sg-pool-tab"
              aria-selected={sg.tactic === t.id}
              onClick={() => state.setStarTactic(t.id)}
            >
              <strong>{t.name}</strong>
              <small>{t.desc}</small>
            </button>
          ))}
        </div>
      </section>

      {/* 星穹棋局试炼 6 关（星道 5 重实证） */}
      <section className="sg-card">
        <div className="sg-card-head">
          <div>
            <h3>星穹棋局试炼（已破 {sg.chessCleared} / 6 关）</h3>
            <p className="sg-sub">{sg.chessCleared < STAR_CHESS_STAGES.length ? '下次从第 ' + (sg.chessCleared + 1) + ' 关继续' : '棋局已通，可看旧阵'}。不下棋也照常吐纳。</p>
          </div>
        </div>
        <div className="sg-ladder-grid">
          {STAR_CHESS_STAGES.map((st) => {
            const done = sg.chessCleared >= st.stage;
            const next = sg.chessCleared + 1 === st.stage;
            const canTry = next && (sg.activeSquad.length > 0 || sg.activeReflections.length > 0);
            return (
              <div key={st.stage} className={`sg-ladder-step ${done ? 'is-done' : next ? 'is-next' : ''}`}>
                <strong>第 {st.stage} 关 · {st.name}</strong>
                <div style={{ fontSize: 11, color: '#a69f91', marginTop: 3 }}>守关：{st.enemyName} · {st.desc}</div>
                <div className="sg-inline-row" style={{ fontSize: 11, color: '#4fd1c5', marginTop: 4, flexWrap: 'wrap' }}>
                  <img src={starIconAsset('star_talisman')} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                  <span>×{st.rewardTokens}</span>
                  <img src={starIconAsset('natal_gu_core')} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                  <span>精粹 ×{'rewardMortalGu' in st ? st.rewardMortalGu : 'rewardImmortalGu' in st ? st.rewardImmortalGu : st.rewardVenerableGu}</span>
                </div>
                <div style={{ marginTop: 6 }}>
                  {done ? (
                    <span style={{ fontSize: 11, color: '#4fd1c5' }}>已通关 ✓</span>
                  ) : next ? (
                    <button type="button" className="ink-primary" style={{ width: '100%', minHeight: 30, fontSize: 12 }}
                      disabled={!canTry} onClick={() => state.completeStarChessStage(st.stage)}>
                      <Swords size={12} aria-hidden />{canTry ? '入局破阵' : '先编入护道人'}
                    </button>
                  ) : (
                    <span style={{ fontSize: 11, color: '#7a7468' }}><Shield size={11} aria-hidden /> 需先通上一关</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 8, fontSize: 11, color: '#9c9588' }}>
          <Sparkles size={12} aria-hidden /> 提示：破关后请星令与三档仙蛊精粹直接入库，随时去「请星」和「护道」拉满质变！
        </div>
      </section>
    </div>
  );
}

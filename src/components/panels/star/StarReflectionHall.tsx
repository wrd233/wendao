import { CheckCircle2, Shield, Sparkles, Swords } from 'lucide-react';
import { DAO_LADDER, DAO_ORDINALS } from '../../../data/daoLadder';
import { STAR_CHESS_STAGES, STAR_REFLECTIONS, type StarTacticMode } from '../../../data/starGuardians';
import { starIconAsset } from '../../../data/towerEcology';
import { daoTier } from '../../../engine/daoLadderEngine';
import { canUseReflection, maxReflectionSlots, readStarGuardians } from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';
import { DaoGate } from '../../layout/SingularityEntry';
import { Action, JadeControl, JadeLedger } from '../../system';
import '../../../styles/scenes/armory.css';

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
    <section className="wd-subhall-stage" data-ui="v16" data-scene="armory" data-subhall="reflection" aria-label="映星台">
      <div className="wd-scroll-layout">
        <div className="wd-subhall-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
            <img className="wd-subhall-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
          </picture>
          <div className="wd-subhall-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-subhall-rail-offset" data-local-scroll="" aria-label="星道总览">
          <div className="wd-subhall-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>星道证道</span>
            <strong className="wd-t4">{DAO_ORDINALS[starTier]}（{starTier}/7 重）</strong>
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
              已激活映星 {sg.activeReflections.length} / {refCap} 槽 · 棋局已破 {sg.chessCleared} / 6 关
            </p>
            {starTier < 7 && <DaoGate id="talent_sovereign" tier={(starTier + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7} />}
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-subhall-scroll" data-local-scroll="">
            <section className="wd-subhall-card">
              <div className="wd-subhall-card-head">
                <div>
                  <h3 className="wd-t4" style={{ margin: 0 }}>星道七重 · {DAO_ORDINALS[starTier]}（{starTier} / 7 重）</h3>
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: '4px 0 0' }}>
                    抽护道大能上阵，并可叠加锁妖塔战前大道附身。
                  </p>
                </div>
                {starTier < 7 && <DaoGate id="talent_sovereign" tier={(starTier + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7} />}
              </div>
              <div className="wd-subhall-grid-2">
                {tiers.map(([name, , task, reward], idx) => {
                  const num = idx + 1;
                  const done = starTier >= num;
                  return (
                    <div key={name} className="wd-subhall-row" style={{ alignItems: 'flex-start' }}>
                      <div className="wd-subhall-row-meta">
                        <strong className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {done && <CheckCircle2 size={13} color="var(--wd-jade)" aria-hidden="true" />}
                          {num}重 · {name}
                        </strong>
                        <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{task}</span>
                        <span className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>解锁：{reward}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="wd-subhall-card">
              <div className="wd-subhall-card-head">
                <h3 className="wd-t4" style={{ margin: 0 }}>诸道映星（已激活 {sg.activeReflections.length} / {refCap} 槽）</h3>
              </div>
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                {refCap === 0
                  ? '星道修到 4 重（宗师）开第 1 槽，6 重开双槽：把别的大道机制映射进护道小队，与爬塔大道附身同时叠加。'
                  : '免费随时切换跨道共鸣（与锁妖塔战前大道附身独立叠加；剑星同鸣与孤星破军二选一）。'}
              </p>
              <div className="wd-subhall-grid-2">
                {STAR_REFLECTIONS.map((ref) => {
                  const active = sg.activeReflections.includes(ref.id);
                  const allowed = canUseReflection(state, ref.id);
                  return (
                    <article key={ref.id} className="wd-subhall-card" style={{ background: 'var(--wd-silk)', padding: 'var(--wd-space-12)' }}>
                      <div className="wd-subhall-card-head">
                        <strong className="wd-t2">星 × {ref.daoName} · {ref.name}</strong>
                        <span className="wd-subhall-tag" data-tone={active ? 'jade' : allowed ? 'gold' : undefined}>
                          {active ? '生效中' : allowed ? '可用' : `需${ref.daoName.slice(0, 2)}入门`}
                        </span>
                      </div>
                      <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>{ref.tagline}</p>
                      <ul style={{ margin: 0, paddingLeft: 16 }} className="wd-t1">
                        {ref.effects.map((line) => <li key={line}>{line}</li>)}
                      </ul>
                      <Action
                        tone={active ? 'secondary' : allowed ? 'battle' : 'secondary'}
                        size="compact"
                        fullWidth
                        verb={active ? '卸下映星' : allowed ? '激活映星' : '前置未达'}
                        state={!active && !allowed ? 'disabled' : 'idle'}
                        onIntent={() => state.toggleStarReflection(ref.id)}
                      />
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="wd-subhall-card">
              <div className="wd-subhall-card-head">
                <h3 className="wd-t4" style={{ margin: 0 }}>战前星兆战术与斗转星移</h3>
                <span className="wd-subhall-tag" data-tone="gold">
                  <img src={starIconAsset('star_talisman')} style={{ width: 14, height: 14 }} alt="" aria-hidden="true" />
                  F 键斗转星移
                </span>
              </div>
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                {starTier >= 5
                  ? '已解锁战场主动技斗转星移（F 键）：让护阵同伴移到首领身前，拉回气血见底的辅战同伴并齐发大招。'
                  : '星道 5 重（大宗师）解锁战中斗转星移与精细战术指令，当前可提前预设。'}
              </p>
              <JadeControl
                kind="single"
                label="护道战术倾向"
                value={sg.tactic}
                options={TACTICS.map((t) => ({ value: t.id, label: t.name, subLabel: t.desc }))}
                onDraft={(next) => state.setStarTactic(next)}
              />
            </section>

            <section className="wd-subhall-card">
              <div className="wd-subhall-card-head">
                <h3 className="wd-t4" style={{ margin: 0 }}>星穹棋局试炼（已破 {sg.chessCleared} / 6 关）</h3>
              </div>
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                {sg.chessCleared < STAR_CHESS_STAGES.length ? `下次从第 ${sg.chessCleared + 1} 关继续` : '棋局已通，可看旧阵'}。不下棋也照常吐纳。
              </p>
              <div className="wd-subhall-grid-2">
                {STAR_CHESS_STAGES.map((st) => {
                  const done = sg.chessCleared >= st.stage;
                  const next = sg.chessCleared + 1 === st.stage;
                  const canTry = next && (sg.activeSquad.length > 0 || sg.activeReflections.length > 0);
                  const guReward = 'rewardMortalGu' in st ? st.rewardMortalGu : 'rewardImmortalGu' in st ? st.rewardImmortalGu : st.rewardVenerableGu;
                  return (
                    <div key={st.stage} className="wd-subhall-card" style={{ background: 'var(--wd-silk)', padding: 'var(--wd-space-12)' }}>
                      <strong className="wd-t2">第 {st.stage} 关 · {st.name}</strong>
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>守关：{st.enemyName} · {st.desc}</span>
                      <span className="wd-t1 wd-num" style={{ color: 'var(--wd-jade)' }}>
                        请星令 ×{st.rewardTokens} · 仙蛊精粹 ×{guReward}
                      </span>
                      {done ? (
                        <span className="wd-subhall-tag" data-tone="jade">已通关 ✓</span>
                      ) : next ? (
                        <Action
                          tone="battle"
                          size="compact"
                          fullWidth
                          icon={<Swords size={13} aria-hidden="true" />}
                          verb={canTry ? '入局破阵' : '先编入护道人'}
                          state={canTry ? 'idle' : 'disabled'}
                          onIntent={() => state.completeStarChessStage(st.stage)}
                        />
                      ) : (
                        <span className="wd-t1" style={{ color: 'var(--wd-quiet)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Shield size={12} aria-hidden="true" />需先通上一关
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Sparkles size={12} aria-hidden="true" />破关后请星令与三档仙蛊精粹直接收好，可随时赴请星台与护道名册使用。
              </p>
            </section>
          </div>
        </div>

        <aside className="wd-scroll-right wd-subhall-rail-offset" data-local-scroll="" aria-label="映星说明">
          <JadeLedger
            mode="inline"
            subject="映星台"
            snapshot={`星道 ${starTier} 重 · 映星 ${sg.activeReflections.length}/${refCap} 槽`}
            sections={[
              {
                id: 'reflection-notes',
                title: '跨道共鸣',
                content: (
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                    诸道映星免费随时切换，棋局试炼可分次推进，离席不误吐纳。
                  </p>
                ),
              },
            ]}
          />
        </aside>
      </div>
    </section>
  );
}

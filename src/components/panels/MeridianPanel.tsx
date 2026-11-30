import { useState } from 'react';
import { Flame, Sparkles, Swords, Wind } from 'lucide-react';
import { MERIDIAN_NODES } from '../../data/meridians';
import { getRealmByIndex, REALMS } from '../../data/realms';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { meetsBreakthroughRequirements } from '../../engine/tribulationEngine';
import type { StatId, StatModifier } from '../../types/modifiers';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';

const STAT_LABELS: Partial<Record<StatId, string>> = {
  qiPerSec: '吐纳灵气',
  swordDamage: '飞剑伤害',
  swordCount: '飞剑数量',
  swordAttackSpeed: '飞剑攻速',
  critChance: '暴击率',
  spiritPerSec: '神识恢复',
  spiritMax: '神识上限',
  alchemyQualityBonus: '成丹率',
};

function describeModifier({ stat, bucket, value }: StatModifier): string {
  const percentage = bucket === 'additive' || stat === 'critChance' || stat === 'alchemyQualityBonus';
  const perSecond = bucket === 'flat' && (stat === 'spiritPerSec' || stat === 'qiPerSec');
  const amount = percentage ? `+${Math.round(value * 100)}%` : bucket === 'more' ? `×${value}` : `+${value}`;
  return `${STAT_LABELS[stat] ?? stat} ${amount}${perSecond ? '/秒' : ''}`;
}

export function MeridianPanel() {
  const state = useGameStore();
  const stats = computeDerivedStats(state);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const req = realm.breakthroughReq;

  const canBreakthrough = meetsBreakthroughRequirements(state);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const inspected = MERIDIAN_NODES.find((node) => node.id === (hovered ?? focused));
  const unlocked = new Set(state.unlockedMeridians);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 左侧：可交互经脉周天图 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-7 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] tracking-wider">经脉周天图</h2>
            <p className="text-xs text-[#948e82]">冲开三条支脉后点亮百会，小周天使吐纳 ×1.6。</p>
          </div>
          <button
            onClick={() => state.manualMeditate()}
            className="px-3.5 py-2 rounded-lg bg-[#4fd1c5]/15 border border-[#4fd1c5]/50 text-[#4fd1c5] hover:bg-[#4fd1c5]/25 transition text-sm cursor-pointer"
          >
            吐纳引气 +{formatNumber(Math.max(6, stats.qiPerSec * 1.4))}
          </button>
        </div>

        {/* 灵气导流开关 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#948e82]">周天导流偏向：</span>
          {[
            { id: 'qi', label: '吐纳灵海 (+35%灵气)', icon: Wind },
            { id: 'sword', label: '剑心锋芒 (+40%剑伤)', icon: Swords },
            { id: 'spirit', label: '泥丸悟道 (+50%神识)', icon: Sparkles },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = state.meridianFlowFocus === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => state.setMeridianFlowFocus(opt.id as 'qi' | 'sword' | 'spirit')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border transition cursor-pointer ${
                  active
                    ? 'border-[#e5b95c] bg-[#e5b95c]/15 text-[#f6d98c]'
                    : 'border-white/10 bg-black/20 text-[#948e82] hover:text-[#eae3d2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="meridian-map">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
            <ellipse cx="50" cy="52" rx="32" ry="42" className="meridian-aura" />
            <ellipse cx="50" cy="52" rx="43" ry="45" className="meridian-aura" />
            {MERIDIAN_NODES.flatMap((node) => node.parents.map((id, index) => {
              const parent = MERIDIAN_NODES.find((candidate) => candidate.id === id)!;
              const lit = unlocked.has(node.id) && unlocked.has(id);
              const d = `M${parent.x} ${parent.y} Q${node.x} ${parent.y - 9} ${node.x} ${node.y}`;
              return (
                <g key={`${id}-${node.id}`} className={lit ? 'meridian-channel lit' : 'meridian-channel'}>
                  <path d={d} />
                  {lit && (
                    <circle r="0.77" className="meridian-flow">
                      <animateMotion path={d} dur={`${1.8 + index * 0.22}s`} repeatCount="indefinite" />
                    </circle>
                  )}
                </g>
              );
            }))}
          </svg>

          {MERIDIAN_NODES.map((node) => {
            const open = unlocked.has(node.id);
            const ready = node.parents.every((id) => unlocked.has(id)) && state.qi >= node.qiCost;
            return (
              <button
                key={node.id}
                onClick={() => state.unlockMeridian(node.id)}
                onPointerEnter={() => setHovered(node.id)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setFocused(node.id)}
                onBlur={() => setFocused(null)}
                aria-disabled={open || !ready}
                aria-describedby={inspected?.id === node.id ? 'meridian-detail' : undefined}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                className={`meridian-node ${open ? 'open' : ready ? 'ready' : ''}`}
              >
                {node.name}
                {!open && <span className="num-tabular">{formatNumber(node.qiCost)} 灵气</span>}
              </button>
            );
          })}
          {inspected && (
            <div id="meridian-detail" role="tooltip" className={`meridian-detail ${inspected.y < 50 ? 'at-bottom' : ''}`}>
              <strong>{inspected.name}</strong>
              <p>{inspected.modifiers.map(describeModifier).join('、')}</p>
              <p className="text-[#b5ad9d]">
                {unlocked.has(inspected.id) ? '已贯通' : `需 ${inspected.qiCost} 灵气`}
                {inspected.parents.length > 0 && ` · 前置 ${inspected.parents.map((id) => {
                  const parent = MERIDIAN_NODES.find((node) => node.id === id)!;
                  return `${parent.name}${unlocked.has(id) ? ' ✓' : ''}`;
                }).join('、')}`}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 右侧：境界突破与跨系统战力总览 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="ink-seal px-2 py-0.5 rounded text-[11px]">{realm.stageLabel}</span>
              <h2 className="text-xl font-bold text-[#e5b95c] mt-1.5">{realm.name}</h2>
            </div>
            {state.goldenCoreGrade > 0 && (
              <div className="px-2.5 py-1 rounded border border-[#e5b95c]/60 bg-[#e5b95c]/15 text-[#f7dc8e] text-xs">
                {state.goldenCoreGrade}品金丹
              </div>
            )}
          </div>
          <p className="text-xs text-[#c7c0b0] leading-relaxed">{realm.description}</p>

          {/* 当前导出核心面板 */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded bg-black/25 border border-white/5">
              <div className="text-[#948e82]">灵气吐纳流速</div>
              <div className="text-sm text-[#4fd1c5] font-semibold num-tabular mt-0.5">
                +{formatNumber(stats.qiPerSec)}/秒
              </div>
            </div>
            <div className="p-2.5 rounded bg-black/25 border border-white/5">
              <div className="text-[#948e82]">飞剑规模与威力</div>
              <div className="text-sm text-[#eae3d2] font-semibold num-tabular mt-0.5">
                {stats.swordCount} 剑 · {formatNumber(stats.swordDamage)} 伤
              </div>
            </div>
            <div className="p-2.5 rounded bg-black/25 border border-white/5">
              <div className="text-[#948e82]">丹毒反噬乘区</div>
              <div className="text-sm text-[#c084fc] font-semibold num-tabular mt-0.5">
                ×{stats.poisonDamageMultiplier.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded bg-black/25 border border-white/5">
              <div className="text-[#948e82]">洞府灵脉炮 DPS</div>
              <div className="text-sm text-[#e5b95c] font-semibold num-tabular mt-0.5">
                {formatNumber(stats.caveLaserDps)}/秒
              </div>
            </div>
          </div>

          {/* 下一境界突破条件 */}
          {nextRealm && (
            <div className="p-3.5 rounded-lg bg-black/30 border border-[#e5b95c]/25 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#e5b95c] font-semibold">
                <span className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4" />
                  破境目标：{nextRealm.name}
                </span>
              </div>
              <ul className="space-y-1 text-[#c7c0b0] num-tabular">
                <li className={state.qi >= req.qi ? 'text-[#4ade80]' : ''}>
                  • 灵气储备：{formatNumber(state.qi)} / {formatNumber(req.qi)}
                </li>
                {req.spiritMin > 0 && (
                  <li className={state.spirit >= req.spiritMin ? 'text-[#4ade80]' : ''}>
                    • 神识底蕴：{formatNumber(state.spirit)} / {formatNumber(req.spiritMin)}
                  </li>
                )}
                {req.requireSmallCycle && (
                  <li className={state.unlockedMeridians.includes('small_cycle') ? 'text-[#4ade80]' : ''}>
                    • 打通【百会·小周天】经脉闭环
                  </li>
                )}
                {req.minTowerWave && (
                  <li className={state.bestTowerWave >= req.minTowerWave ? 'text-[#4ade80]' : ''}>
                    • 秘境/锁妖塔最高纪录：{state.bestTowerWave} / 第 {req.minTowerWave} 层
                  </li>
                )}
                {req.minCaveQi && (
                  <li className={stats.caveQiPerSec >= req.minCaveQi ? 'text-[#4ade80]' : ''}>
                    • 洞府聚灵：{formatNumber(stats.caveQiPerSec)} / {req.minCaveQi} 每秒
                  </li>
                )}
                {req.minCodexCount && (
                  <li className={state.discoveredCodex.length >= req.minCodexCount ? 'text-[#4ade80]' : ''}>
                    • 万象仙录：{state.discoveredCodex.length} / {req.minCodexCount} 条
                  </li>
                )}
                {req.minFaith && (
                  <li className={state.sect.faith >= req.minFaith ? 'text-[#4ade80]' : ''}>
                    • 宗门香火：{formatNumber(state.sect.faith)} / {formatNumber(req.minFaith)}
                  </li>
                )}
                {req.minControlledVeins && (
                  <li className={state.sect.controlledVeins.length >= req.minControlledVeins ? 'text-[#4ade80]' : ''}>
                    • 宗门灵脉：{state.sect.controlledVeins.length} / {req.minControlledVeins} 处
                  </li>
                )}
                {req.minInscribedRelics && (
                  <li className={Object.keys(state.relicInscriptions).length >= req.minInscribedRelics ? 'text-[#4ade80]' : ''}>
                    • 天劫淬铭：{Object.keys(state.relicInscriptions).length} / {req.minInscribedRelics} 件
                  </li>
                )}
                {req.spiritStones && (
                  <li className={state.spiritStones >= req.spiritStones ? 'text-[#4ade80]' : ''}>
                    • 消耗灵石：{formatNumber(state.spiritStones)} / {formatNumber(req.spiritStones)}
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        {nextRealm && (
          <button
            onClick={() => state.attemptBreakthrough()}
            disabled={!canBreakthrough}
            className={`w-full py-3 rounded-lg font-semibold tracking-widest transition ${
              canBreakthrough
                ? 'bg-gradient-to-r from-[#b8892d] via-[#e5b95c] to-[#b8892d] text-[#111318] shadow-[0_0_24px_rgba(229,185,92,0.4)] hover:brightness-110 cursor-pointer'
                : 'bg-white/5 border border-white/10 text-[#726d63] cursor-not-allowed'
            }`}
          >
            {canBreakthrough ? `${nextRealm.tribulation ? '引雷破境' : '凝气破境'} · 晋升 ${nextRealm.name}` : '底蕴未足，继续修行'}
          </button>
        )}
      </section>
    </div>
  );
}

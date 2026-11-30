import { BookOpen, Flame, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, PILLS } from '../../data/pills';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode } from '../../types/game';
import { formatNumber } from '../../utils/format';

export function AlchemyPanel() {
  const state = useGameStore();
  const stats = computeDerivedStats(state);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 左侧：控火炼丹 & 丹药吞服（丹毒博弈） */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-[#e5534b]" /> 控火丹房 & 丹毒博弈
            </h2>
            <p className="text-xs text-[#948e82]">
              正统用文火+神识压炉出极品；邪修可故意魔火/水克火猛造废丹叠【丹毒】引爆伤害！
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#948e82]">当前丹毒</div>
            <div className="text-base font-bold text-[#c084fc] num-tabular flex items-center gap-1 justify-end">
              <Skull className="w-4 h-4" /> {Math.floor(state.pillToxicity)} 层
            </div>
          </div>
        </div>

        {/* 火候策略 */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          {(
            [
              { id: 'gentle', label: '文火温养', desc: '稳健高成丹' },
              { id: 'fierce', label: '武火猛炼', desc: '搏双倍极品' },
              { id: 'demonic', label: '魔火淬毒', desc: '狂产废丹叠毒' },
            ] as { id: FireMode; label: string; desc: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => state.setFireMode(f.id)}
              className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                state.alchemy.fireMode === f.id
                  ? 'border-[#e5534b] bg-[#e5534b]/15 text-[#fecaca]'
                  : 'border-white/10 bg-black/25 text-[#948e82]'
              }`}
            >
              <div className="font-semibold">{f.label}</div>
              <div className="text-[10px] opacity-80">{f.desc}</div>
            </button>
          ))}
        </div>

        {/* 丹方列表 */}
        <div className="space-y-2">
          {CRAFTABLE_PILLS.map((p) => {
            const active = state.alchemy.selectedRecipeId === p.id;
            const ingText = Object.entries(p.ingredients)
              .map(([hid, need]) => `${HERB_MAP[hid]?.name ?? hid} ${state.herbs[hid] ?? 0}/${need}`)
              .join(' + ');
            return (
              <button
                key={p.id}
                onClick={() => state.selectRecipe(p.id)}
                className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer ${
                  active
                    ? 'border-[#e5b95c] bg-[#e5b95c]/12'
                    : 'border-white/10 bg-black/25 hover:border-white/20'
                }`}
              >
                <div className="flex justify-between font-semibold text-[#eae3d2]">
                  <span>{p.name}</span>
                  <span className="text-[11px] text-[#4fd1c5]">{ingText}</span>
                </div>
                <div className="text-[11px] text-[#948e82] mt-0.5">{p.description}</div>
              </button>
            );
          })}
        </div>

        {/* 开炉、神识压炉与自动丹房 */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => state.craftPillNow()}
            className="flex-1 py-2.5 rounded-lg bg-[#e5534b]/20 border border-[#e5534b]/60 text-[#fecaca] hover:bg-[#e5534b]/30 text-sm font-semibold cursor-pointer"
          >
            手动开炉炼丹
          </button>
          <button
            onClick={() => state.suppressFurnaceWithSpirit()}
            className="px-3 py-2.5 rounded-lg bg-[#4fd1c5]/15 border border-[#4fd1c5]/50 text-[#a7f3d0] hover:bg-[#4fd1c5]/25 text-xs flex items-center gap-1 cursor-pointer"
            title="消耗神识强行镇压炉火，必出成品灵丹"
          >
            <ShieldAlert className="w-4 h-4" /> 神识压炉
          </button>
          <button
            onClick={() => state.toggleAutoCraft()}
            className={`px-3 py-2.5 rounded-lg border text-xs cursor-pointer ${
              state.alchemy.autoCraft
                ? 'border-[#e5b95c] bg-[#e5b95c]/20 text-[#f8de92]'
                : 'border-white/15 bg-black/30 text-[#948e82]'
            }`}
          >
            自动流水线：{state.alchemy.autoCraft ? '开' : '关'}
          </button>
        </div>

        {/* 丹药库存与吞服 */}
        <div className="border-t border-white/10 pt-3 space-y-2">
          <div className="text-xs text-[#948e82]">丹药玉瓶（点击吞服）</div>
          <div className="grid grid-cols-2 gap-2">
            {PILLS.map((p) => {
              const count = state.pills[p.id] ?? 0;
              return (
                <button
                  key={p.id}
                  disabled={count <= 0}
                  onClick={() => state.consumePill(p.id)}
                  className={`p-2 rounded border text-left text-xs transition ${
                    count > 0
                      ? 'border-[#e5b95c]/35 bg-black/35 hover:bg-[#e5b95c]/15 cursor-pointer'
                      : 'border-white/5 bg-black/15 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="flex justify-between font-medium">
                    <span className={p.isWaste ? 'text-[#c084fc]' : 'text-[#eae3d2]'}>{p.name}</span>
                    <span className="num-tabular text-[#e5b95c]">×{count}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 右侧：流派功法组装 & 本命法宝温养 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-6 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> 流派功法组装（最多装配 3 部）
            </h3>
            <span className="text-xs text-[#948e82] num-tabular">
              已装配 {state.equippedTechniques.length}/3
            </span>
          </div>

          <div className="space-y-2">
            {TECHNIQUES.map((t) => {
              const unlocked = state.unlockedTechniques.includes(t.id);
              const equipped = state.equippedTechniques.includes(t.id);
              return (
                <div
                  key={t.id}
                  className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                    equipped
                      ? 'border-[#4fd1c5] bg-[#4fd1c5]/10'
                      : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#eae3d2]">{t.name}</span>
                    {unlocked ? (
                      <button
                        onClick={() => state.toggleEquipTechnique(t.id)}
                        className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                          equipped
                            ? 'bg-[#4fd1c5]/25 text-[#ccfbf1]'
                            : 'bg-white/10 text-[#c7c0b0] hover:bg-white/20'
                        }`}
                      >
                        {equipped ? '已运转（卸下）' : '运转此功'}
                      </button>
                    ) : (
                      <button
                        onClick={() => state.unlockTechnique(t.id)}
                        disabled={state.spiritStones < t.unlockCostStones}
                        className="px-2.5 py-1 rounded bg-[#e5b95c]/20 border border-[#e5b95c]/50 text-[#f8de92] disabled:opacity-40 cursor-pointer"
                      >
                        参悟（{t.unlockCostStones} 灵石）
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#a7a194]">{t.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 本命法宝与温养灵性 */}
        <div className="border-t border-white/10 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> 本命法宝 & 温养器灵（最多装备 2 件）
            </h3>
            <span className="text-xs text-[#948e82]">秘境第 6 / 12 层或离线扫荡掉落古宝</span>
          </div>

          <div className="space-y-2">
            {RELICS.map((r) => {
              const owned = state.ownedRelics.includes(r.id);
              const equipped = state.equippedRelics.includes(r.id);
              const exp = Math.floor(state.relicSpiritExp[r.id] ?? 0);
              const spiritLv = Math.floor(Math.sqrt(exp / 25));
              return (
                <div
                  key={r.id}
                  className={`p-3 rounded-lg border text-xs ${
                    !owned
                      ? 'border-white/5 bg-black/15 opacity-50'
                      : equipped
                        ? 'border-[#e5b95c] bg-[#e5b95c]/10'
                        : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#eae3d2]">
                      {r.name}{' '}
                      {owned && (
                        <span className="text-[10px] text-[#4fd1c5]">
                          器灵 Lv.{spiritLv}（灵性 {exp}）
                        </span>
                      )}
                    </span>
                    {owned ? (
                      <button
                        onClick={() => state.toggleEquipRelic(r.id)}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                      >
                        {equipped ? '已祭出' : '祭出法宝'}
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#948e82]">未获得</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#948e82] mt-1">{r.description}</p>
                </div>
              );
            })}
          </div>

          {/* 实时跨系统黑科技桥接监控 */}
          <div className="p-2.5 rounded bg-black/35 border border-[#c084fc]/30 text-[11px] text-[#d8b4fe] space-y-0.5 num-tabular">
            <div>跨系统联动桥接实时生效：</div>
            <div>• 丹毒反噬独立乘区：×{stats.bridges.poisonMultiplierFromToxicity.toFixed(2)}</div>
            <div>• 洞府灵脉炮基础真伤：{formatNumber(stats.bridges.laserDpsFromCaveQi)} DPS</div>
          </div>
        </div>
      </section>
    </div>
  );
}

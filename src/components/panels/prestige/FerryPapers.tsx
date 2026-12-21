import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { readLifetime, resolveOriginal, inHand } from '../../../engine/natalCraft/lifetime/core';
import { nameOf, mark } from '../../relic/reading';
import { ChevronRight } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADE_MAP, DESTINY_MAP } from '../../../data/destinies';
import { yearLabel } from '../../../engine/chronicle/chronology';
import { INTERVAL_YEARS, worldYear } from '../../../engine/chronicle/livesClock';
import { fruitProspects, orchardEffect } from '../../../engine/prestige/course';
import { ferryBenefits } from '../../../engine/prestige/ferry';
import { packedInheritance, prestigeBreakdown } from '../../../engine/prestigeEngine';
import type { GameState } from '../../../types/game';
import { useSceneUi } from '../../layout/SceneUi';
import { InkSheet } from '../../modals/InkSheet';
import { InkDialog } from '../../modals/InkDialog';

export function FerryMirror({ state, available, onSail }: {
  state: GameState;
  available: boolean;
  onSail: () => void;
}) {
  const { closeSheet, navigateTo, memory } = useSceneUi();
  const book = readLifetime(state);
  const { fruits, crossRealmFruits } = prestigeBreakdown(state);
  const bag = packedInheritance(state);
  const count = bag.inheritedCurios.length + bag.inheritedRelicIds.length +
    bag.inheritedStarCores.length + Number(!!bag.inheritedSpiritFire);
  return <InkSheet id="prestige:preview" title="轮回推演镜" eyebrow="镜中所见，尚未发生">
    <div className="ferry-preview" data-guide="rebirth-preview" tabIndex={-1}>
      {available ? <>
        <p>若此刻渡江，将在天地{yearLabel(worldYear(state) + INTERVAL_YEARS)}再入人间。</p>
        <p className="ferry-earn">本世可得 <b>+{fruits}</b> 道果<span>届时共有 {state.daoFruits + fruits} 枚</span></p>
        {crossRealmFruits > 0 && <small>其中有 {crossRealmFruits} 枚，来自越境实证。</small>}
      </> : <p>此刻尚不能登舟，可先看一看旧路。</p>}
      <p>来世从炼气起。历世器谱与《长生录》仍在，{count ? '已挑好 ' + count + ' 件随身物。' : '行囊尚空。'}</p>
      <details data-carry-book="">
        <summary>随身与暂别 · 按印记查看</summary>
        <p>随身的原件先成虚影。其余留在此世，重获同名器也不会继承旧印。临行赠物另按托付交予弟子。</p>
        {book.items.filter(inHand).map(o=>{
          const carried=bag.inheritedRelicIds.some(id=>(book.carry?.[id]??resolveOriginal(book,id)?.id)===o.id);
          return <button key={o.id} type="button" disabled={!state.unlockedSystems.includes('gear')}
            onClick={()=>{memory.current.set('exact-original',o.id);navigateTo('gear')}}>
            {carried?'随身':'不随身'} · {nameOf({...o,fullName:RELIC_MAP[o.species]?.name??'佚名'})} · {mark(o)} ›
          </button>;
        })}
      </details>
      <h3>若先走一条熟路</h3>
      {fruitProspects(state, fruits).map(p => <div key={p.id} className="ferry-option">
        <strong>{p.name}</strong>
        <em>{p.paid ? '已悟' : p.need > 0 ? '尚缺 ' + p.need + ' 枚' : '可用 ' + p.cost + ' 枚参悟'}</em>
        <p>{ferryBenefits[p.id]}</p>
      </div>)}
      <small>各路分开推演。择命若用了道果，留下的便少些。</small>
    </div>
    <div className="sheet-actions">
      <button type="button" className="ink-action" onClick={closeSheet}>再留一程</button>
      {available && <button type="button" className="ink-primary" onClick={onSail}>看看临行托付</button>}
    </div>
  </InkSheet>;
}

export function OrchardNote({ state, id }: { state: GameState; id: string }) {
  const effect = orchardEffect(state, id);
  return <div className="ferry-orchard-note">
    <p>{ferryBenefits[id]}</p>
    {effect && <p>{effect.label} · 此境所添 <b>{effect.current}</b>
      {effect.next !== null && <> → <b>{effect.next}</b></>}</p>}
  </div>;
}

const branches = [
  ['重走熟路', ['dao_auto_meridian', 'dao_qi_mult', 'dao_cave_blueprint']],
  ['登塔与闭关', ['dao_sword_mult', 'dao_spirit_cap', 'dao_offline_extend']],
  ['山门与行囊', ['dao_clone_slot', 'dao_sect_resonance', 'dao_core_pouch', 'dao_curio_pouch']],
] as const;

export function Orchard({ state }: { state: GameState }) {
  const { openSheet } = useSceneUi();
  return <InkSheet id="prestige:upgrades" title="历世道果树" eyebrow={'尚有 ' + state.daoFruits + ' 枚道果'}>
    {branches.map(([name, ids]) => <section key={name} className="ferry-branch">
      <h3>{name}</h3>
      {ids.map(id => {
        const item = DAO_UPGRADE_MAP[id];
        const lv = state.daoUpgrades[id] ?? 0;
        const cost = daoUpgradeCost(item, lv);
        const maxed = lv >= item.maxLevel;
        return <button type="button" key={id} data-ferry-fruit={id} data-ripe={!maxed && cost <= state.daoFruits}
          onClick={() => openSheet(`prestige:upgrade:${id}`)}>
          <span>{item.name}{lv > 0 && !maxed && <small> · 已悟 {lv} 阶</small>}</span>
          <em>{maxed ? '已圆满' : cost <= state.daoFruits ? cost + ' 枚可悟' : '还缺 ' + (cost - state.daoFruits) + ' 枚'}</em>
          <ChevronRight size={14} />
        </button>;
      })}
    </section>)}
  </InkSheet>;
}

export function FerryRules({ state, tier, available }: { state: GameState; tier: number; available: boolean }) {
  const { openSheet } = useSceneUi();
  const p = prestigeBreakdown(state);
  const destiny = state.activeDestinyId && DESTINY_MAP[state.activeDestinyId];
  const marks = [
    ['境界', p.realmScore], ['亲历塔层', p.towerScore], ['本世新见', p.codexScore], ['初破灵脉', p.veinScore],
    ['器上淬铭', p.inscriptionScore], ['地脉', p.leylineScore], ['剑匣', p.vaultScore], ['炼体', p.temperScore],
  ] as const;
  return <InkSheet id="prestige:rules" title="渡口拾遗" eyebrow="行囊、道果与旧卷">
    <div className="ferry-preview">
      <p>兵解后，境界、灵石与洞府要从头修起；道果、器谱、试炼勋章和《长生录》不散。带走的法宝先化作虚影，随修为渐次醒来。</p>
      {available && <details>
        <summary>本世的 {p.fruits} 枚道果从何而来？</summary>
        <p>境界与历练先计成分，再看金丹与历世劫数，取整后另添越境嘉奖。</p>
        <dl className="sheet-metrics">
          {marks.filter(([, value]) => value > 0).map(([name, value]) =>
            <div key={name}><dt>{name}</dt><dd>{+value.toFixed(2)} 分</dd></div>)}
          <div><dt>金丹</dt><dd>×{+p.coreMult.toFixed(3)}</dd></div>
          <div><dt>历世劫数</dt><dd>×{+p.calamityMult.toFixed(2)}</dd></div>
          {p.crossRealmFruits > 0 && <div><dt>越境嘉奖</dt><dd>另添 {p.crossRealmFruits} 枚</dd></div>}
        </dl>
      </details>}
    </div>
    <div className="ferry-pages">
      {available && <button type="button" onClick={() => openSheet('prestige:preview')}>轮回推演镜</button>}
      <button type="button" onClick={() => openSheet('prestige:inherit')}>轮回行囊</button>
      <button type="button" onClick={() => openSheet('prestige:trials')}>天道试炼</button>
      {tier > 1 && <button type="button" onClick={() => openSheet('prestige:chronicle')}>历世长卷</button>}
      {destiny && <button type="button" onClick={() => openSheet(`prestige:destiny:${destiny.id}`)}>命格 · {destiny.name}</button>}
      {state.realmIndex >= 2 && (state.sectLegacyPending || state.sectSteles.length > 0) &&
        <button type="button" onClick={() => openSheet('prestige:sect-legacy')}>祖庭遗泽</button>}
    </div>
  </InkSheet>;
}

/** A legacy milestone can point here at a minor breakthrough. A live
 * sheet must always have a matching dialog, a focus target and an exit. */
export function UnripeGate() {
  const { sheet, guide, followGuide, closeSheet } = useSceneUi();
  if (!sheet?.startsWith('prestige:ascension:')) return null;
  return <InkDialog sheetId={sheet} title="此境尚未圆满" onClose={closeSheet}>
    <div className="ink-dialog-body sheet-body">
      <p>先回丹田冲关。修至大乘圆满，再来叩门。</p>
      <button type="button" className="ink-primary" data-guide={guide?.anchor || 'ascend-start'}
        onClick={() => followGuide({ system: 'meridian', anchor: 'breakthrough', hint: '在丹田冲关，修至此境圆满' })}>
        回丹田冲关
      </button>
    </div>
  </InkDialog>;
}

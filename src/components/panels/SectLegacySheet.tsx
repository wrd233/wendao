import { DISCIPLE_TRAITS, SECT_STELE_LIMIT, SPIRIT_ROOTS, VEIN_MAP } from '../../data/sect';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { hereditaryVeinRates, sectElderSpeed, sectLegacyElderChoices, sectLegacyReward } from '../../engine/sectLegacyEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import { SheetItem } from '../visuals/ItemTile';
import sectPanelStyles from './sectPanel.css?inline';

export function SectLegacySheet({ id }: { id: 'sect:legacy' | 'prestige:sect-legacy' }) {
  const state = useGameStore();
  const { sectSteles, sectLegacyPending: pending, sectLegacySupplies: balance, sectLegacyElders: elders, hereditaryVeinId } = state;
  const choices = sectLegacyElderChoices(state);
  const reward = pending && !pending.claimed ? sectLegacyReward(pending.faith, pending.personalVeins) : balance;
  const ancestry = hereditaryVeinRates(state);
  const title = id === 'prestige:sect-legacy' ? '旧日祖庭遗泽' : '祖庭英灵谱';
  return <InkSheet id={id} title={title} eyebrow={`英灵道碑 ${sectSteles.length}/${SECT_STELE_LIMIT}`}>
    <style href="sect-panel" precedence="scene">{sectPanelStyles}</style>
    {pending && <>
      <SheetItem glyph={{ kind: 'scroll', tone: 'gold' }}>
        <strong>{pending.claimed ? '本世已领 · 绑定账户余量' : `第 ${pending.sourceLife} 世遗泽 · 筑基可领`}</strong>
        <p>灵石用于基础洞府，青灵草用于播种，器胚片用于一阶本命祭炼，参悟页用于弟子演练。</p>
      </SheetItem>
      <dl className="sheet-metrics">
        <div><dt>绑定灵石</dt><dd>{reward.stones}</dd></div>
        <div><dt>青灵草</dt><dd>{reward.grass}</dd></div>
        <div><dt>器胚片</dt><dd>{reward.fragments}</dd></div>
        <div><dt>参悟页</dt><dd>{reward.pages}</dd></div>
      </dl>
      {!pending.claimed && <div className="sheet-actions"><button className="ink-primary" disabled={state.realmIndex < 2}
        onClick={() => state.claimAncestralSupplies()}>领取祖庭遗泽</button></div>}
    </>}
    {state.sectCauldronLife !== null && <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}>
      <strong>万宗轮回鼎 · {singularitySeats(state) === 6 ? '尊印已启' : '尊印待启'}</strong>
      <p>铸鼎后的后续世，普通五印齐开时增设尊印，权重 20%。</p>
      {hereditaryVeinId && <p>世袭祖脉 · {VEIN_MAP[hereditaryVeinId].name} · {ancestry.faith ?
        `香火 ${formatNumber(ancestry.faith * 3600)}/时` : state.sect.controlledVeins.includes(hereditaryVeinId) ?
          '已并入本世亲占产线' : '开宗并亲夺玉壶浅脉后供奉'}</p>}
    </SheetItem>}
    {choices.length > 0 && <dl className="sheet-metrics">
      <div><dt>护道长老</dt><dd>{elders.length}/2</dd></div>
      <div><dt>农田与演练</dt><dd>×{Number(sectElderSpeed(state).toFixed(3))}</dd></div>
    </dl>}
    <div className="sheet-list" data-guide="sect-legacy">
      {sectSteles.map((stele) => <SheetItem key={stele.id} glyph={{ kind: 'figure', tone: 'violet' }}>
        <strong>{stele.name} · 第 {stele.lifeNumber} 世</strong>
        <p>{SPIRIT_ROOTS[stele.root].name} · {TECHNIQUE_MAP[stele.art.techniqueId].name} · {stele.art.score} 级传授</p>
        <p>{stele.traits.map((trait) => DISCIPLE_TRAITS[trait].name).join(' · ')}</p>
        {choices.includes(stele) && <button className="ink-action" aria-pressed={elders.includes(stele.id)}
          disabled={!elders.includes(stele.id) && elders.length >= 2}
          onClick={() => state.toggleSectLegacyElder(stele.id)}>{elders.includes(stele.id) ? '请长老归碑' : '奉为护道长老'}</button>}
      </SheetItem>)}
    </div>
    {!sectSteles.length && <p>六阶以上且习有绝学的弟子，可在弟子堂飞升留碑。</p>}
  </InkSheet>;
}

import { readArenaChoice, claimArenaChoice } from '../../store/firstJourney/arena';
import { useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { CODEX_MAP } from '../../data/codex';
import { HERB_MAP } from '../../data/herbs';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { getRealmByIndex } from '../../data/realms';
import { previewCuratedOption, previewCuratedPick } from '../../engine/treasurePreview';
import { useWorldStore } from '../../store/worldStore';
import { formatDuration } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { RANK_NAMES } from '../visuals/ItemTile';
import { InkDialog } from './InkDialog';
import { ItemMark } from '../ItemMark';
import { headOrigin, type Choice } from '../arenaRewards';
import './curated.css';
import '../../styles/tower-pick.css';

const slots = { armor:'防具', ornament:'饰品', weapon:'主兵', artifact:'法器' };
const kinds = { codex:'图鉴', seed:'种子', blueprint:'图纸', relic:'法宝', technique:'功法' };

function effect({kind,targetId:id}: Choice) {
  switch (kind) {
    case 'relic': return RELIC_MAP[id].description;
    case 'technique': return TECHNIQUE_MAP[id].description;
    case 'codex': return CODEX_MAP[id]?.description;
    case 'blueprint': return CAVE_BUILDING_MAP[id]?.description;
    case 'seed': return '灵田免灵石播种，'+formatDuration(HERB_MAP[id].growthSec)+'成熟。';
  }
}
function usability({availabilityIfClaimed:a,kind}:Choice) {
  if (!a || kind==='codex') return '';
  if (!a.equip) return a.canUseNow ? '可用' : a.canUseNow===false ? '暂存' : '';
  if (a.equipped) return '已佩戴';
  if (a.canEquipNow) return a.equip.native.canEquip ? '可穿戴' : '可入本命位';
  if (a.equip.native.blockers.includes('disciple-held')) return '弟子持有';
  const gate=a.unlock[0]?.ordinaryRealm;
  return gate!=null && a.equip.native.blockers.includes('slot-closed')
    ? getRealmByIndex(gate).name+'可戴' : '暂不可戴';
}
function gain(c:Choice) {
  const g=c.equipmentGrant;
  const parts:string[]=[];
  if(g) {
    if(c.convertedReplica || g.brokePhantom) parts.push('恢复真身');
    parts.push(g.isNew ? '新得 '+g.toStar+' 星' : g.fromStar!==g.toStar ? g.fromStar+' → '+g.toStar+' 星'
      : g.toRefine!==g.fromRefine ? '精炼 '+g.fromRefine+' → '+g.toRefine : '星炼已满');
  } else if(c.kind==='codex') parts.push(c.stockBefore ? '已收录' : '启封图鉴');
  else parts.push('库存 '+c.stockBefore+' → '+c.stockAfter);
  if(c.resources.relicEssence) parts.push('器魄 +'+c.resources.relicEssence);
  if(c.resources.heavenShards) parts.push('天机碎片 +'+c.resources.heavenShards);
  return parts.join(' · ');
}

export function CuratedPickModal() {
  const state = useWorldStore();
  const { closeSheet } = useSceneUi();
  const [warning,setWarning]=useState('');
  const pick=state.pendingCuratedPick;
  const ticket=readArenaChoice();
  if(!pick) return null;
  const {options}=previewCuratedPick(state);
  const pair=options.length===2;
  const origin=pair ? '锁妖塔 · 第三层' : headOrigin.get(pick);
  function choose(c:Choice) {
    const now=useWorldStore.getState();
    const fresh=previewCuratedOption(now,c.optionId);
    if(now.saveEpoch!==state.saveEpoch || now.pendingCuratedPick!==pick || !fresh ||
      gain(fresh)!==gain(c) || usability(fresh)!==usability(c) || !ticket || !claimArenaChoice(ticket,c.optionId).ok) {
      setWarning('宝匣已有变化，请再看一眼。'); return;
    }
    if(c.rarity==='mythic') inkSynth.playBreakthrough();
    else inkSynth.playChime(4);
    // Deliberately return control before the next box, even for identical draws.
    closeSheet();
  }
  return <InkDialog title={pair ? '首把机制兵刃 · 二选一' : '天机择宝 · 三选一'} sheetId="shell:curated" wide onClose={closeSheet}
    eyebrow={(origin ?? '待领宝匣')+' · 共 '+(1+state.queuedCuratedPicks.length)+' 匣'}>
    <div className="pick-tools">
      {pair ? <p>二选一，未选之兵在第 4、5 层仍有机会获得。暂缓后可在山顶「择宝」再开。</p> :
      <details><summary>如何选？</summary>
        <p>选中一件，另外两件随匣消散。法宝入藏后可到藏剑阁穿戴。暂缓后从山顶「择宝」再开，仍是这三件。</p>
        {!origin && <p>旧匣未记来处，擂台、市集等均可得匣。</p>}
      </details>}
      <button className="ink-action" type="button" onClick={closeSheet}>暂缓择取</button>
    </div>
    {warning && <p role="alert">{warning}</p>}
    <div className="pick-scroll" data-pair={pair} role="list">{options.map(c=>{
      if(!c) return null;
      const item=c.availability?.identity;
      const label=item?.name ?? kinds[c.kind];
      const use=usability(c);
      return <article role="listitem" className="curated-card" key={c.optionId} data-item-id={c.targetId}
        data-item-slot={item?.slot} data-can-wear-if-claimed={c.availabilityIfClaimed?.canEquipNow}>
        <ItemMark kind={c.kind} id={c.targetId} size={116}/>
        <div className="pick-copy">
          <small>{RANK_NAMES[c.rarity]} · {item?.slot ? slots[item.slot] : kinds[c.kind]} · {ARCHETYPE_LABEL[c.archetype]}</small>
          <h3 className="curated-card-title">{label}</h3>
          <p>{pair ? c.targetId==='relic_silk_sword'
            ? '高机动御剑 · 快攻穿刺，筑基解锁回剑双弧'
            : '攻防一体斩岳 · 横扫破定，筑基解锁重劈护反' : effect(c)}</p>
          <p className="pick-gain">{gain(c)}</p>
        </div>
        <div className="pick-action">
          <small data-locked={c.availabilityIfClaimed?.canUseNow===false}>{use}</small>
          <button type="button" className="ink-action curated-choose-btn" aria-label={'择定'+label} onClick={()=>choose(c)}>选这件</button>
        </div>
      </article>;
    })}</div>
  </InkDialog>;
}

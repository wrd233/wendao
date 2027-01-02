import { DISCIPLE_TRAITS, SECT_STELE_LIMIT, SPIRIT_ROOTS, VEIN_MAP } from '../../data/sect';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { hereditaryVeinRates, sectElderSpeed, sectLegacyElderChoices, sectLegacyReward } from '../../engine/sectLegacyEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { Action, SilkScroll } from '../system';
import { SheetItem } from '../visuals/ItemTile';
import '../../styles/scenes/sect.css';
import './sectPanel.css';

export function SectLegacySheet({ id }: { id: 'sect:legacy' | 'prestige:sect-legacy' }) {
  const state = useGameStore();
  const { closeSheet } = useSceneUi();
  const { sectSteles, sectLegacyPending: pending, sectLegacySupplies: balance, sectLegacyElders: elders, hereditaryVeinId } = state;
  const choices = sectLegacyElderChoices(state);
  const reward = pending && !pending.claimed ? sectLegacyReward(pending.faith, pending.personalVeins) : balance;
  const ancestry = hereditaryVeinRates(state);
  const title = id === 'prestige:sect-legacy' ? '旧日祖庭遗泽' : '祖庭英灵谱';

  return (
    <SilkScroll
      sheetId={id}
      title={title}
      eyebrow={`英灵道碑 ${sectSteles.length}/${SECT_STELE_LIMIT}`}
      onClose={closeSheet}
    >
      <div data-ui="v16" data-scene="sect" className="wd-sect-sheet-body">
        {pending && (
          <>
            <SheetItem glyph={{ kind: 'scroll', tone: 'gold' }}>
              <strong>{pending.claimed ? '本世已领 · 祖庭尚余' : `第 ${pending.sourceLife} 世遗泽 · 筑基可领`}</strong>
              <p>灵石用于基础洞府，青灵草用于播种，器胚片用于一阶本命祭炼，参悟页用于弟子演练。</p>
            </SheetItem>
            <dl className="sheet-metrics wd-num">
              <div><dt>修洞灵石</dt><dd>{reward.stones}</dd></div>
              <div><dt>青灵草</dt><dd>{reward.grass}</dd></div>
              <div><dt>器胚片</dt><dd>{reward.fragments}</dd></div>
              <div><dt>参悟页</dt><dd>{reward.pages}</dd></div>
            </dl>
            {!pending.claimed && (
              <Action
                tone="rite"
                size="compact"
                verb="领取祖庭遗泽"
                state={state.realmIndex < 2 ? 'disabled' : 'idle'}
                onIntent={() => state.claimAncestralSupplies()}
              />
            )}
          </>
        )}

        {state.sectCauldronLife !== null && (
          <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}>
            <strong>万宗轮回鼎 · {singularitySeats(state) === 6 ? '尊印已启' : '尊印待启'}</strong>
            <p>铸鼎后的后续世，普通五印齐开时增设尊印，占两成。</p>
            {hereditaryVeinId && (
              <p>
                世袭祖脉 · {VEIN_MAP[hereditaryVeinId].name} · {ancestry.faith
                  ? `香火 ${formatNumber(ancestry.faith * 3600)}/时`
                  : state.sect.controlledVeins.includes(hereditaryVeinId)
                    ? '今世复得玉壶浅脉'
                    : '开宗并亲夺玉壶浅脉后供奉'}
              </p>
            )}
          </SheetItem>
        )}

        {choices.length > 0 && (
          <dl className="sheet-metrics wd-num">
            <div><dt>护道长老</dt><dd>{elders.length}/2</dd></div>
            <div><dt>农田与演练</dt><dd>×{Number(sectElderSpeed(state).toFixed(3))}</dd></div>
          </dl>
        )}

        <div className="sheet-list" data-guide="sect-legacy">
          {sectSteles.map((stele) => (
            <SheetItem key={stele.id} glyph={{ kind: 'figure', tone: 'violet' }}>
              <strong>{stele.name} · 第 {stele.lifeNumber} 世</strong>
              <p>{SPIRIT_ROOTS[stele.root].name} · {TECHNIQUE_MAP[stele.art.techniqueId].name} · {stele.art.score} 级传授</p>
              <p>{stele.traits.map((trait) => DISCIPLE_TRAITS[trait].name).join(' · ')}</p>
              {choices.includes(stele) && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb={elders.includes(stele.id) ? '请长老归碑' : '奉为护道长老'}
                  pressed={elders.includes(stele.id)}
                  state={!elders.includes(stele.id) && elders.length >= 2 ? 'disabled' : 'idle'}
                  onIntent={() => state.toggleSectLegacyElder(stele.id)}
                />
              )}
            </SheetItem>
          ))}
        </div>

        {!sectSteles.length && <p className="wd-t2">六阶以上且习有绝学的弟子，可在弟子堂飞升留碑。</p>}
      </div>
    </SilkScroll>
  );
}

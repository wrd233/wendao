import { readArenaChoice, claimArenaChoice } from '../../store/firstJourney/arena';
import { useEffect, useState } from 'react';
import { CheckCircle2, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { CODEX_MAP } from '../../data/codex';
import { HERB_MAP } from '../../data/herbs';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { getRealmByIndex } from '../../data/realms';
import { battlePower } from '../../engine/arenaRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { previewCuratedOption, previewCuratedPick } from '../../engine/treasurePreview';
import { useWorldStore } from '../../store/worldStore';
import type { EquipmentSlot } from '../../data/gearSets';
import { formatDuration } from '../../utils/format';
import { ActionForgeButton, JadePopover } from '../gameUi';
import { emitPowerBanner } from '../gameUi/GameJuice';
import { useSceneUi } from '../layout/SceneUi';
import { RANK_NAMES } from '../visuals/ItemTile';
import { InkDialog } from './InkDialog';
import { ItemMark } from '../ItemMark';
import { headOrigin, type Choice } from '../arenaRewards';
import './curated.css';
import '../../styles/tower-pick.css';

const slots = { armor: '防具', ornament: '饰品', weapon: '主兵', artifact: '法器' };
const kinds = { codex: '图鉴', seed: '种子', blueprint: '图纸', relic: '法宝', technique: '功法' };

interface PairMeta {
  tone: 'sword' | 'blade';
  stanceBadge: string;
  tagline: string;
  summary: string;
  evolutionTitle: string;
  evolutionDesc: string;
}

const PAIR_WEAPON_META: Record<string, PairMeta> = {
  relic_silk_sword: {
    tone: 'sword',
    stanceBadge: '游龙御剑 · 多波清场',
    tagline: '高机动穿刺，剑影往返不绝',
    summary: '轻灵疾进、连段频密，擅长压制多波妖群与快速攒势。',
    evolutionTitle: '筑基二阶 · 回剑双弧',
    evolutionDesc: '破境筑基后觉醒二阶兵形，飞剑折返双弧贯阵。',
  },
  relic_iron_cleaver: {
    tone: 'blade',
    stanceBadge: '重刃厚盾 · 硬撼强敌',
    tagline: '横扫破定，以势压阵',
    summary: '刀势沉猛、攻守兼备，擅长破除强敌护体与稳扎稳打。',
    evolutionTitle: '筑基二阶 · 重劈护反',
    evolutionDesc: '破境筑基后觉醒二阶兵形，重劈带护体反震。',
  },
};

function effect({ kind, targetId: id }: Choice) {
  switch (kind) {
    case 'relic':
      return RELIC_MAP[id].description;
    case 'technique':
      return TECHNIQUE_MAP[id].description;
    case 'codex':
      return CODEX_MAP[id]?.description;
    case 'blueprint':
      return CAVE_BUILDING_MAP[id]?.description;
    case 'seed':
      return '灵田免灵石播种，' + formatDuration(HERB_MAP[id].growthSec) + '成熟。';
  }
}

function usability({ availabilityIfClaimed: a, kind }: Choice) {
  if (!a || kind === 'codex') return '';
  if (!a.equip) return a.canUseNow ? '可用' : a.canUseNow === false ? '暂存' : '';
  if (a.equipped) return '已佩戴';
  if (a.canEquipNow) return a.equip.native.canEquip ? '可穿戴' : '可入本命位';
  if (a.equip.native.blockers.includes('disciple-held')) return '弟子持有';
  const gate = a.unlock[0]?.ordinaryRealm;
  return gate != null && a.equip.native.blockers.includes('slot-closed')
    ? getRealmByIndex(gate).name + '可戴'
    : '暂不可戴';
}

function gain(c: Choice) {
  const g = c.equipmentGrant;
  const parts: string[] = [];
  if (g) {
    if (c.convertedReplica || g.brokePhantom) parts.push('恢复真身');
    parts.push(
      g.isNew
        ? '新得 ' + g.toStar + ' 星'
        : g.fromStar !== g.toStar
          ? g.fromStar + ' → ' + g.toStar + ' 星'
          : g.toRefine !== g.fromRefine
            ? '精炼 ' + g.fromRefine + ' → ' + g.toRefine
            : '星炼已满',
    );
  } else if (c.kind === 'codex') parts.push(c.stockBefore ? '已收录' : '启封图鉴');
  else parts.push('库存 ' + c.stockBefore + ' → ' + c.stockAfter);
  if (c.resources.relicEssence) parts.push('器魄 +' + c.resources.relicEssence);
  if (c.resources.heavenShards) parts.push('天机碎片 +' + c.resources.heavenShards);
  return parts.join(' · ');
}

interface ClaimedSummary {
  choice: Choice;
  label: string;
  gainText: string;
  pairMeta?: PairMeta;
  slot?: EquipmentSlot;
  canEquipNow: boolean;
  equipped: boolean;
}

export function CuratedPickModal() {
  const state = useWorldStore();
  const { closeSheet } = useSceneUi();
  const [warning, setWarning] = useState('');
  const [claimed, setClaimed] = useState<ClaimedSummary | null>(null);
  const pick = state.pendingCuratedPick;
  const ticket = readArenaChoice();

  useEffect(() => {
    if (!pick && !claimed) closeSheet();
  }, [pick, claimed, closeSheet]);

  if (claimed) {
    const c = claimed.choice;
    const moreCount = (state.pendingCuratedPick ? 1 : 0) + state.queuedCuratedPicks.length;
    const equipNow = () => {
      if (!claimed.slot || claimed.equipped) return;
      const before = useWorldStore.getState();
      const beforePower = battlePower(computeDerivedStats(before));
      const ok = before.equipRelicSlot(claimed.slot, c.targetId);
      if (!ok) {
        setWarning('当前状态暂无法切换装备，已存入藏剑阁行囊，可随时前往穿戴。');
        return;
      }
      const after = useWorldStore.getState();
      const delta = Math.max(0, Math.round(battlePower(computeDerivedStats(after)) - beforePower));
      inkSynth.playBreakthrough();
      emitPowerBanner({ label: `已佩戴 · ${claimed.label}`, delta });
      setWarning('');
      setClaimed((prev) => (prev ? { ...prev, equipped: true } : prev));
    };

    return (
      <InkDialog
        title={claimed.pairMeta ? '神兵入鞘 · 已获得' : '宝匣落袋 · 已获得'}
        sheetId="shell:curated"
        wide
        onClose={closeSheet}
        eyebrow={claimed.pairMeta ? '已收入藏剑阁行囊' : '已收纳至行囊'}
      >
        <div
          className="pick-claimed-card"
          data-curated-claimed={c.targetId}
          data-weapon-tone={claimed.pairMeta?.tone}
        >
          <span className="pick-claimed-badge">
            <CheckCircle2 size={14} aria-hidden="true" />
            已收入行囊
          </span>

          <div className="pick-art-stage">
            <ItemMark kind={c.kind} id={c.targetId} size={claimed.pairMeta ? 132 : 112} />
          </div>

          <h3 className="pick-claimed-title">{claimed.label}</h3>
          <p className="pick-claimed-gain num-tabular">{claimed.gainText}</p>
          <p className="pick-claimed-sub">
            {claimed.pairMeta ? claimed.pairMeta.summary : effect(c)}
          </p>

          {warning && (
            <p className="pick-warning" role="alert">
              {warning}
            </p>
          )}

          {claimed.equipped ? (
            <div className="pick-claimed-status" role="status">
              <Swords size={15} aria-hidden="true" />
              已佩戴出战 · 下关起立刻生效
            </div>
          ) : null}

          <div className="pick-claimed-actions">
            {claimed.slot && claimed.canEquipNow && !claimed.equipped && (
              <ActionForgeButton
                tone="gold"
                data-curated-equip-now
                onClick={equipNow}
              >
                立即佩戴此兵
              </ActionForgeButton>
            )}
            {moreCount > 0 ? (
              <ActionForgeButton
                tone="jade"
                data-curated-next-box
                onClick={() => {
                  setWarning('');
                  setClaimed(null);
                }}
              >
                开启下一匣（余 {moreCount}）
              </ActionForgeButton>
            ) : (
              <ActionForgeButton
                tone={claimed.slot && claimed.canEquipNow && !claimed.equipped ? 'jade' : 'gold'}
                data-curated-done
                onClick={closeSheet}
              >
                收鞘继续
              </ActionForgeButton>
            )}
          </div>
        </div>
      </InkDialog>
    );
  }

  if (!pick) return null;
  const { options } = previewCuratedPick(state);
  const pair = options.length === 2;
  const grandScale = state.grandTowerScale === 600;
  const origin = pair ? (grandScale ? '锁妖塔 · 1-15 首通' : '锁妖塔 · 第三层首通') : headOrigin.get(pick);

  function choose(c: Choice) {
    const now = useWorldStore.getState();
    const fresh = previewCuratedOption(now, c.optionId);
    if (
      now.saveEpoch !== state.saveEpoch ||
      now.pendingCuratedPick !== pick ||
      !fresh ||
      gain(fresh) !== gain(c) ||
      usability(fresh) !== usability(c) ||
      !ticket
    ) {
      setWarning('宝匣已有变化，请再看一眼。');
      return;
    }
    const res = claimArenaChoice(ticket, c.optionId);
    if (!res.ok) {
      setWarning(res.reason === 'cannot-commit' ? '战阵交接中，请稍候半息再点一次。' : '宝匣已有变化，请再看一眼。');
      return;
    }
    const after = useWorldStore.getState();
    const item = c.availability?.identity;
    const label = item?.name ?? kinds[c.kind];
    const slot = c.kind === 'relic' ? RELIC_MAP[c.targetId]?.slot : undefined;
    const alreadyEquipped = Boolean(slot && after.equippedBySlot[slot] === c.targetId);
    if (c.rarity === 'mythic' || pair) inkSynth.playBreakthrough();
    else inkSynth.playChime(4);
    emitPowerBanner({ label: `获得 · ${label}`, delta: 0 });
    setWarning('');
    setClaimed({
      choice: c,
      label,
      gainText: gain(c),
      pairMeta: pair ? PAIR_WEAPON_META[c.targetId] : undefined,
      slot,
      canEquipNow: Boolean(slot && c.availabilityIfClaimed?.canEquipNow && c.availabilityIfClaimed?.equip?.native.canEquip),
      equipped: alreadyEquipped,
    });
  }

  return (
    <InkDialog
      title={pair ? '首把机制兵刃 · 二选一' : '天机择宝 · 三选一'}
      sheetId="shell:curated"
      wide
      onClose={closeSheet}
      eyebrow={(origin ?? '待领宝匣') + ' · 共 ' + (1 + state.queuedCuratedPicks.length) + ' 匣'}
    >
      <div className="pick-tools">
        {pair ? (
          <p className="pick-subtitle">
            {grandScale
              ? '两种截然不同的战斗流派，择一入鞘并可当场换装；未选之兵后续闯关与铸剑仍可获得。'
              : '两种截然不同的战斗流派，择一入鞘；未选之兵在第 4、5 层仍有机会获得。'}
          </p>
        ) : (
          <JadePopover title="择宝须知" trigger="择宝须知">
            <p>选中一件，另外两件随匣消散。法宝入藏后可到藏剑阁穿戴。暂缓后从山顶「择宝」再开，仍是这三件。</p>
            {!origin && <p>旧匣未记来处，擂台、市集等均可得匣。</p>}
          </JadePopover>
        )}
        <button className="ink-action pick-defer-btn" type="button" onClick={closeSheet}>
          暂缓择取
        </button>
      </div>

      {warning && (
        <p className="pick-warning" role="alert">
          {warning}
        </p>
      )}

      <div className="pick-scroll" data-pair={pair} role="list">
        {options.map((c) => {
          if (!c) return null;
          const item = c.availability?.identity;
          const label = item?.name ?? kinds[c.kind];
          const use = usability(c);
          const pairMeta = pair ? PAIR_WEAPON_META[c.targetId] : undefined;

          return (
            <article
              role="listitem"
              className={`curated-card ${pair ? 'is-pair-hero' : ''}`}
              key={c.optionId}
              data-grade={c.rarity}
              data-weapon-tone={pairMeta?.tone}
              data-item-id={c.targetId}
              data-item-slot={item?.slot}
              data-can-wear-if-claimed={c.availabilityIfClaimed?.canEquipNow}
            >
              {pairMeta && <span className="pick-stance-pill">{pairMeta.stanceBadge}</span>}

              <div className="pick-art-stage">
                <ItemMark kind={c.kind} id={c.targetId} size={pair ? 132 : 108} />
              </div>

              <div className="pick-copy">
                <small className="pick-meta-line">
                  {RANK_NAMES[c.rarity]} · {item?.slot ? slots[item.slot] : kinds[c.kind]} · {ARCHETYPE_LABEL[c.archetype]}
                </small>
                <h3 className="curated-card-title">{label}</h3>
                {pairMeta ? (
                  <>
                    <p className="pick-tagline">{pairMeta.tagline}</p>
                    <p className="pick-desc">{pairMeta.summary}</p>
                    <div className="pick-evo-box">
                      <strong>{pairMeta.evolutionTitle}</strong>
                      <span>{pairMeta.evolutionDesc}</span>
                    </div>
                  </>
                ) : (
                  <p className="pick-desc">{effect(c)}</p>
                )}
                <p className="pick-gain num-tabular">{gain(c)}</p>
              </div>

              <div className="pick-action">
                {use && <small data-locked={c.availabilityIfClaimed?.canUseNow === false}>{use}</small>}
                <ActionForgeButton
                  tone="gold"
                  className="curated-choose-btn"
                  aria-label={'择定' + label}
                  onClick={() => choose(c)}
                >
                  {pair ? '择定此兵' : '选这件'}
                </ActionForgeButton>
              </div>
            </article>
          );
        })}
      </div>
    </InkDialog>
  );
}

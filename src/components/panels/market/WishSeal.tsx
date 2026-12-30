import { Compass } from 'lucide-react';
import { inkSynth } from '../../../audio/inkSynth';
import { WISH_CHANGE_SPIRIT } from '../../../data/talents';
import { ARCHETYPE_LABEL } from '../../../data/roguelike';
import { useWorldStore } from '../../../store/worldStore';
import type { ArchetypeTag } from '../../../types/game';
import { formatNumber } from '../../../utils/format';
import { CraftCueText } from '../crafts/CraftCueText';
import { InkSheet } from '../../modals/InkSheet';
import { useSceneUi } from '../../layout/SceneUi';

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];


export function WishSeal() {
  const state = useWorldStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const wishLabel = state.wishArchetype ? ARCHETYPE_LABEL[state.wishArchetype] : '随缘';

  return (
    <>
      <button className="hall-wish" type="button" onClick={() => openSheet('market:wish')}
        aria-label={`当前道心牵引：${wishLabel}，点击更换`}>
        <Compass size={15} aria-hidden />道心 · {wishLabel}
      </button>
      {sheet === 'market:wish' && (
        <InkSheet
          id="market:wish"
          title="道心牵引"
          eyebrow={state.wishArchetype ? `当前：${wishLabel} · 更换需 ${WISH_CHANGE_SPIRIT} 神识` : '择定本世机缘偏向'}
        >
          <p className="up-picker-rule">
            更易遇见同道之物。<CraftCueText kind="benefit">首次免费</CraftCueText>，此后每次消耗 <CraftCueText kind="risk">{WISH_CHANGE_SPIRIT} 神识</CraftCueText>（现有 {formatNumber(state.spirit)}）。
          </p>
          <div className="wish-pills wish-sheet-pills" role="group" aria-label="选择道心流派">
            {WISH_OPTIONS.map((option) => {
              const active = state.wishArchetype === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  className="ink-action wish-pill"
                  data-archetype={option.value ?? 'none'}
                  aria-pressed={active}
                  disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                  onClick={() => {
                    if (!active && state.setWishArchetype(option.value)) inkSynth.playChime(option.value ? 3 : 1);
                    closeSheet();
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </InkSheet>
      )}

    </>
  );
}

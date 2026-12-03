import { SINGULARITIES } from '../../data/singularities';
import type { SingularityId } from '../../types/game';
import { SingularityEntry } from './SingularityEntry';
import { createContext, useContext, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { isSceneIntroId } from '../../data/lore';
import type { SystemId } from '../../types/game';
import type { QuestRoute } from '../../engine/questEngine';
import { InkSheet } from '../modals/InkSheet';
import type { SceneSheet } from './sceneRouting';

interface SceneUi {
  sheet: SceneSheet | null;
  guide: QuestRoute | null;
  openSheet: (sheet: SceneSheet) => void;
  closeSheet: () => void;
  returnToHub: () => void;
  navigateTo: (system: SystemId) => void;
}

export const SceneUiContext = createContext<SceneUi | null>(null);

export function useSceneUi() {
  const value = useContext(SceneUiContext);
  if (!value) throw new Error('Scene UI provider is missing');
  return value;
}

export const SCENE_ART: Record<SystemId | 'ascension', string> = {
  cave: '/art/scene-cave.jpg',
  alchemy: '/art/scene-alchemy.jpg',
  refining: '/art/scene-alchemy.jpg',
  market: '/art/scene-market.jpg',
  gear: '/art/scene-market.jpg',
  talents: '/art/scene-astral.jpg',
  laws: '/art/scene-astral.jpg',
  codex: '/art/scene-astral.jpg',
  prestige: '/art/scene-astral.jpg',
  ascension: '/art/scene-astral.jpg',
  school: '/art/scene-sanctuary.jpg',
  sect: '/art/scene-sanctuary.jpg',
  clones: '/art/scene-sanctuary.jpg',
  meridian: '/art/hub-mountain.jpg',
  combat: '/art/hub-mountain.jpg',
  arena: '/art/scene-sanctuary.jpg',
};

const SCENE_INFO_NOTES: Partial<Record<SystemId, readonly string[]>> = {
  codex: [
    '收录百草、法宝、功法与古方跨世永存，每条提升暴击伤害。',
    '凑齐同卷羁绊可激活跨系统永久增益。',
  ],
};

export function SceneFrame({ variant, title, status, children, tools, onBack, onInfo, daoId }: {
  variant: SystemId | 'ascension';
  title: string;
  status?: ReactNode;
  children: ReactNode;
  tools?: ReactNode;
  onBack?: () => void;
  onInfo?: () => void;
  daoId?: SingularityId;
}) {
  const { sheet, openSheet, returnToHub } = useSceneUi();
  const systemKey: SystemId = variant === 'ascension' ? 'prestige' : variant;
  const singularity = daoId ?? (Object.keys(SINGULARITIES) as SingularityId[]).find((id) => SINGULARITIES[id].system === variant);
  const hasIntro = isSceneIntroId(systemKey);
  const infoNotes = !hasIntro ? SCENE_INFO_NOTES[systemKey] : undefined;
  const infoSheetId: SceneSheet | null = hasIntro
    ? `${systemKey}:intro`
    : infoNotes
      ? `${systemKey}:info`
      : null;

  return (
    <section className="game-scene" data-scene={variant} aria-label={title}>
      <img
        src={SCENE_ART[variant]}
        alt=""
        aria-hidden="true"
        className="scene-art-bg"
      />
      <div className="scene-art-scrim" aria-hidden="true" />

      <header className="scene-topbar">
        <div className="scene-topbar-left">
          <button
            type="button"
            className="scene-back-btn"
            onClick={onBack ?? returnToHub}
            aria-label="返回仙山全景画卷"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>归山</span>
          </button>
          <h2 className="scene-topbar-title">{title}</h2>
        </div>

        <div className="scene-topbar-right">
          {(status || singularity) && <div className="scene-status">
            {status}
            {singularity && <SingularityEntry id={singularity} />}
          </div>}
          {(infoSheetId || onInfo) && (
            <button
              type="button"
              className="scene-info-btn"
              onClick={onInfo ?? (() => { if (infoSheetId) openSheet(infoSheetId); })}
              aria-label={`查看${title}简要说明`}
              title="场景说明"
            >
              <span aria-hidden="true">{hasIntro ? '?' : 'i'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="scene-stage">{children}</div>
      {tools && <div className="scene-tools">{tools}</div>}

      {infoNotes && sheet === `${systemKey}:info` && (
        <InkSheet id={`${systemKey}:info`} title={title} eyebrow="境中要诀">
          <ul className="sheet-list">
            {infoNotes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </InkSheet>
      )}
    </section>
  );
}

import { useState, createContext, useContext, type ReactNode } from 'react';
import { ArrowLeft, Compass, X } from 'lucide-react';
import { isSceneIntroId } from '../../data/lore';
import { SINGULARITIES } from '../../data/singularities';
import type { QuestRoute } from '../../engine/questEngine';
import type { SingularityId, SystemId } from '../../types/game';
import { CueText } from '../visuals/CueText';
import type { SceneSheet } from './sceneRouting';
import { SingularityEntry } from './SingularityEntry';
import type { SpotlightRequest } from './useSpotlight';

export type Tracking = 'main' | 'gates' | 'combat' | 'gear' | 'sect' | 'prestige' | 'dao' | 'off';

interface SceneUi {
  back: { label: string; restore: () => void } | null;
  memory: React.RefObject<Map<string, unknown>>;
  tracking: Tracking;
  track: (goal: Tracking) => void;
  sheet: SceneSheet | null;
  guide: SpotlightRequest | null;
  openSheet: (sheet: SceneSheet) => void;
  closeSheet: () => void;
  returnToHub: () => void;
  navigateTo: (system: SystemId) => void;
  followGuide: (route: QuestRoute) => void;
  dismissGuide: () => void;
}

export const SceneUiContext = createContext<SceneUi | null>(null);

export function useSceneUi() {
  const value = useContext(SceneUiContext);
  if (!value) throw new Error('Scene UI provider is missing');
  return value;
}

export function useViewSelection<T>(key: string, initial: T) {
  const { memory } = useSceneUi();
  const [value, set] = useState<T>(() => memory.current.has(key) ? memory.current.get(key) as T : initial);
  return [value, (next: T) => { memory.current.set(key, next); set(next); }] as const;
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
  const { back, sheet, guide, openSheet, returnToHub, followGuide, dismissGuide } = useSceneUi();
  const systemKey: SystemId = variant === 'ascension' ? 'prestige' : variant;
  const singularity = daoId ?? (Object.keys(SINGULARITIES) as SingularityId[]).find((id) => SINGULARITIES[id].system === variant);
  const infoSheetId: SceneSheet | null = isSceneIntroId(systemKey) ? `${systemKey}:intro` : null;
  const activeGuide = guide && guide.system === systemKey && (guide.stepHint || guide.hint) ? guide : null;
  const canRelocate = !!activeGuide?.sheet && sheet !== activeGuide.sheet;

  return (
    <section className="game-scene" data-scene={variant} data-guided={activeGuide ? 'true' : undefined} aria-label={title}>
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
              aria-label={`查看${title}玩法速查`}
              title="玩法速查"
            >
              <span aria-hidden="true">?</span>
            </button>
          )}
        </div>
      </header>

      {back && !sheet && <button className="origin-link ink-action" onClick={back.restore}>↩ 返回{back.label}</button>}
      {activeGuide && (
        <div className="scene-guide-banner" role="status" aria-live="polite">
          <Compass size={15} aria-hidden="true" />
          <p className="scene-guide-banner-text">
            <CueText text={activeGuide.stepHint ?? activeGuide.hint} />
          </p>
          <div className="scene-guide-banner-actions">
            {canRelocate && (
              <button
                type="button"
                className="ink-action scene-guide-locate"
                onClick={() => followGuide(activeGuide)}
              >
                定位
              </button>
            )}
            <button
              type="button"
              className="scene-guide-dismiss"
              onClick={dismissGuide}
              aria-label="关闭引路条"
              title="关闭引路条"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="scene-stage">{children}</div>
      {tools && <div className="scene-tools">{tools}</div>}
    </section>
  );
}

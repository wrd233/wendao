import { useState, createContext, useContext, type ReactNode } from 'react';
import { ArrowLeft, Compass, X } from 'lucide-react';
import { isSceneIntroId } from '../../data/systems';
import { SINGULARITIES } from '../../data/singularities';
import type { QuestRoute } from '../../engine/questEngine';
import type { SingularityId, SystemId, Tracking } from '../../types/game';
import { CueText } from '../visuals/CueText';
import type { SceneSheet } from './sceneRouting';
import { SingularityEntry } from './SingularityEntry';
import type { SpotlightRequest } from './useSpotlight';

export type { Tracking };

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
  cave: '/art/scene-cave.webp',
  alchemy: '/art/spirit/hall.webp',
  refining: '/art/scene-alchemy.webp',
  market: '/art/scene-market.webp',
  gear: '/art/scene-market.webp',
  talents: '/art/spirit/sky.webp',
  laws: '/art/scene-astral.webp',
  codex: '/art/scene-astral.webp',
  prestige: '/art/scene-astral.webp',
  ascension: '/art/scene-astral.webp',
  school: '/art/scene-sanctuary.webp',
  sect: '/art/scene-sanctuary.webp',
  clones: '/art/scene-sanctuary.webp',
  meridian: '/art/spirit/soul.webp',
  combat: '/art/hub-mountain.webp',
  arena: '/art/scene-sanctuary.webp',
};

function markColdArt(image: HTMLImageElement | null) {
  if (image && !image.complete) image.classList.add('ink-waiting');
}

function SceneBackdrop({ variant }: { variant: SystemId | 'ascension' }) {
  return <>
    <img key={variant} ref={markColdArt} fetchPriority="high" src={SCENE_ART[variant]} alt="" aria-hidden="true" className="scene-art-bg"
      onLoad={event => event.currentTarget.classList.replace('ink-waiting', 'ink-painted')} />
    <div className="scene-art-scrim" aria-hidden="true" />
  </>;
}

function ReturnHome({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="scene-back-btn" onClick={onBack} aria-label="返回仙山全景画卷">
      <ArrowLeft size={15} aria-hidden="true" />
      <span>归山</span>
    </button>
  );
}

/** A slow scene still has a way out. No hidden second panel or gameplay instance. */
export function SceneArrival({ variant, onBack }: { variant: SystemId | 'world'; onBack: () => void }) {
  return (
    <div className="scene-opening">
      {variant !== 'world' && <SceneBackdrop variant={variant} />}
      <div className="scene-topbar"><ReturnHome onBack={onBack} /></div>
      <p className="panel-loading" role="status">云开见山…</p>
    </div>
  );
}

export function SceneUnavailable({ retry }: { retry: () => void }) {
  const { returnToHub } = useSceneUi();
  return (
    <div className="scene-opening scene-unavailable" role="alert">
      <div className="scene-topbar"><ReturnHome onBack={returnToHub} /></div>
      <div>
        <p>山雾未散。</p>
        <button type="button" className="ink-primary" onClick={retry}>再试一次</button>
        <button type="button" className="ink-action" onClick={() => window.location.reload()}>重新入山</button>
      </div>
    </div>
  );
}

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
      <SceneBackdrop variant={variant} />

      <header className="scene-topbar">
        <div className="scene-topbar-left">
          <ReturnHome onBack={onBack ?? returnToHub} />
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

import { lazy, Suspense, useState, createContext, useContext, type ReactNode } from 'react';
import { InfoExclaimIcon, ReturnMountainIcon } from '../visuals/GameIcons';
import { isSceneIntroId } from '../../data/systems';
import { SINGULARITIES } from '../../data/singularities';
import type { QuestRoute } from '../../engine/questEngine';
import type { SingularityId, SystemId, Tracking } from '../../types/game';
import { SceneResources } from '../shell/ResourceBook';

import type { SceneSheet } from './sceneRouting';
import { SingularityEntry } from './SingularityEntry';
import type { SpotlightRequest } from './useSpotlight';

const SceneLesson = lazy(() => import('./SceneLesson'));
export type { Tracking };

interface SceneUi {
  back: { label: string; restore: () => void } | null;
  memory: React.RefObject<Map<string, unknown>>;
  tracking: Tracking;
  track: (goal: Tracking) => void;
  sheet: SceneSheet | null;
  guide: SpotlightRequest | null;
  embeddedInDomain?: boolean;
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
  gear: '/art/scene-gear.webp',
  forge: '/art/scene-alchemy.webp',
  annals: '/art/scene-sanctuary.webp',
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

const PORTRAIT_SCENE_ART: Partial<Record<SystemId | 'ascension', string>> = {
  cave: '/art/scene-cave-p.webp',
  refining: '/art/scene-alchemy-p.webp',
  forge: '/art/scene-alchemy-p.webp',
  market: '/art/scene-market-p.webp',
  gear: '/art/scene-gear-p.webp',
  annals: '/art/scene-sanctuary-p.webp',
  school: '/art/scene-sanctuary-p.webp',
  sect: '/art/scene-sanctuary-p.webp',
  clones: '/art/scene-sanctuary-p.webp',
  arena: '/art/scene-sanctuary-p.webp',
  talents: '/art/spirit/sky-p.webp',
  laws: '/art/scene-astral-p.webp',
  codex: '/art/scene-astral-p.webp',
  prestige: '/art/scene-astral-p.webp',
  ascension: '/art/scene-astral-p.webp',
};

function SceneBackdrop({ variant }: { variant: SystemId | 'ascension' }) {
  const portrait = PORTRAIT_SCENE_ART[variant];
  return <>
    <picture>
      {portrait && <source media="(max-aspect-ratio: 1/1)" srcSet={portrait} />}
      <img key={variant} ref={markColdArt} fetchPriority="high" src={SCENE_ART[variant]} alt="" aria-hidden="true" className="scene-art-bg"
        onLoad={event => event.currentTarget.classList.replace('ink-waiting', 'ink-painted')} />
    </picture>
    <div className="scene-art-scrim" aria-hidden="true" />
  </>;
}

function ReturnHome({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="scene-back-btn" onClick={onBack} aria-label="返回仙山全景画卷">
      <ReturnMountainIcon size={17} />
      <span>返回</span>
    </button>
  );
}

/** A slow scene still has a way out. No hidden second panel or gameplay instance. */
export function SceneArrival({ variant, onBack }: { variant: SystemId | 'world'; onBack: () => void }) {
  return (
    <div className="scene-opening">
      {variant !== 'world' && <SceneBackdrop variant={variant} />}
      <div className="scene-topbar" data-surface="lacquer"><ReturnHome onBack={onBack} /></div>
      <p className="panel-loading" role="status">云开见山…</p>
    </div>
  );
}

export function SceneUnavailable({ retry }: { retry: () => void }) {
  const { returnToHub } = useSceneUi();
  return (
    <div className="scene-opening scene-unavailable" role="alert">
      <div className="scene-topbar" data-surface="lacquer"><ReturnHome onBack={returnToHub} /></div>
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
  const { back, sheet, guide, embeddedInDomain, openSheet, returnToHub } = useSceneUi();
  const systemKey: SystemId = variant === 'ascension' ? 'prestige' : variant;
  const singularity = daoId ?? (Object.keys(SINGULARITIES) as SingularityId[]).find((id) => SINGULARITIES[id].system === variant);
  const infoSheetId: SceneSheet | null = isSceneIntroId(systemKey) ? `${systemKey}:intro` : null;
  const activeGuide = guide && guide.system === systemKey && (guide.stepHint || guide.hint) ? guide : null;
  const hallResourceSection =
    systemKey === 'clones' || systemKey === 'codex' || systemKey === 'laws' || systemKey === 'prestige' || systemKey === 'sect'
      ? systemKey : null;


  return (
    <section className={`game-scene${embeddedInDomain ? ' is-domain-embedded' : ''}`} data-surface="lacquer" data-scene={variant} data-guided={activeGuide?.sheet ? 'true' : undefined} aria-label={title}>
      <SceneBackdrop variant={variant} />

      <header className="scene-topbar" data-surface="lacquer">
        <div className="scene-topbar-left">
          {!embeddedInDomain && <ReturnHome onBack={onBack ?? returnToHub} />}
          <h2 className="scene-topbar-title">{title}</h2>
        </div>

        <div className="scene-topbar-right">
          {(status || singularity || hallResourceSection) && <div className="scene-status">
            {status}
            {hallResourceSection && <SceneResources section={hallResourceSection} label="灵资" compact />}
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
              <InfoExclaimIcon size={18} />
            </button>
          )}
        </div>
      </header>

      {back && !sheet && <button className="origin-link ink-action" onClick={back.restore}>↩ 返回{back.label}</button>}
      {activeGuide && (
        <Suspense fallback={null}><SceneLesson title={title} activeGuide={activeGuide} /></Suspense>
      )}

      <div className="scene-stage">{children}</div>
      {tools && <div className="scene-tools" data-surface="lacquer">{tools}</div>}
    </section>
  );
}

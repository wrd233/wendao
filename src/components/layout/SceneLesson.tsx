import { Compass, X } from 'lucide-react';
import { CueText } from '../visuals/CueText';
import { SpotlightCoach } from '../swordDeck/SpotlightCoach';
import { useSceneUi } from './SceneUi';
import type { SpotlightRequest } from './useSpotlight';
import './lesson.css';

export default function SceneLesson({
  activeGuide,
  title,
}: {
  activeGuide: SpotlightRequest;
  title: string;
}) {
  const { sheet, followGuide, dismissGuide } = useSceneUi();
  const canRelocate = !!activeGuide.sheet && sheet !== activeGuide.sheet;
  if (!activeGuide.sheet && activeGuide.anchor)
    return sheet ? null : (
      <SpotlightCoach
        passive
        step={'scene-' + activeGuide.anchor}
        title={title}
        selector=".guide-spotlight"
        hint={activeGuide.stepHint || activeGuide.hint}
        onSkip={dismissGuide}
      />
    );
  return (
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
  );
}

import { useEffect, useState, type CSSProperties } from 'react';
import { GUARDIAN_FACTIONS, GUARDIAN_RANKS, STAR_GUARDIAN_MAP, type GuardianId } from '../../../data/starGuardians';
import { guardianPortraitAsset } from '../../../data/towerEcology';

interface GuardianPortraitProps {
  id: GuardianId;
  rank?: number;
  awakened?: boolean;
  size?: 'sm' | 'md' | 'lg';
  owned?: boolean;
  className?: string;
}

/**
 * 护道人头像组件（支持七转觉醒差分）：
 * - 七转及以上（rank >= 4 或 awakened = true）优先加载 `-awakened.webp` 差分；
 * - 若觉醒图尚未到位，自动降级加载常态 `<id>.webp`；
 * - 若均尚未生成，自动平滑降级为暗黑水墨阵营名章立绘，零破图、高辨识度。
 */
export function GuardianPortrait({ id, rank = 0, awakened, size = 'md', owned = true, className = '' }: GuardianPortraitProps) {
  const isAwakened = awakened ?? rank >= 4;
  // 0 = 尝试觉醒差分，1 = 尝试常态立绘，2 = 降级水墨名章
  const [stage, setStage] = useState<0 | 1 | 2>(isAwakened ? 0 : 1);
  useEffect(() => {
    setStage(isAwakened ? 0 : 1);
  }, [id, isAwakened]);

  const cfg = STAR_GUARDIAN_MAP[id];
  const faction = GUARDIAN_FACTIONS[cfg.faction];
  const border = GUARDIAN_RANKS[Math.max(0, Math.min(GUARDIAN_RANKS.length - 1, rank))].borderTone;
  const imgSrc = stage === 0 ? guardianPortraitAsset(id, true) : guardianPortraitAsset(id, false);

  return (
    <span
      className={`sg-portrait sg-size-${size} sg-border-${border} ${owned ? '' : 'is-unowned'} ${isAwakened ? 'is-awakened' : ''} ${className}`}
      style={{ '--sg-color': cfg.combat.color, '--sg-accent': cfg.combat.accent, '--sg-faction': faction.color } as CSSProperties}
      aria-hidden="true"
    >
      {stage < 2 && (
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setStage((prev) => (prev === 0 ? 1 : 2))}
        />
      )}
      {stage === 2 && (
        <span className="sg-portrait-fallback">
          <svg viewBox="0 0 64 64" className="sg-portrait-ring">
            <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
            <circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="4 4" />
            <path d="M32 6L35 12L32 15L29 12Z M32 58L35 52L32 49L29 52Z" fill="currentColor" opacity="0.6" />
          </svg>
          <strong className="sg-portrait-sigil">{cfg.sigil}</strong>
          <small className="sg-portrait-faction">{faction.short}</small>
        </span>
      )}
    </span>
  );
}

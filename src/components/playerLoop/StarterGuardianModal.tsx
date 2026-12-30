import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { CheckCircle2, FastForward, Gift, Shield, Sparkles, Swords, Wind } from 'lucide-react';
import {
  STARTER_GUARDIAN_BONUS_TOKENS,
  STARTER_GUARDIAN_CHOICE_IDS,
  type StarterGuardianChoiceId,
} from '../../data/playerLoopContract';
import { GUARDIAN_FACTIONS, GUARDIAN_ROLES, STAR_GUARDIAN_MAP } from '../../data/starGuardians';
import { factionEmblemAsset, guardianPortraitAsset, guardianUltAsset } from '../../data/towerEcology';
import { STARTER_CEREMONY_COPY, STARTER_GUARDIAN_PITCHES } from '../../data/v11StoryCopy';
import { InkDialog } from '../modals/InkDialog';
import './playerLoop.css';

export interface StarterGuardianModalProps {
  /** 可选默认高亮的首发护道人（默认龙公） */
  initialSelectedId?: StarterGuardianChoiceId;
  onPickStarterGuardian: (guardianId: StarterGuardianChoiceId) => void;
  onClose?: () => void;
  /** 默认以 InkDialog 展示；演播台内可设 false 直接内嵌渲染 */
  asDialog?: boolean;
  className?: string;
}

function PitchIcon({ id }: { id: StarterGuardianChoiceId }) {
  switch (id) {
    case 'long_gong':
      return <Shield size={14} aria-hidden="true" />;
    case 'wu_yong':
      return <Wind size={14} aria-hidden="true" />;
    case 'bo_qing':
      return <Swords size={14} aria-hidden="true" />;
  }
}

export function StarterGuardianModal({
  initialSelectedId = 'long_gong',
  onPickStarterGuardian,
  onClose,
  asDialog = true,
  className = '',
}: StarterGuardianModalProps) {
  const [selectedId, setSelectedId] = useState<StarterGuardianChoiceId>(initialSelectedId);
  const [introSkipped, setIntroSkipped] = useState(false);

  const selectedGuardian = STAR_GUARDIAN_MAP[selectedId];
  const selectedPitch = STARTER_GUARDIAN_PITCHES[selectedId];
  const selectedFaction = GUARDIAN_FACTIONS[selectedGuardian.faction];
  const selectedRole = GUARDIAN_ROLES[selectedGuardian.role];

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const idx = STARTER_GUARDIAN_CHOICE_IDS.indexOf(selectedId);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedId(STARTER_GUARDIAN_CHOICE_IDS[(idx + 1) % STARTER_GUARDIAN_CHOICE_IDS.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedId(
        STARTER_GUARDIAN_CHOICE_IDS[
          (idx - 1 + STARTER_GUARDIAN_CHOICE_IDS.length) % STARTER_GUARDIAN_CHOICE_IDS.length
        ],
      );
    }
  }

  const body = (
    <div className={`pl-starter ${className}`} data-starter-ceremony>
      {/* 紧凑 3 句星穹初降引子（可一键跳过） */}
      {!introSkipped && (
        <section className="pl-starter-intro" data-surface="lacquer" data-starter-intro>
          <div className="pl-starter-intro-head">
            <span className="pl-eyebrow">{STARTER_CEREMONY_COPY.eyebrow}</span>
            <button
              type="button"
              className="pl-skip-btn"
              data-starter-skip-intro
              onClick={() => setIntroSkipped(true)}
            >
              <FastForward size={12} aria-hidden="true" />
              {STARTER_CEREMONY_COPY.skipIntroLabel}
            </button>
          </div>
          <ol className="pl-intro-lines">
            {STARTER_CEREMONY_COPY.introLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </section>
      )}

      {/* 沉浸式主舞台：当前选中大能全幅立绘 + 招牌神通与大白话定位（一屏呈现） */}
      <article
        className="pl-starter-stage"
        data-surface="lacquer"
        style={{
          '--pl-accent': selectedGuardian.combat.color,
          '--pl-glow': selectedGuardian.combat.accent,
        } as CSSProperties}
      >
        <div
          className="pl-starter-stage-bg"
          style={{ backgroundImage: `url("${guardianUltAsset(selectedId)}")` }}
          aria-hidden="true"
        />

        <div className="pl-starter-stage-inner">
          <div className="pl-starter-portrait-frame">
            <img
              src={guardianPortraitAsset(selectedId, false)}
              alt={selectedGuardian.name}
              className="pl-starter-portrait-img"
              draggable={false}
            />
            <span className="pl-starter-rank-tag">五转大能</span>
          </div>

          <div className="pl-starter-hero-info">
            <div className="pl-starter-badges">
              <span className="pl-hook-badge">
                <PitchIcon id={selectedId} />
                {selectedPitch.hookBadge}
              </span>
              <span className="pl-rec-pill">{selectedPitch.recommendLabel}</span>
            </div>

            <div className="pl-starter-name-row">
              <strong className="pl-starter-hero-name">{selectedGuardian.name}</strong>
              <span className="pl-starter-faction-chip" style={{ borderColor: selectedFaction.color, color: selectedFaction.color }}>
                <img src={factionEmblemAsset(selectedGuardian.faction)} className="pl-starter-faction-icon" alt="" aria-hidden="true" />
                {selectedFaction.short} · {selectedRole.short}
              </span>
            </div>

            <p className="pl-starter-pitch">{selectedPitch.pitchLine}</p>

            <div className="pl-starter-ult-strip">
              <small>招牌大招 · {selectedGuardian.ultimateName}</small>
              <span>{selectedGuardian.ultimateDesc}</span>
            </div>

            <blockquote className="pl-starter-quote">「{selectedPitch.joinQuote}」</blockquote>
          </div>
        </div>
      </article>

      {/* 三位大能横向并排速切席（手机 390px 一屏同框，零滚动比较三强！） */}
      <div
        className="pl-starter-picker"
        role="radiogroup"
        aria-label="首发五转护道人三选一"
        onKeyDown={handleKeyDown}
      >
        {STARTER_GUARDIAN_CHOICE_IDS.map((id) => {
          const cfg = STAR_GUARDIAN_MAP[id];
          const pitch = STARTER_GUARDIAN_PITCHES[id];
          const isSelected = id === selectedId;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-starter-choice={id}
              className={`pl-starter-tile ${isSelected ? 'is-selected' : ''}`}
              style={{ '--pl-accent': cfg.combat.color } as CSSProperties}
              onClick={() => setSelectedId(id)}
            >
              <span className="pl-starter-tile-avatar">
                <img src={guardianPortraitAsset(id, false)} alt="" aria-hidden="true" draggable={false} />
                {isSelected && (
                  <span className="pl-starter-tile-check" aria-hidden="true">
                    <CheckCircle2 size={14} />
                  </span>
                )}
              </span>
              <strong className="pl-starter-tile-name">{cfg.name}</strong>
              <span className="pl-starter-tile-hook">
                <PitchIcon id={id} />
                {pitch.hookBadge}
              </span>
            </button>
          );
        })}
      </div>

      {/* 精炼首领附赠 10 请星令条 + 底部鎏金确认大钮 */}
      <footer className="pl-starter-footer">
        <div className="pl-bonus-ribbon is-compact" role="note">
          <Gift size={15} aria-hidden="true" />
          <span>{STARTER_CEREMONY_COPY.bonusBannerTitle}</span>
          <strong className="pl-bonus-pill num-tabular">+{STARTER_GUARDIAN_BONUS_TOKENS} 请星令</strong>
        </div>

        <button
          type="button"
          className="pl-starter-confirm glow-gold-ready"
          data-starter-confirm
          onClick={() => onPickStarterGuardian(selectedId)}
        >
          <Sparkles size={16} aria-hidden="true" />
          {STARTER_CEREMONY_COPY.confirmPrefix}
          {selectedGuardian.name}
          {STARTER_CEREMONY_COPY.confirmSuffix}
        </button>
      </footer>
    </div>
  );

  if (!asDialog) return body;

  return (
    <InkDialog
      title={STARTER_CEREMONY_COPY.title}
      eyebrow={STARTER_CEREMONY_COPY.eyebrow}
      wide
      onClose={onClose}
    >
      <div className="ink-dialog-body">{body}</div>
    </InkDialog>
  );
}

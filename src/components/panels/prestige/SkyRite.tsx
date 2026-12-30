import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ASCENSION_RITE } from '../../../data/ascension';
import { ascensionSpiritCost } from '../../../engine/ascensionEngine';
import { skyBeat } from '../../../engine/prestige/skyBeat';
import { useWorldStore } from '../../../store/worldStore';
import type { AscensionTrial } from '../../../types/longLife';
import { formatNumber } from '../../../utils/format';
import { getPowerMode, subscribePower } from '../../../utils/powerProfile';
import { InkDialog } from '../../modals/InkDialog';
import { SkyGate, SkyWard } from './SkyPainting';
import './SkyStage.css';

const wards = [
  ['spirit', '神识护持', '聚神护身'],
  ['relic', '祭出法宝', '金钟已立'],
  ['law', '法则承雷', '星环已合'],
] as const;

function SkyTrial({ trial }: { trial: AscensionTrial }) {
  const power = useSyncExternalStore(subscribePower, getPowerMode, getPowerMode);
  const spirit = useWorldStore(s => s.spirit);
  const cost = useWorldStore(ascensionSpiritCost);
  const defend = useWorldStore(s => s.defendAscension);
  const [enteredAt] = useState(trial.strike);
  const beat = skyBeat(trial, spirit, cost, power, enteredAt);
  const hit = beat.lastHit;
  const signal = beat.guard ? wards.find(([id]) => id === beat.guard)?.[2]
    : !beat.open ? '待雷眼亮起' : Object.values(beat.can).some(Boolean) ? '此刻护身' : '护法已尽';
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = host.current?.closest('dialog');
    // A paid guard is disabled immediately. Chromium then sends the next
    // shortcut to BODY, not the dialog; only this open trial may handle it.
    function press(event: KeyboardEvent) {
      if (!dialog?.open || event.defaultPrevented || event.isComposing || event.repeat ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (event.target instanceof Node && event.target !== document.body && !dialog.contains(event.target)) return;
      const ward = wards[Number(event.key) - 1];
      if (ward) host.current?.querySelector<HTMLButtonElement>(`[data-sky-guard="${ward[0]}"]`)?.click();
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  return <InkDialog title={ASCENSION_RITE.name} sheetId="prestige:ascension:rite">
    <div ref={host} className="sky-rite num-tabular" data-sky-trial="" data-strike={beat.strike}
      data-guard={beat.guard ?? 'none'} data-window={beat.open ? 'open' : 'charging'} data-power={power}>
      <div className="sky-view" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}art/scene-astral.webp")` }}>
        <SkyWard beat={beat} />
        <div className="sky-phase">
          <strong>{beat.phase}</strong><span>第 {beat.strike} 道</span>
        </div>
        <div className="sky-beads" aria-hidden="true">
          {ASCENSION_RITE.lightning.map((strength, i) =>
            <i key={strength} data-bead={i < trial.strike ? 'past' : i === trial.strike ? 'now' : 'next'}/>)}
        </div>
      </div>
      <div className="sky-tempo">
        <div className="sky-life-label">
          <span>护体气血 <b>{trial.hp}</b> / {trial.maxHp}</span>
          {hit ? <span data-sky-impact="">
            {hit.absorbed > 0 && `化去 ${hit.absorbed} · `}{hit.damage ? `折损 ${hit.damage}` : '无伤'}
          </span> : <span>共渡九雷</span>}
        </div>
        <div role="meter" aria-label="护体气血" aria-valuenow={trial.hp} aria-valuemin={0} aria-valuemax={trial.maxHp} className="sky-life">
          <i data-sky-life="echo" style={{ transform: `scaleX(${beat.hp})` }} />
          <i data-sky-life="actual" style={{ transform: `scaleX(${beat.hp})` }} />
        </div>
        <div className="sky-signal">
          <strong role="status" aria-atomic="true">{signal}</strong>
          <span>雷威 {ASCENSION_RITE.lightning[trial.strike] + trial.strain}</span>
        </div>
        <div className="sky-charge" role="progressbar" aria-label="雷眼蓄势" aria-valuenow={Math.round(beat.charge * 100)}>
          <i style={{ left: `${beat.threshold * 100}%` }} />
          <b key={beat.strike} style={{ transform: `scaleX(${beat.charge})` }} />
        </div>
        <div className="sky-controls" role="group" aria-label="每道雷可护身一次">
          {wards.map(([kind, label], index) => (
            <button key={kind} type="button" data-sky-guard={kind} disabled={!beat.can[kind]}
              aria-pressed={beat.guard === kind} aria-keyshortcuts={String(index + 1)} onClick={() => defend(kind)}>
              <strong><kbd aria-hidden="true">{index + 1}</kbd>{label}</strong>
              <span>{kind === 'spirit' ? spirit < cost ? '神识不足' : `耗 ${cost} 神识`
                : `余 ${kind === 'law' ? trial.lawCharges : trial.relicCharges} 次`}</span>
            </button>
          ))}
        </div>
        <div className="sky-resources"><span>神识 {formatNumber(spirit)}</span><span>雷劫淬炼 {trial.insight}</span></div>
      </div>
    </div>
  </InkDialog>;
}

export default function SkyRite() {
  const trial = useWorldStore(s => s.ascensionTrial);
  const result = useWorldStore(s => s.ascensionResult);
  const celebration = useWorldStore(s => s.realmCelebration);
  const swordAuthority = useWorldStore(s => s.daoTiers.gear_soul === 7);
  const dismiss = useWorldStore(s => s.dismissAscensionResult);
  const [witnessed] = useState(!!trial);
  if (trial) return <SkyTrial trial={trial} />;
  if (!result) return null;
  const success = result.success;
  return <InkDialog title={success ? '破云成境' : '仙门暂闭'} sheetId="prestige:ascension:result"
    eyebrow={success ? `第 ${result.era} 纪元` : ASCENSION_RITE.name} onClose={dismiss}>
    <div className="sky-end" data-sky-result={success ? 'success' : 'failure'} data-sky-arrival={witnessed}>
      <SkyGate crossed={success} />
      {success ? <>
        <h3>太初真仙</h3>
        <p>九雷俱寂，万里天开。</p>
        {swordAuthority && <p>真仙权柄 · 万兵归宗</p>}
        {celebration && <p className="num-tabular">战力 {formatNumber(celebration.before)} → {formatNumber(celebration.after)}</p>}
        <p>仙源 +{result.source}{result.inheritance ? ` · ${result.inheritance}随身` : ''}</p>
      </> : <>
        <h3>且回山中</h3>
        <p>道行仍在。补足灵气，可再叩仙门。</p>
      </>}
      <button className="ink-primary" data-sky-dismiss="" onClick={dismiss}>{success ? '收卷' : '回山调息'}</button>
    </div>
  </InkDialog>;
}

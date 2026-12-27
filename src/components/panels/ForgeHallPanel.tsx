import { useState } from 'react';
import { Flame, Hammer } from 'lucide-react';
import { isStock, matrix } from '../../data/natalCraft/lifetimeGrowth/templates';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { CURRENCY_LOOPS } from '../../engine/equipmentDisclosure';
import { idleMinorRelics, relicDissolveEssence } from '../../engine/gearDepthEngine';
import { sacrificeBarriers } from '../../engine/natalCraft/growth';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { smithPrice24 } from '../../engine/natalCraft/growth/training';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';
import { inkSynth } from '../../audio/inkSynth';
import { formatNumber } from '../../utils/format';
import { ActionForgeButton, JadePopover, RedDotBadge } from '../gameUi';
import { ItemMark } from '../ItemMark';
import { SceneFrame } from '../layout/SceneUi';
import { bodyTrait } from '../relic/Smith';
import { explain, nameOf, stateOf } from '../relic/reading';

type ForgeTab = 'dissolve' | 'smith';

export function ForgeHallPanel() {
  const state = useWorldStore();
  const [tab, setTab] = useState<ForgeTab>('dissolve');
  const [note, setNote] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('relic_wooden_sword');

  const book = api.listOriginals23();
  const lifetime = readLifetime(state);
  const minorRelics = idleMinorRelics(state, state.trackedGearSetId);
  const minorEssence = minorRelics.reduce((sum, id) => sum + relicDissolveEssence(state, id), 0);

  const reclaimableOriginals = book.items.filter(
    (o) =>
      sacrificeBarriers(state, lifetime, o).length === 0 &&
      /^smith:plain:[1-9]\d*$/.test(o.source) &&
      lifetime.items.some((x) => x.id !== o.id && x.species === o.species && x.owner === 'self' && x.phase === 'body'),
  );

  const stockSpecies = Array.from(
    new Set([
      'relic_wooden_sword',
      ...state.ownedRelics.filter(isStock),
      ...state.historicalRelics.filter(isStock),
    ]),
  );
  const activeSpecies = stockSpecies.includes(selectedSpecies) ? selectedSpecies : 'relic_wooden_sword';
  const plainPrice = smithPrice24('plain');
  const fieldPrice = smithPrice24('field');
  const directedPrice = smithPrice24('directed');

  function dissolveAllMinor() {
    if (!minorRelics.length) return;
    if (state.dissolveIdleMinorRelics()) {
      inkSynth.playChime(4);
      setNote(`已将 ${minorRelics.length} 件闲置旧兵化作 ${formatNumber(minorEssence)} 器魄`);
    }
  }

  function reclaimOne(objectId: string, label: string) {
    const q = api.previewOriginalAction23({ type: 'growth', action: { kind: 'reclaim', objectId } });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    inkSynth.play({ kind: 'draw' });
    setNote(`已熔炼 ${label}，得器魄 +${r.receipt?.essenceReturned ?? 2}`);
  }

  function smithWeapon(method: 'plain' | 'field' | 'directed', keep: 'all' | 'special' = 'all') {
    const target = method === 'directed' ? (undefined as string | undefined) : undefined;
    const q = api.previewOriginalAction23({
      type: 'growth',
      action: { kind: 'smith', species: activeSpecies, method, keep, ...(target ? { target } : {}) },
    });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    inkSynth.playChime(4);
    if (r.receipt?.target) {
      setNote(`炉成新坯 · ${RELIC_MAP[activeSpecies]?.name ?? activeSpecies}（${bodyTrait(activeSpecies, r.receipt.trait ?? 'ordinary', r.receipt.aspect27)}）`);
    } else {
      setNote(`未得异质，自动回炉化作器魄 +${r.receipt?.essenceReturned ?? 2}`);
    }
  }

  const currencies = (
    <div className="workshop-currencies num-tabular">
      <JadePopover
        title="灵石 · 来源与用途"
        trigger={
          <span className="workshop-currency-pill">
            <ItemMark id="spiritStones" size={14} />
            灵石 {formatNumber(Math.floor(state.spiritStones))}
          </span>
        }
      >
        <p>{CURRENCY_LOOPS.spiritStones?.oneLiner}</p>
      </JadePopover>
      <JadePopover
        title="器魄 · 来源与用途"
        trigger={
          <span className="workshop-currency-pill">
            <ItemMark id="relicEssence" size={14} />
            器魄 {formatNumber(state.relicEssence ?? 0)}
          </span>
        }
      >
        <p>{CURRENCY_LOOPS.relicEssence?.oneLiner}</p>
      </JadePopover>
    </div>
  );

  return (
    <SceneFrame variant="forge" title="铸剑炉" status={currencies}>
      <div className="workshop-stage">
        <div className="workshop-header-bar">
          <div className="ui-tabs" role="tablist" aria-label="铸剑炉功能">
            <button
              type="button"
              role="tab"
              style={{ position: 'relative' }}
              aria-selected={tab === 'dissolve'}
              aria-pressed={tab === 'dissolve'}
              onClick={() => setTab('dissolve')}
            >
              <Flame size={14} aria-hidden="true" />
              分解换器魄
              <RedDotBadge count={minorRelics.length} show={minorRelics.length > 0} />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'smith'}
              aria-pressed={tab === 'smith'}
              onClick={() => setTab('smith')}
            >
              <Hammer size={14} aria-hidden="true" />
              锻造新兵
            </button>
          </div>
          {note && (
            <p className="workshop-note" role="status">
              {note}
            </p>
          )}
        </div>

        <div className="workshop-body">
          <aside className="workshop-centerpiece" aria-label="暗金铸剑炉">
            <svg className="workshop-furnace-svg" viewBox="0 0 160 160" aria-hidden="true">
              <defs>
                <radialGradient id="forge-glow" cx="50%" cy="55%" r="50%">
                  <stop offset="0%" stopColor="#ffcf78" stopOpacity="0.85" />
                  <stop offset="55%" stopColor="#c46b2b" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#1b1410" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="80" cy="86" r="64" fill="url(#forge-glow)" />
              <path
                d="M44 64 L116 64 L126 112 Q80 132 34 112 Z"
                fill="#1f2328"
                stroke="#d6b16a"
                strokeWidth="2"
              />
              <ellipse cx="80" cy="64" rx="36" ry="10" fill="#2c241d" stroke="#e7c37c" strokeWidth="1.6" />
              <path d="M62 60 Q80 28 98 60 Q80 50 62 60 Z" fill="#f3be62" fillOpacity="0.85" />
              <path d="M52 118 L44 140 M108 118 L116 140 M80 124 L80 144" stroke="#b99352" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            <h3>寒山暗金炉</h3>
            <p>
              当前器魄 <strong className="num-tabular">{formatNumber(state.relicEssence ?? 0)}</strong> · 馆藏兵刃{' '}
              <strong className="num-tabular">{book.items.length}</strong> 件
            </p>
            <p>熔炼闲置旧兵化为器魄，回藏剑阁助主兵升星破限。</p>
          </aside>

          <section className="workshop-content" data-local-scroll aria-label={tab === 'dissolve' ? '炼魄台' : '铸兵台'}>
            {tab === 'dissolve' ? (
              <>
                <div className="workshop-card">
                  <div className="workshop-card-head">
                    <h4>一键炼魄 · 闲置凡/灵器</h4>
                    <span className="ink-tag num-tabular">可炼 {minorRelics.length} 件</span>
                  </div>
                  <p>
                    {minorRelics.length > 0
                      ? `炼化 ${minorRelics.length} 件闲置旧兵，可立得 ${formatNumber(minorEssence)} 器魄。图鉴与定轨资格完好保留。`
                      : '当前行囊中暂无可批量炼魄的闲置凡/灵器。穿戴中、本命与已追踪套装件均受炉印保护。'}
                  </p>
                  <div className="ui-bar">
                    <ActionForgeButton
                      tone="gem"
                      disabled={minorRelics.length === 0}
                      redDot={minorRelics.length > 0}
                      cost={minorRelics.length > 0 ? `立得 +${formatNumber(minorEssence)} 器魄` : undefined}
                      onClick={dissolveAllMinor}
                    >
                      一键分解
                    </ActionForgeButton>
                  </div>
                </div>

                {reclaimableOriginals.length > 0 && (
                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>平锻余坯 · 逐件回炉</h4>
                      <span className="ink-tag num-tabular">{reclaimableOriginals.length} 件</span>
                    </div>
                    <div className="workshop-list">
                      {reclaimableOriginals.map((item) => (
                        <div key={item.id} className="workshop-row">
                          <div className="workshop-row-meta">
                            <strong>{nameOf(item)}</strong>
                            <small>
                              {stateOf(item)} · 未投入 · 回炉可得 2 器魄
                            </small>
                          </div>
                          <button
                            type="button"
                            className="ink-action"
                            onClick={() => reclaimOne(item.id, nameOf(item))}
                          >
                            化作器魄
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="workshop-card">
                  <div className="workshop-card-head">
                    <h4>择器谱 · 另铸新坯</h4>
                    <span className="ink-tag">{matrix[activeSpecies as keyof typeof matrix] ?? '灵材'}</span>
                  </div>
                  <div className="ui-tabs" role="group" aria-label="选择铸造器谱">
                    {stockSpecies.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={activeSpecies === sp}
                        onClick={() => setSelectedSpecies(sp)}
                      >
                        {RELIC_MAP[sp]?.name ?? sp}
                      </button>
                    ))}
                  </div>
                  <p>
                    以灵石与灵草另铸一柄 {RELIC_MAP[activeSpecies]?.name ?? activeSpecies}。平锻必得新坯，炉火试炼可搏先天异质，未中则自动回炉返还器魄。
                  </p>
                  <div className="workshop-list">
                    <div className="workshop-row">
                      <div className="workshop-row-meta">
                        <strong>平锻新坯</strong>
                        <small>灵石 {plainPrice.stones} · 灵草 {plainPrice.units} 株 · 必得素坯</small>
                      </div>
                      <ActionForgeButton
                        tone="jade"
                        disabled={!book.canWrite || state.spiritStones < plainPrice.stones}
                        onClick={() => smithWeapon('plain', 'all')}
                      >
                        平锻
                      </ActionForgeButton>
                    </div>
                    <div className="workshop-row">
                      <div className="workshop-row-meta">
                        <strong>炉火寻质</strong>
                        <small>灵石 {fieldPrice.stones} · 灵草 {fieldPrice.units} 株 · 寻先天异质，余坯自动炼魄</small>
                      </div>
                      <ActionForgeButton
                        tone="gold"
                        disabled={!book.canWrite || state.spiritStones < fieldPrice.stones}
                        onClick={() => smithWeapon('field', 'special')}
                      >
                        寻质铸兵
                      </ActionForgeButton>
                    </div>
                    {state.realmIndex >= 2 && (
                      <div className="workshop-row">
                        <div className="workshop-row-meta">
                          <strong>筑基精锻（保底异质）</strong>
                          <small>灵石 {directedPrice.stones} · 灵草 {directedPrice.units} 株 · 更高异质率</small>
                        </div>
                        <ActionForgeButton
                          tone="gold"
                          disabled={!book.canWrite || state.spiritStones < directedPrice.stones}
                          onClick={() => smithWeapon('field', 'all')}
                        >
                          精锻入袋
                        </ActionForgeButton>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </SceneFrame>
  );
}

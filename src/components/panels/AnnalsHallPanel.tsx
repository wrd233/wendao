import { useState } from 'react';
import { BookOpen, Flame, Lock, Shield, Unlock } from 'lucide-react';
import { NATAL_FORGE_TIERS } from '../../data/gearDepth';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { originalGrade } from '../../engine/natalCraft/growth';
import { enhanceCapFor } from '../../engine/natalCraft/growth/training';
import { useWorldStore } from '../../store/worldStore';
import * as api from '../../store/natalCraft';
import { inkSynth } from '../../audio/inkSynth';
import { formatNumber } from '../../utils/format';
import { ActionForgeButton, GameSlotGrid } from '../gameUi';
import { ItemMark } from '../ItemMark';
import { SceneFrame } from '../layout/SceneUi';
import { Annals } from '../relic/Annals';
import { Portrait } from '../relic/Portrait';
import { bodyTrait } from '../relic/Smith';
import { explain, mark as originalMark, nameOf, source, stateOf, type Piece } from '../relic/reading';

type AnnalsTab = 'history' | 'contract' | 'heirloom';

const grade = (x: Piece) => (['rare', 'epic', 'mythic', 'immortal'] as const)[originalGrade(x)];

export function AnnalsHallPanel() {
  const state = useWorldStore();
  const book = api.listOriginals23();
  const [tab, setTab] = useState<AnnalsTab>('history');
  const [selectedId, setSelectedId] = useState<string | undefined>(book.contract ?? book.slots.weapon ?? book.items[0]?.id);
  const [titleDraft, setTitleDraft] = useState('');
  const [note, setNote] = useState('');

  const o = book.items.find((x) => x.id === selectedId) ?? book.items[0];

  function runLifeAction(
    label: string,
    kind: 'bind' | 'switch' | 'release' | 'renew' | 'lock' | 'unlock' | 'carry' | 'uncarry',
  ) {
    if (!o) return;
    const q = api.previewOriginalAction23({ type: 'life', action: { kind, id: o.id } });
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
    setNote(`${label} · 已成`);
  }

  function runRename() {
    if (!o || !titleDraft.trim()) return;
    const q = api.previewOriginalAction23({
      type: 'life',
      action: { kind: 'rename', id: o.id, name: titleDraft.trim() },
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
    setTitleDraft('');
    inkSynth.play({ kind: 'draw' });
    setNote(`已亲笔题名：${titleDraft.trim()}`);
  }

  function runConsecrate() {
    if (!o) return;
    const q = api.previewOriginalAction23({ type: 'growth', action: { kind: 'consecrate', objectId: o.id } });
    if (!q.ok) {
      setNote(explain(q.reason));
      return;
    }
    const r = api.commitOriginalAction23(q.ticket, { deliberate: true });
    if (!r.ok) {
      setNote(explain(r.reason));
      return;
    }
    const forged = api.listOriginals23().items.find(item => item.id === o.id);
    if (r.duplicate || !forged || forged.forge <= o.forge) {
      setNote('本命祭炼未升阶。');
      return;
    }
    inkSynth.playChime(5);
    setNote(`本命祭炼 · 进境至 ${NATAL_FORGE_TIERS[forged.forge]?.name ?? '第 ' + forged.forge + ' 阶'}`);
  }

  const bound = !!o && book.contract === o.id;
  const owned = !!o && stateOf(o) === '真品';
  const cap = o ? enhanceCapFor(o, state) : 20;

  return (
    <SceneFrame
      variant="annals"
      title="器传阁"
      status={
        <span className="ink-tag num-tabular">
          历世器谱 {state.historicalRelics.length} 件 · 护道传承 {state.inheritedRelicIds.length} 件
        </span>
      }
    >
      <div className="workshop-stage">
        <div className="workshop-header-bar">
          <div className="ui-tabs" role="tablist" aria-label="器传阁分卷">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              aria-pressed={tab === 'history'}
              onClick={() => setTab('history')}
            >
              <BookOpen size={14} aria-hidden="true" />
              兵器履历
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'contract'}
              aria-pressed={tab === 'contract'}
              onClick={() => setTab('contract')}
            >
              <Flame size={14} aria-hidden="true" />
              本命绑定
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'heirloom'}
              aria-pressed={tab === 'heirloom'}
              onClick={() => setTab('heirloom')}
            >
              <Shield size={14} aria-hidden="true" />
              锁定传承
            </button>
          </div>
          {note && (
            <p className="workshop-note" role="status">
              {note}
            </p>
          )}
        </div>

        {!o ? (
          <p className="scene-empty">阁中尚无录册兵刃。</p>
        ) : (
          <div className="workshop-body">
            <aside className="workshop-centerpiece" aria-label="当前阅卷兵刃">
              <div style={{ width: 120, height: 150, position: 'relative', display: 'grid', placeItems: 'center' }}>
                <Portrait o={o} bound={bound} />
              </div>
              <h3>{nameOf(o)}</h3>
              <p className="num-tabular">
                {o.stars}★ · 强化 {o.enhance ?? 0}/{cap} · {bodyTrait(o.species, o.innate, o.aspect27)}
              </p>
              <p>
                {originalMark(o)} · {source(o)}
                {o.used > 0 ? ` · 同行 ${o.used} 战` : ''}
              </p>
              {book.items.length > 1 && (
                <div style={{ width: '100%' }}>
                  <GameSlotGrid
                    label="切换阅卷兵刃"
                    columns={Math.min(4, book.items.length)}
                    selected={o.id}
                    onPick={(id) => {
                      setSelectedId(id);
                      setNote('');
                    }}
                    items={book.items.map((x) => ({
                      id: x.id,
                      name: nameOf(x),
                      icon: <ItemMark id={x.species} name={nameOf(x)} size={32} />,
                      rank: grade(x),
                      badge: '+' + (x.enhance ?? 0),
                      dot: book.contract === x.id ? 'worn' : undefined,
                    }))}
                  />
                </div>
              )}
            </aside>

            <section className="workshop-content" data-local-scroll aria-label="器传阁正文">
              {tab === 'history' && (
                <>
                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>亲笔题名</h4>
                      {o.name && <span className="ink-tag">已题名</span>}
                    </div>
                    <div className="workshop-rename-row">
                      <input
                        type="text"
                        maxLength={12}
                        aria-label="为兵刃题名"
                        placeholder="为这柄兵刃题写名号…"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                      />
                      <ActionForgeButton
                        tone="jade"
                        disabled={!owned || !titleDraft.trim()}
                        onClick={runRename}
                      >
                        落墨题名
                      </ActionForgeButton>
                    </div>
                  </div>
                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>器身纪要与历劫旧影</h4>
                      <span className="ink-tag num-tabular">留痕 {o.scars.length} 道</span>
                    </div>
                    <Annals key={o.id} o={o} replay={() => setNote('旧影已映入识海')} />
                  </div>
                </>
              )}

              {tab === 'contract' && (
                <>
                  <div className="workshop-oath-banner">
                    <strong>以此身 · 伴此器</strong>
                    <p>
                      {bound
                        ? '本命道契已连。卸下仍留契，可在此继续祭炼或解契。'
                        : state.realmIndex < 2
                          ? '需修至筑基期，方可立下本命道契。'
                          : !o.used
                            ? '需携此兵亲赴一战，方能感应器心立契。'
                            : '机缘已足，可与此器结下本命道契。'}
                    </p>
                  </div>
                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>道契执掌</h4>
                      <span className="ink-tag">{bound ? NATAL_FORGE_TIERS[o.forge]?.name ?? '本命初契' : '未结契'}</span>
                    </div>
                    <div className="ui-bar">
                      <ActionForgeButton
                        tone="gold"
                        disabled={!owned || (!bound && (state.realmIndex < 2 || !o.used))}
                        onClick={() =>
                          runLifeAction(
                            bound ? '解除本命' : book.contract ? '改立本命契' : '本命立契',
                            bound ? 'release' : book.contract ? 'switch' : o.bonded ? 'renew' : 'bind',
                          )
                        }
                      >
                        {bound ? '解除本命' : book.contract ? '改立本命契' : '与此器立契'}
                      </ActionForgeButton>
                      {bound && (
                        <ActionForgeButton tone="jade" onClick={runConsecrate}>
                          本命祭炼
                        </ActionForgeButton>
                      )}
                    </div>
                  </div>
                </>
              )}

              {tab === 'heirloom' && (
                <>
                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>珍品锁印</h4>
                      <span className="ink-tag">{o.locked ? '已锁定' : '未锁定'}</span>
                    </div>
                    <p>锁定后的兵刃在铸剑炉中绝不会被误化为器魄。</p>
                    <div className="ui-bar">
                      <ActionForgeButton
                        tone="jade"
                        disabled={!owned}
                        onClick={() => runLifeAction(o.locked ? '解除锁定' : '锁定珍品', o.locked ? 'unlock' : 'lock')}
                      >
                        {o.locked ? <Unlock size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                        {o.locked ? '解除锁定' : '锁定此兵'}
                      </ActionForgeButton>
                    </div>
                  </div>

                  <div className="workshop-card">
                    <div className="workshop-card-head">
                      <h4>历世见证与器谱</h4>
                      <span className="ink-tag num-tabular">第 {state.reincarnationCount + 1} 世</span>
                    </div>
                    <p>
                      已入谱器物 {formatNumber(state.historicalRelics.length)} 件 · 护道传承{' '}
                      {formatNumber(state.inheritedRelicIds.length)} 件 · 虚影待醒 {formatNumber(state.phantomRelicIds.length)} 件。
                    </p>
                    {state.historicalRelics.length > 0 && (
                      <div className="workshop-list">
                        {state.historicalRelics.slice(0, 8).map((sp) => (
                          <div key={sp} className="workshop-row">
                            <div className="workshop-row-meta">
                              <strong>{RELIC_MAP[sp]?.name ?? sp}</strong>
                              <small>
                                {state.inheritedRelicIds.includes(sp)
                                  ? '历世护道传承'
                                  : state.ownedRelics.includes(sp)
                                    ? '本世在阁'
                                    : '前世留名'}
                              </small>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </SceneFrame>
  );
}

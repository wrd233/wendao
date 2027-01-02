import { useState } from 'react';
import { readOriginalJourney24 } from '../../engine/natalCraft/lifetime/journey';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { resolveGearMechanisms } from '../../engine/gearMechanisms';
import { useWorldStore } from '../../store/worldStore';
import { HERB_MAP } from '../../data/herbs';
import type { CraftDebit24 } from '../../store/natalCraft';
import { source, stateOf, type Piece } from './reading';
import { Action, JadeControl } from '../system';

export function Horizon({ o, worn }: { o: Piece; worn: boolean }) {
  const state = useWorldStore();
  if (stateOf(o) !== '真品' || o.form !== o.species) return null;
  const spirit = relicSpiritLevel(o.spirit);
  if (o.species === 'relic_wooden_sword') {
    let active = false;
    const rank = worn
      ? resolveGearMechanisms(state, (key, kind, id) => {
          if (kind === 'relic' && key === 'split' && id === o.species) active = true;
        }).split
      : 0;
    const goal = o.stars < 3 && spirit < 3 ? 3 : o.stars < 5 && spirit < 6 ? 5 : 0;
    return (
      <p className="horizon">
        <strong>
          {active && rank
            ? '入塔 · 命中分出' + (rank === 2 ? '三' : '两') + '剑'
            : goal === 3
              ? '分剑穿阵'
              : '佩上后入塔查看剑势'}
        </strong>
        {goal !== 0 && (
          <span>
            {goal === 3 ? '分两剑' : '分三剑'} · 再升 {goal - o.stars} 星，或器灵再升{' '}
            {goal === 3 ? 3 - spirit : 6 - spirit} 阶
          </span>
        )}
      </p>
    );
  }
  return (
    <p className="horizon">
      {o.stars} 星 · 器灵 {spirit} 阶 · 强化 {o.enhance ?? 0} 重
    </p>
  );
}

const names = {
  stones: '灵石',
  spirit: '神识',
  essence: '器魄',
  karma: '心魔',
  fragments: '宗门碎片',
  reforgeStones: '洗练石',
  tokens: '寻仙令',
};
export function Debit({ bill }: { bill: CraftDebit24 }) {
  if (!bill.changes.length) return null;
  return (
    <JadeControl kind="disclosure" label="本次收支" className="debit">
      {bill.changes.map(({ resource, before, after }) => (
        <div key={resource}>
          {resource.startsWith('herb:')
            ? (HERB_MAP[resource.slice(5)]?.name ?? '灵材')
            : names[resource as keyof typeof names]}
          {'　'}{before} → {after}
        </div>
      ))}
    </JadeControl>
  );
}

export type Moment = '砺刃' | '结契' | '渡劫';
export function Annals({ o, replay }: { o: Piece; replay: (m: Moment) => void }) {
  const state = useWorldStore();
  const record = readOriginalJourney24(state, o.id);
  const [more, toggle] = useState(false);
  if (!record) return null;
  const firstWin=record.events.find(e=>e.kind==='win');
  const events = record.events.map((e) => ({
    life: e.life,
    epoch: e.epoch,
    text: {
      acquire: source(o) || '入藏',
      win: (firstWin===e?'初胜 · ':'')+'同破锁妖塔第 ' + e.evidence.slice(6) + ' 层',
      kill: '初斩妖敌 · 锁妖塔第 ' + e.evidence.split(':')[1] + ' 层',
      bind: '与你结下本命契',
      forge: '重定招式',
      lend: '借予弟子',
      return: '收回身边',
      gift: '赠予弟子',
      reunion: '与故人重逢',
      redeem: '寻回真身',
    }[e.kind],
  }));
  const rites = record.rites.map((s, i) => ({
    life: s.life,
    epoch: null,
    text: { breakthrough: '破境', refinery: '炼器', ascension: '飞升' }[s.kind] + ' · 第 ' + (i + 1) + ' 痕 · ' + ({open:'未决',later:'暂缓',declined:'舍弃',taken:'已取'})[s.choice],
  }));
  const rows = [...events, ...rites].sort((a, b) => a.life - b.life);
  const recent = rows.length > 3 && !more ? [rows[0], ...rows.slice(-2)] : rows;
  return (
    <>
      {record.uses>0 && <p>出战 {record.uses} 次 · 首战层数未记。{record.firstKill?'初斩于锁妖塔第 '+record.firstKill.floor+' 层':'初斩未见记录'}</p>}
      {record.firstRescue && <p>护主一役 · 第 {record.firstRescue.floor} 层，替你挡下致命一击。</p>}
      {record.firstParting && <p>曾在轮回时暂别，仍留着当日的印记。</p>}
      {record.rights.issued>0 && <p data-rights={record.rights.taken}>
        {record.rights.taken===0?'尚未取雷':record.rights.taken===9?'九雷尽炼':'已炼 '+record.rights.taken+' 道'} · 暂缓 {record.rights.deferred} · 舍弃 {record.rights.declined} · 未决 {record.rights.open} · 入招 {record.rights.installed}
      </p>}
      {rows.length > 0 && (
        <ol className="annals">
          {recent.map(({ life, epoch, text }, i) => (
            <li key={i}>
              <small>
                {epoch ? '飞升 ' + epoch + ' 次 · ' : ''}第 {life} 世
              </small>
              {text}
            </li>
          ))}
        </ol>
      )}
      {rows.length > 3 && (
        <button onClick={() => toggle(!more)}>{more ? '收起' : '全部经历 · ' + rows.length}</button>
      )}
      {o.form === o.species &&
        ['relic_wooden_sword', 'relic_silk_sword', 'relic_iron_cleaver', 'relic_water_mirror'].includes(
          o.species,
        ) && (
          <JadeControl kind="disclosure" label="辨认器身">
            <p className="wd-t2" style={{ margin: '0 0 4px' }}>穗结随炉印而异，契成系朱穗。柄上每道金箍记一重强化。</p>
            <p className="wd-t2" style={{ margin: 0 }}>同行一、十、百、千次各留一枚菱钉。渡劫留纹，取雷填金，炼入招式才显雷芒。</p>
          </JadeControl>
        )}
      {record.guardedNine && <p>你曾亲手护它渡尽九雷，成就铭文。</p>}
      {record.unassignedNine && <p>同名器尚有旧档九雷护持记录，归属待定。</p>}
      {((o.enhance ?? 0) > 0 || o.bonded || rites.length > 0) && (
        <JadeControl kind="disclosure" label="静观旧影">
          <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
            {(o.enhance ?? 0) > 0 && <Action tone="secondary" size="compact" verb="砺刃" onIntent={() => replay('砺刃')} />}
            {o.bonded && <Action tone="secondary" size="compact" verb="结契" onIntent={() => replay('结契')} />}
            {rites.length > 0 && <Action tone="secondary" size="compact" verb="渡劫" onIntent={() => replay('渡劫')} />}
          </div>
        </JadeControl>
      )}
    </>
  );
}

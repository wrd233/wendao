import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../../engine/saveEngine';
import { mechanismSummary, type MechanismStamp } from '../../../engine/gearMechanisms';
import { BuildRibbon, firstTry, MechanismChange, MechanismDetails, RelicSignature, TechniqueSignature } from './BuildRibbon';

describe('塔前战印 · 只说此刻能使出的招式', () => {
  it('白身不杜撰战印；藏剑阁与备战共用同一条提示', () => {
    const empty = { stamps: [], reactions: [] };
    const roll = renderToStaticMarkup(<BuildRibbon summary={empty}/>);
    const hall = renderToStaticMarkup(<BuildRibbon summary={empty} onRead={() => {}}/>);
    expect(roll).not.toContain('data-seal=');
    expect(roll).toContain('佩上法宝');
    expect(hall).toContain('佩上法宝');
    expect(hall).toContain('aria-haspopup="dialog"');
    expect(roll).toContain('aria-expanded="false"');
  });

  it('六印时首行只排五枚；展开有第六印、来源、全部联动和加强幅度', () => {
    const keys = ['split', 'storm', 'orbit', 'bell', 'venom', 'reflux'] as const;
    const stamps = keys.map((key, i): MechanismStamp => ({
      key, rank: i === 5 ? 2 : 1, name: '战印' + i, line: '身法' + i, sources: ['来处' + i],
    }));
    const summary = { stamps, reactions: ['借剑召雷', '借毒惊雷'] };
    const roll = renderToStaticMarkup(<BuildRibbon summary={summary}/>);
    expect(roll.match(/data-seal=/g)).toHaveLength(5);
    expect(roll).toContain('借剑召雷');
    expect(roll).not.toContain('来处5');
    const details = renderToStaticMarkup(<MechanismDetails summary={summary}/>);
    for (const text of ['身法5', '来处5', '借毒惊雷', '借剑召雷']) expect(details).toContain(text);
  });

  it('换装前同时交代所获与所失，出现联动不可只写属性数字', () => {
    const state = createInitialState(130);
    state.realmIndex = 6;
    const old = 'relic_cloud_sword', next = 'relic_mingwang_staff';
    state.ownedRelics = [old, next];
    state.equippedBySlot.weapon = old;
    state.equippedRelics = [old];
    state.relicStars[old] = 4;
    const patch = { equippedBySlot: { ...state.equippedBySlot, weapon: next }, equippedRelics: [next] };
    const before = JSON.stringify(state);
    const line = renderToStaticMarkup(<MechanismChange state={state} patch={patch}/>);
    expect(line).toContain('金钟破定');
    expect(line).toContain('分剑穿阵');
    expect(renderToStaticMarkup(<RelicSignature state={state} id={next}/>)).toContain('借4星');
    expect(JSON.stringify(state)).toBe(before);
  });

  it('未同修的功法给出可搭配的另一卷，但不宣称出战已合击', () => {
    const state = createInitialState(100);
    state.unlockedTechniques = ['tech_qingyun_sword', 'tech_sword_rain_intent'];
    state.equippedTechniques = ['tech_qingyun_sword'];
    const signature = renderToStaticMarkup(<TechniqueSignature state={state} id="tech_qingyun_sword"/>);
    expect(signature).toContain('万剑归宗篇');
    expect(signature).not.toContain('正在合击');
    expect(mechanismSummary(state).stamps.flatMap(s => s.sources)).not.toContain('青霄万剑劫');
  });

  it('联动强化时，铭签显示真正入塔的四敌；尚未解封的旧铭不冒称可施展', () => {
    const state = createInitialState(5);
    state.realmIndex = 6;
    const id = 'relic_cloud_sword', box = 'relic_thunder_box';
    state.ownedRelics = [id, box];
    state.equippedBySlot.weapon = id;
    state.equippedBySlot.artifact = box;
    state.equippedRelics = [id, box];
    state.relicInscriptions[id] = { id: 'storm_etch', tierId: 'silver' };
    const active = renderToStaticMarkup(<RelicSignature state={state} id={id}/>);
    expect(active).toContain('连四敌');
    state.phantomRelicIds = [id];
    state.realmIndex = 2;
    const dormant = renderToStaticMarkup(<RelicSignature state={state} id={id}/>);
    expect(dormant).toContain('真身方可用');
    expect(dormant).not.toContain('连四敌');
  });

  it('换下两相合的器法，先说失去的印，再逐行展开断开的联动', () => {
    const state = createInitialState(1);
    const sword = 'relic_cloud_sword';
    state.ownedRelics = [sword];
    state.equippedBySlot.weapon = sword;
    state.equippedRelics = [sword];
    state.relicInscriptions[sword] = { id: 'storm_etch', tierId: 'silver' };
    const patch = { equippedBySlot: { ...state.equippedBySlot, weapon: null }, equippedRelics: [] };
    const comparison = renderToStaticMarkup(<MechanismChange state={state} patch={patch}/>);
    expect(comparison).toContain('<summary>');
    expect(comparison).toContain('<li>分剑暴击也能引雷</li>');
    expect(comparison).toContain('分剑穿阵、霆鸣链雷');
  });

  it('初获可用器只指向可实装的一件，不把未有之物列作战印', () => {
    const state = createInitialState(101);
    state.ownedRelics.push('relic_iron_cleaver');
    expect(firstTry(state)).toMatchObject({ id: 'relic_iron_cleaver' });
    state.starterReplicaIds = ['relic_iron_cleaver'];
    expect(firstTry(state)).toBeUndefined();
  });
});

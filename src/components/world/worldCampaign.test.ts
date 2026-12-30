import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { REALMS } from '../../data/realms';
import { joinSchool } from '../../engine/schoolEngine';
import { foundSect, recruitDisciple } from '../../engine/sectEngine';
import { campaign, quietSeal } from './worldCampaign';
import { filteredLandmarks, projectWorld } from './worldProjection';

function start() {
  return { ...createInitialState(1_790_000_000_000), realmIndex: 6, spiritStones: 1_000_000,
    unlockedSystems: [...REALMS[6].unlocksSystems], daoTiers: { sect_court: 1 } };
}

function opened() {
  const s = start();
  const temple = { ...s, ...foundSect(s, '青崖剑宗')! };
  return { ...temple, ...recruitDisciple(temple, () => .4)!.nextState };
}

describe('九州首焦只指路，不换门槛', () => {
  it('立宗、招徒与首征依次开卷，既有八门和论道台并未锁回', () => {
    const s = start();
    const temple = { ...s, ...foundSect(s, '青崖剑宗')! };
    expect(campaign(s, projectWorld(s))).toMatchObject({ tier: 1, focus: { id: 'home', action: '立宗定名' }, recruit: false });
    expect(campaign(temple, projectWorld(temple))).toMatchObject({ focus: { id: 'home' }, recruit: true });
    const trained = opened();
    const atlas = projectWorld(trained);
    const before = structuredClone(atlas);
    const scroll = campaign(trained, atlas);
    expect(scroll).toMatchObject({ tier: 1, focus: { id: 'vein:jade_spring' } });
    expect(quietSeal(scroll.focus, scroll)).toBe(false);
    const visits = filteredLandmarks(atlas.landmarks, 'school');
    expect(visits).toHaveLength(9);
    expect(visits.some(p => !p.locked && quietSeal(p, scroll))).toBe(true);
    expect(atlas).toEqual(before);
  });

  it('缺灵石不误称能开山，旧师门在立宗前后都不退入雾中', () => {
    const s = start();
    s.bodyTemperExp = 1e9;
    const joined = { ...s, ...joinSchool(s, 'qingyun')!, spiritStones: 0 };
    const guide = campaign(joined, projectWorld(joined));
    expect(guide.focus.action).toBe('访山门');
    expect(guide.activeSchool?.id).toBe('school:qingyun');
    expect(quietSeal(guide.activeSchool!, guide)).toBe(false);
    const disciple = { ...opened(), activeSchoolId: joined.activeSchoolId };
    const founded = campaign(disciple, projectWorld(disciple));
    expect(founded.focus.id).toBe('vein:jade_spring');
    expect(quietSeal(founded.activeSchool!, founded)).toBe(false);
  });

  it('首脉点亮可访名门，多脉后重看前线，防守告急压过普通邀约', () => {
    const s = opened();
    s.bodyTemperExp = 1e9;
    s.sect.controlledVeins = ['jade_spring'];
    const first = campaign(s, projectWorld(s));
    expect(first.tier).toBe(2);
    expect(first.focus.kind).toBe('school');
    expect(quietSeal(first.focus, first)).toBe(false);
    s.sect.controlledVeins.push('bamboo_glen');
    expect(campaign(s, projectWorld(s))).toMatchObject({ tier: 3, focus: { kind: 'vein', tone: 'gold' } });
    s.daoTiers.sect_court = 2;
    s.sectInvasion = { veinId: 'bamboo_glen', serial: 1 };
    expect(campaign(s, projectWorld(s)).focus.route).toEqual({ system: 'sect', sheet: 'sect:defense' });
  });

  it('未开宗道照常看风闻，信札不必等首脉', () => {
    const s = start();
    s.realmIndex = 5;
    s.unlockedSystems = [...REALMS[5].unlocksSystems];
    const atlas = projectWorld(s);
    expect(campaign(s, atlas).focus).toBe(atlas.news);
    const beginner = opened();
    beginner.clones.notices = [{ eventId: 'moon_ferry', serial: 1 }];
    expect(campaign(beginner, projectWorld(beginner)).focus.id).toEqual('clone:letters');
  });
});

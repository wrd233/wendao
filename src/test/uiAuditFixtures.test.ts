import { expect, it, vi } from 'vitest';
import { ABYSS_START } from '../data/abyss';
import { REALMS } from '../data/realms';
import { startAscension } from '../engine/ascensionEngine';
import { marketDisclosure } from '../engine/craftDisclosure';
import { meridianKey, openMeridianPage } from '../engine/meridianDao/archive';
import { readMeridianBook } from '../engine/meridianDao/records';
import { inspectPocketSeal } from '../engine/pocketCosmosEngine';
import { canReincarnate, canReturnToMortalRealm } from '../engine/prestigeEngine';
import { startRefining } from '../engine/refiningEngine';
import { decodeSave, serializeSave } from '../engine/saveEngine';
import { computeUxSignals } from '../engine/uxSignals';
import { AUDIT_SAVE_IDS, createAuditMeridianBook, createUiAuditFixture, createUpperRealmFixture, encodeAuditSave } from './uiAuditFixtures';

const at = 1700000000000;
it.each(AUDIT_SAVE_IDS)('%s 通过真实 V21 导入并保留该阶段的操作', id => {
  const s = createUiAuditFixture(id,at);
  const back = decodeSave(encodeAuditSave(s))!;
  expect(back.schemaVersion).toBe(21);
  expect(JSON.parse(serializeSave(back,at))).toEqual(JSON.parse(serializeSave(s,at)));
  expect(back.unlockedSystems).toEqual(REALMS[back.realmIndex].unlocksSystems);
  const ux = computeUxSignals(back);
  switch (id) {
    case '01_early_qi':
      expect(ux.meridian.subBadges.acupoints.dot).toBe(true);
      expect(back.unlockedSystems).toEqual(['meridian','combat']);
      break;
    case '02_foundation_cave_gear':
      expect(back.caveGrid.map(r=>r.length)).toEqual([5,5,5,5,5]);
      expect(ux.gear.subBadges.enhance.dot && ux.gear.subBadges.star.dot).toBe(true);
      expect(ux.hub.subBadges.coffer.dot).toBe(true);
      expect(back.trackedDaoId).toBe('gear_soul');
      break;
    case '03_jindan_alchemy_market':
      expect(marketDisclosure(back)).toEqual({night:true,seeking:true,appraisal:true,gathering:true});
      expect(back.spiritFire).toBe('lotus');
      expect(ux.alchemy.subBadges.clues.dot && ux.alchemy.subBadges.brew.dot && ux.arena.hasRedDot).toBe(true);
      break;
    case '04_yuanying_refining_meridian':
      expect(ux.clones.subBadges.letters.dot && ux.refining.subBadges.wash.dot).toBe(true);
      expect(startRefining(back,back.natalWeaponId!,'silver','stones',()=>.2,true)).toBeTruthy();
      break;
    case '05_huashen_sect_star_cosmos':
      expect(ux.sect.subBadges.veins.dot && ux.talents.subBadges.summon.dot && ux.laws.subBadges.learn.dot).toBe(true);
      expect(inspectPocketSeal(back).reason).toBeNull();
      expect(back.sect.disciples).toHaveLength(3);
      break;
    case '06_endgame_ascension':
      expect(canReincarnate(back)).toBe(true);
      expect(startAscension(back)).toBeTruthy();
      expect(ux.prestige.subBadges.ascend.dot).toBe(true);
  }
});
it('补充上界档从飞升结算生成，可重入凡尘', () => {
  const upper = decodeSave(encodeAuditSave(createUpperRealmFixture(at)))!;
  expect(upper.bestTowerWave).toBeGreaterThanOrEqual(ABYSS_START);
  expect(canReturnToMortalRealm(upper)).toBe(true);
});
it('独立手记按当前沙箱的备份绑定，六试逐步复演通过', () => {
  const s = createUiAuditFixture(AUDIT_SAVE_IDS[3],at);
  const map = new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k) ?? null});
  try {
    const owner = openMeridianPage(s)!.page.owner;
    map.set(meridianKey,createAuditMeridianBook(s,owner));
    expect(readMeridianBook(s).proofs).toHaveLength(6);
    const page = openMeridianPage(s)!.page;
    expect(computeUxSignals(s,{meridianBook:page}).meridian.subBadges.journal.count).toBe(3);
  } finally { vi.unstubAllGlobals(); }
});

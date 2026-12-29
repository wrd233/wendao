import { expect, it } from 'vitest';
import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { SCENE_LORE } from '../data/lore';
import { daoPathCopy, daoTierCopy, deepCopy, deepCopyCatalog, getDeepCopy, meridianTrialCopy, sceneCopy } from './deepCopyCatalog';
import { parseStoryRichText, stripRichText, validateRichText } from './richText';

function check(s:string) {
  expect(validateRichText(s),s).toEqual([]);
  expect(new Set(parseStoryRichText(s).map(p=>p.tone))).toEqual(new Set(['plain','gold','gain','trigger','cost']));
  expect(stripRichText(s)).not.toMatch(/undefined|\*\*|\+\+|--|\[\[|\]\]/);
}
it('覆盖仙山与登记在册的十七景',()=>{
  expect(Object.keys(sceneCopy).sort()).toEqual(['hub',...Object.keys(SCENE_LORE)].sort());
  expect(Object.keys(deepCopy).length).toBeGreaterThanOrEqual(25);
  expect(getDeepCopy('combat:dream')).toContain('幻境');
});
it.each(Object.entries(deepCopyCatalog))('%s 四种标记完整，纯文本没有残留',(_,s)=>check(s));
it.each(DAO_IDS)('%s 各阶目标取自现行阶途',id=>{
  const rows=daoPathCopy.find(p=>p.id===id)!.tiers;
  expect(rows).toHaveLength(DAO_LADDER[id].maxTier);
  rows.forEach((row,i)=>{check(row);expect(row).toContain(DAO_LADDER[id].tiers[i][2]);});
});
it('寒潭到借雷共六试，脉道有第五阶且止于第七阶',()=>{
  expect(meridianTrialCopy).toHaveLength(6);
  for(const t of meridianTrialCopy) check(t.richText);
  expect(daoTierCopy('meridian_innate',5)).toContain(DAO_LADDER.meridian_innate.tiers[4][2]);
  expect(daoTierCopy('meridian_innate',8 as Parameters<typeof daoTierCopy>[1])).toBeUndefined();
});

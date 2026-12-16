export async function baseline(t) {
  await t.gates();
  await t.shot('path');
  t.check(await t.by('.talent-branch-pill').count()===11,'旧版页签数');
  await t.action('[data-guide=nascent-first-star]','一炁开天');
  await t.action('dialog[open] .sheet-actions .ink-primary','参悟点亮');
  await t.gone('dialog[open]');
  t.check((await t.read()).talentRanks.path_breath===1,'第一星');
  await t.action(t.by('.talent-branch-pill').nth(2),'剑宫');
  await t.shot('sword');
  await t.action('.talent-core-btn','虚空星孔');
  await t.action('.star-core-item:has-text("剑魄")','镶嵌剑魄');
  t.check((await t.read()).starCoreSockets[0]==='sword_core','星孔');
  await t.shot('cores');
  await t.close();
  await t.action(t.by('.talent-branch-pill').last(),'十二星宿');
  await t.shot('constellations');
  await t.home();
  await t.gates('laws');
  await t.shot('laws');
  await t.action('.law-library button:has-text("须弥岁轮")','须弥岁轮');
  await t.shot('sumeru');
  await t.action('[data-guide=law-weave-sumeru_wheel]','领悟并织入');
  await t.close();
  await t.refresh();
  const s=await t.read();
  t.check(s.talentRanks.path_breath===1&&s.starCoreSockets[0]==='sword_core'&&s.equippedLaws.includes('sumeru_wheel'),'旧档刷新');
}

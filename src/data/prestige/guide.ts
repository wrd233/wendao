import { DAO_UPGRADE_MAP, daoUpgradeCost } from '../destinies';

// 只取静态条目。例中元婴、亲历二十层，不另计奇遇与金丹加成。
export const sampleFruits = 36;
export const memoryCost = daoUpgradeCost(DAO_UPGRADE_MAP.dao_auto_meridian, 0);
export const sampleFates = ['destiny_sword_fetus', 'destiny_pill_master', 'destiny_year_walker'] as const;
export const crossings = [
  {
    name: '渡口', title: '为什么要再走一世？',
    note: '元婴以后，去留由你。想换一条路时，本世的境界与登塔经历能结成道果，给来世铺路。',
  },
  {
    name: '托付', title: '哪些东西不会丢？',
    note: '道果树、历世器谱、试炼勋章与《长生录》都不占行囊。试装一枚星核，看它去了哪里。',
  },
  {
    name: '熟路', title: '走一回熟路，快在哪里？',
    note: '试点亮「前世道忆」。灵气还要慢慢攒，却不必再守着一个个冲穴，连闭关时也能开。',
  },
  {
    name: '新生', title: '下一世，想怎么过？',
    note: '三签择一不花道果。先翻开看一看，选定才作数。重推三签或钦定一签，才会用到道果。',
  },
] as const;

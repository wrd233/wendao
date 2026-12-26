import { chapter1, endless1 } from './chapters/ch1.ts'
import { chapter2, endless2 } from './chapters/ch2.ts'
import { chapter3, endless3 } from './chapters/ch3.ts'
import { chapter4, endless4 } from './chapters/ch4.ts'
import { chapter5, endless5 } from './chapters/ch5.ts'
import { variants } from './chapters/assault.ts'

export const CHAPTERS = ['青竹寒溪', '赤焰熔谷', '寒潭白骨', '幽冥毒沼', '九霄锁龙']
export const VALLEYS = [...chapter1, ...chapter2, ...chapter3, ...chapter4, ...chapter5].map(variants)
export const ENDLESS = [endless1, endless2, endless3, endless4, endless5].map(variants)

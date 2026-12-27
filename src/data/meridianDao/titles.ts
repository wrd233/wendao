// 手记只需知道各试的题名与证词边界，不必随书页载入试炼。
export type TrialId = 1 | 2 | 3 | 4 | 5 | 6
export type TrialRoute = 'guard' | 'cycle' | 'force' | 'teach' | 'heal' | 'thunder'
export type Gate = 'main' | 'mind' | 'body' | 'break' | 'student'
export type Verb = 'rest' | 'borrow' | 'seal' | 'rush'
export interface TrialMove {
  gate: Gate
  verb: Verb
}
export interface TrialProof {
  id: TrialId
  route: TrialRoute
  days: number
  rerouteDay: number
  title: string
  note: string
}
interface Trial {
  id: TrialId
  title: string
  goal: string
  days: number
  unit: '日' | '息'
  routes: readonly TrialRoute[]
}

export const TRIALS: readonly Trial[] = [
  { id: 1, title: '寒潭初寂', goal: '撑过四息，至少两次选守神和蛰伏，让两股气到识海', days: 4, unit: '息', routes: ['guard'] },
  { id: 2, title: '洞府昏沉', goal: '第二息结束前冲开寒关，再用守神和蛰伏稳住两息', days: 4, unit: '息', routes: ['cycle'] },
  { id: 3, title: '遗迹七日', goal: '改道护住识海七日，也可用破封和贯冲撞开石门', days: 7, unit: '日', routes: ['guard', 'force'] },
  { id: 4, title: '代徒续脉', goal: '两次选渡徒送足三股气，再让徒弟独自行气两息', days: 5, unit: '息', routes: ['teach'] },
  { id: 5, title: '寒潭入周天', goal: '借势把暗河和暖泉引进寒潭，让潭水自行修复两处断枝', days: 6, unit: '息', routes: ['heal'] },
  { id: 6, title: '借雷重塑', goal: '两次落雷都选破封和借势，最后一息用守神和蛰伏', days: 6, unit: '息', routes: ['thunder'] },
]

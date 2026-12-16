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
  { id: 1, title: '寒潭初寂', goal: '形寂而神明，蛰伏养识两息', days: 4, unit: '息', routes: ['guard'] },
  { id: 2, title: '洞府昏沉', goal: '冲开暗堵，再清醒蛰伏两息', days: 4, unit: '息', routes: ['cycle'] },
  { id: 3, title: '遗迹七日', goal: '守神七日，或燃血冲透石门', days: 7, unit: '日', routes: ['guard', 'force'] },
  { id: 4, title: '代徒续脉', goal: '渡足两回，撤手看他自守两息', days: 5, unit: '息', routes: ['teach'] },
  { id: 5, title: '寒潭入周天', goal: '接通泉河，离潭后看它自愈', days: 6, unit: '息', routes: ['heal'] },
  { id: 6, title: '借雷重塑', goal: '借雷接回两处断脉，末息守神', days: 6, unit: '息', routes: ['thunder'] },
]

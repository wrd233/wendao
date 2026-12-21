import type { useGameStore } from '../store/useGameStore';

export const views = {
  A:['next','hunt','after','coach'],
  B:['item','compare','vault','thunder','legacy'],
} as const;
export type Lane=keyof typeof views;
export type Query={view:typeof views[Lane][number];objectId?:string;floor?:number;eventId?:string;cursor?:string};
export type Action={operation?:string;id:string;kind:string;enabled:boolean;reason?:string;confirm?:boolean};
export type Row={id:string;kind:string;objectId?:string;itemId?:string;floor?:number;facts:Record<string,string|number|boolean>;actions:Action[]};
export type Page={revision:string;rows:Row[];nextCursor?:string};
export type Reply={ok:boolean;reason?:string;target?:string;guide?:string;objectId?:string;floor?:number};
export type Request={q:Query;revision:string;rowId:string;actionId:string;confirmed?:boolean};
export type Bridge={read:(q:Query)=>Page;act:(request:Request)=>Promise<Reply>};
type Module28={create28:(host:typeof useGameStore)=>Bridge};
const loaders={
  A:import.meta.glob<Module28>('../store/hunt27/guide28.ts'),
  B:import.meta.glob<Module28>('../store/natalCraft/forge28.ts'),
};
export function available(lane:Lane){return Object.keys(loaders[lane]).length===1}
export async function open28(lane:Lane) {
  const load=Object.values(loaders[lane])[0];
  if(!load)return null;
  const [mod,host]=await Promise.all([load(),import('../store/useGameStore')]);
  return mod.create28(host.useGameStore);
}
export const labels:Record<string,string>={
  navigate:'前往',track:'追寻',retry:'原敌再战',preview:'查看得失',try:'同敌试演',keep:'依操作确认',undo:'换回',
  protect:'保护',unprotect:'解除保护',release:'释放原件',refine:'炼化此雷',defer:'暂缓',decline:'舍弃此雷',
};
export const facts:Record<string,string>={
  target:'目标',guide:'指引',reason:'缘由',source:'去处',available:'可得',cost:'花费',count:'数量',risk:'风险',observed:'实战',
  species:'器物',aspect:'异相',origin:'来历',before:'原先',after:'之后',unit:'单位',protected:'保护',capacity:'容量',used:'已用',remaining:'余下',
};
export function problem(code?:string) {
  return ({'stale-revision':'情况有变，请重新查看。','write-not-committed':'未能保存，未执行。','battle-active':'请先结束战斗。','manual-input-required':'需亲自出手取胜。','gate-locked':'尚未打到这一层。','entitlement-exhausted':'这份首奖已经拿过。','scene-locked':'此处尚未开放。','in-custody':'此物正在封存。','patrol-still-working':'巡守进度不足。','no-witnessed-frontier-loss':'当前层尚无败绩。',stale:'情况有变，请重新查看。',busy:'正在处理上一件事，稍后再试。','save-failed':'未能保存，请查看存档后重试。',
    'not-held-and-worn':'请先佩上这件原器。',unused:'先带它出战一次。',unbound:'须先与此器立本命契。',unworn:'要佩在身上才能塑形。',unchanged:'已是此形。',unlearned:'尚未学会这一招。','no-right':'此道雷已作选择。','missing-exact-original':'原件已不在，请重新选取。','save-changed':'存档已更换，请重新查看。',material:'所需药材不足。',
    materials:'材料不足，展开详情查看缺口。','original-capacity':'行囊已满，请先查看保管详情。'} as Record<string,string>)[code??'']||'暂时办不了，请查看详情。';
}
export function needsConsent(a:Action,r:Row){
  return !!a.confirm || ['unprotect','release','refine','defer','decline'].includes(a.kind) ||
    (r.facts.cost!==undefined && r.facts.cost!==0 && r.facts.cost!==false);
}
export function request(q:Query,page:Page,row:Row,a:Action,confirmed=false):Request {
  if(!page.rows.includes(row)||!row.actions.includes(a)||!a.enabled||!Object.hasOwn(labels,a.kind))throw Error('unavailable');
  if(needsConsent(a,row)&&!confirmed)throw Error('confirmation');
  return {q,revision:page.revision,rowId:row.id,actionId:a.id,...(confirmed?{confirmed:true}:{})};
}

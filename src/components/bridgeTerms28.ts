import {trait} from './relic/trait';
import type {Action, Row} from './bridge28';
import {HERB_MAP} from '../data/herbs';
import {RELIC_MAP} from '../data/relicsAndTechniques';

const routes:Record<string,string> = {
  dated:'首胜拿宝', 'king-trail':'挑战妖王', countermarch:'重打失守层', reunion:'找回错过的法宝',
  'prepare-manual':'准备手动迎战', 'smith-field':'随机重铸', 'smith-directed':'定向锻造',
  gather:'进塔采药',patrol:'巡逻采材','offline-material':'挂机采材','growing-crop':'查看灵田',
  'material-letter':'查看来信','arena-material':'擂台取材','market-draw':'抽宝','market-exchange':'兑换',
};
const memories:Record<string,string>={
  win:'并肩获胜',benched:'暂放背包',returned:'再次出战',setback:'初次战败',trained:'强化',
  'first-hand-forge':'亲手锻造','first-rescue':'护主挡伤','carried-ascent':'随身飞升','first-parting':'暂别','first-voluntary':'首次炼雷',
};
const arms:Record<string,string>={keep:'原装备',equip:'换上这件',borrow:'借用招式',shape:'旧剑改形'};
const designs:Record<string,string>={care:'强化',field:'随机重铸','shape:return':'塑形·回锋','shape:split':'塑形·分锋','shape:thread':'塑形·牵丝'};
const material=(id:unknown)=>HERB_MAP[String(id)]?.name;
export function actionTitle(r:Row,a:Action):string|undefined {
  const f=r.facts;
  if(r.kind==='source'||r.kind==='reward'||r.kind==='coach'||r.kind==='next'){
    if(a.kind==='track')return '追寻';
    if(a.kind==='navigate')return a.id.endsWith(':inspect')?'复盘此战':'前往';
    if(a.kind==='retry')return '同敌再试';
    return;
  }
  // A wire kind alone never authorizes a material, inventory or irreversible action.
  const op=a.operation;
  if(!op)return;
  if(a.kind==='keep'){
    if(op==='retain'&&r.kind==='difference'&&f.arm==='keep'&&!f.cost&&!f.essence)return '保留原装备';
    if(op==='confirm'&&r.kind==='difference')return f.arm==='equip'?'换上这件':f.arm==='borrow'?'借用招式':undefined;
    if(op==='shape'&&r.kind==='difference'&&f.arm==='shape')return '重塑旧剑';
    if(op==='confirm'&&r.kind==='item'){
      if(f.design==='stockpile')return f.axis==='star'?'升星':f.axis==='refine'?'精炼':undefined;
      if(f.kind==='seek'&&f.design==='directed:'+f.target&&typeof trait(String(f.target))==='string')return '定向锻造·'+trait(String(f.target));
      return Object.hasOwn(designs,String(f.design))?designs[String(f.design)]:undefined;
    }
    if(op==='seal-or-swap'&&r.kind==='protect')return f.custodyMode==='seal'?'封存这件':f.custodyMode==='return-named-and-swap'?'取回旧件并换存':f.custodyMode==='pledge-two-original-parcel'?'预留第 2 个封存位':undefined;
    if(op==='fit'&&r.kind==='thunder'){
      if(f.mode==='fit-all-taken')return '装上全部已炼雷霆';
      if(f.mode==='refit-without-thunder')return '卸下全部雷霆';
      if(String(f.mode).startsWith('unfit:'))return '卸下此雷';
      if(String(f.mode).startsWith('fit:'))return '装上此雷';
    }
    return;
  }
  const key=[r.kind,a.kind,op].join('/');
  const title:Record<string,string>={
    'difference/try/same-enemy':'实战试招','difference/try/self-shape':'试招对比','item/try/test-shape':'试用造型',
    'difference/undo/reverse':'换回原装备','protect/protect/toggle':'锁定防拆','protect/unprotect/toggle':'解除锁定',
    'protect/unprotect/arm-retirement':'允许分解','protect/undo/cancel-pledge':'撤销预留','protect/undo/return-from-custody':'取回封存件',
    'release/release/release':'永久分解','thunder/refine/refine':'炼化这道雷','thunder/defer/defer':'以后再选',
    'thunder/decline/decline':'永久放弃此雷','thunder/undo/undo':'撤回上次选择',
  };
  return title[key];
}
export function price(r:Row,a:Action){
  if(a.kind==='try'||a.kind==='preview'||a.kind==='navigate')return '';
  const f=r.facts;
  if(a.kind==='release')return '分解后无法找回，得 '+f.after+' 器魄';
  if(a.kind==='decline')return '本次机会将永久失去，不可撤回';
  if(a.kind==='undo')return r.kind==='difference'&&f.paidLessonRetained?'已付学费不返还':'';
  if(a.kind==='defer'||a.operation==='retain')return '';
  if(a.kind==='track')return f.cost?'得手消耗 '+f.cost+' 秒巡守进度':'';
  if(a.operation==='seal-or-swap')return f.custodyMode==='pledge-two-original-parcel'?'双件战果入账时才封存':'封存后暂不可用';
  const terms:string[]=[];
  if(f.cost)terms.push(f.cost+' 灵石');
  if(f.essence)terms.push(f.essence+' 器魄');
  if(f.units)terms.push((material(f.material)??'药材')+' × '+f.units);
  if(f.herbCost)for(const entry of String(f.herbCost).split(',')){
    const [id,n]=entry.split(':');
    if(Number(n)>0)terms.push((material(id)??'药材')+' × '+n);
  }
  return [terms.length?'消耗 '+terms.join('、'):'',f.spendPastReserve||f.displaced===true?'会动用破境储备':'',f.replacesFitting?'替换现有塑形':''].filter(Boolean).join(' · ');
}
export function rowTitle(r:Row){
  const f=r.facts, name=RELIC_MAP[r.itemId??'']?.name??material(r.itemId)??'';
  const floor=r.floor?'第 '+r.floor+' 层 · ':'';
  if(r.kind==='source')return floor+(routes[String(f.source)]??'')+(f.material?' · '+(material(f.material)??'药材'):'');
  if(r.kind==='reward'){
    if(f.observed==='settled-net'){
      const unit=String(f.unit);
      const label=material(unit)??RELIC_MAP[unit]?.name??({spiritStones:'灵石',qi:'灵气',spirit:'神识',relicEssence:'器魄',daoEssence:'道韵'} as Record<string,string>)[unit];
      return label?label+' '+(Number(f.count)>0?'+':'')+f.count:'';
    }
    return name||floor+(f.observed==='accepted-victory'?'已胜':'未胜');
  }
  if(r.kind==='coach')return floor+(f.available?'查看可行的应对':'这次没有更稳妥的建议');
  if(r.kind==='memory')return f.kind?(memories[String(f.kind)]?'第 '+f.life+' 世 · '+memories[String(f.kind)]:''):name;
  if(r.kind==='difference')return floor+(arms[String(f.arm)]??'试招')+(f.won===undefined?'':f.won?' · 胜':' · 败');
  if(r.kind==='protect'&&f.capacity)return '可另铸 '+f.remaining+' 件 · 战果余位 '+f.awardRemaining;
  if(r.kind==='thunder'){
    if(f.issued!==undefined)return '同行得雷 '+f.issued+' / 9 · 已炼 '+f.used+' · 已装 '+f.installed;
    return (f.ordinal?'第 '+f.ordinal+' 道雷':'雷形')+(f.life?' · 第 '+f.life+' 世':'');
  }
  if(r.kind==='item'&&f.design){
    const label=r.actions.filter(a=>a.kind==='keep').map(a=>actionTitle(r,a)).find(Boolean)??'';
    return label+(f.before!==undefined?' · '+f.before+' → '+f.after:'')+(f.target?' · '+(material(f.material)??'指定材料'):'');
  }
  return [f.name||name, f.sealed?'封存中':f.locked?'已锁定':'', f.stars?f.stars+' 星':'', f.enhance?'强化 +'+f.enhance:''].filter(Boolean).join(' · ');
}
export function readableRows(rows:Row[]){
  const visible=rows.filter(r=>rowTitle(r)&&
    (r.kind!=='source'||Object.hasOwn(routes,String(r.facts.source)))&&
    (r.kind!=='release'||r.actions.some(a=>a.enabled)));
  if(visible[0]?.kind!=='source')return visible;
  const rank=(r:Row)=>r.actions.some(a=>a.enabled)?r.actions.some(a=>a.kind==='track')?0:1:2;
  return visible.sort((a,b)=>rank(a)-rank(b));
}

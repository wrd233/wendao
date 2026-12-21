import {trait} from './relic/trait';
import type {Action, Row} from './bridge28';
import {HERB_MAP} from '../data/herbs';
import {RELIC_MAP} from '../data/relicsAndTechniques';

const routes:Record<string,string> = {
  dated:'首胜取宝', 'king-trail':'循迹挑战妖王', countermarch:'重战失守的一层', reunion:'寻回错过的法宝',
  'prepare-manual':'准备亲自迎战', 'smith-field':'随缘另铸', 'smith-directed':'定向另铸',
  gather:'入塔采药',patrol:'巡守取材','offline-material':'闭关取材','growing-crop':'查看灵田',
  'material-letter':'查看信札','arena-material':'论道取材','market-draw':'寻仙','market-exchange':'兑换',
};
const memories:Record<string,string>={
  win:'一同取胜',benched:'暂别',returned:'再度出战',setback:'初尝败绩',trained:'温养',
  'first-hand-forge':'亲手塑形','first-rescue':'护主','carried-ascent':'携器飞升','first-parting':'分别','first-voluntary':'首次炼雷',
};
const arms:Record<string,string>={keep:'原装',equip:'换上此物',borrow:'借招',shape:'旧剑分锋'};
const designs:Record<string,string>={care:'温养',field:'随缘另铸','shape:return':'塑形·回锋','shape:split':'塑形·分锋','shape:thread':'塑形·牵丝'};
const material=(id:unknown)=>HERB_MAP[String(id)]?.name;
export function actionTitle(r:Row,a:Action):string|undefined {
  const f=r.facts;
  if(r.kind==='source'||r.kind==='reward'||r.kind==='coach'||r.kind==='next'){
    if(a.operation)return;
    if(a.kind==='track'&&r.kind==='source'&&Object.hasOwn(routes,String(f.source)))return '追寻';
    if(a.kind==='navigate'&&r.kind==='source'&&!Object.hasOwn(routes,String(f.source)))return;
    if(a.kind==='navigate')return a.id.endsWith(':inspect')?'复盘此战':'前往';
    if(a.kind==='retry'&&r.kind==='coach')return '同敌再试';
    return;
  }
  // A wire kind alone never authorizes a material, inventory or irreversible action.
  const op=a.operation;
  if(!op)return;
  if(a.kind==='keep'){
    if(op==='retain'&&r.kind==='difference'&&f.arm==='keep'&&!f.cost&&!f.essence)return '保留原装';
    if(op==='confirm'&&r.kind==='difference'){
      if(a.enabled&&!a.confirm)return;
      return f.arm==='equip'?'换上此物':f.arm==='borrow'?'借招':undefined;
    }
    if(op==='shape'&&r.kind==='difference'&&f.arm==='shape')return '重塑旧剑';
    if(op==='confirm'&&r.kind==='item'){
      if(f.design==='stockpile'&&f.kind!=='save'||f.design==='care'&&f.kind!==undefined&&f.kind!=='care'||f.design==='field'&&f.kind!=='seek'||String(f.design).startsWith('shape:')&&f.kind!=='shape')return;
      if(f.design==='stockpile')return f.axis==='star'?'升星':f.axis==='refine'?'精炼':undefined;
      if(f.kind==='seek'&&f.design==='directed:'+f.target&&typeof trait(String(f.target))==='string')return '定向另铸·'+trait(String(f.target));
      return Object.hasOwn(designs,String(f.design))?designs[String(f.design)]:undefined;
    }
    if(op==='seal-or-swap'&&r.kind==='protect')return f.custodyMode==='seal'?'封存此物':f.custodyMode==='return-named-and-swap'?'取回旧物并换存':f.custodyMode==='pledge-two-original-parcel'?'预留第二件封存位':undefined;
    if(op==='fit'&&r.kind==='thunder'){
      if(f.mode==='fit-all-taken')return '装入全部已炼雷霆';
      if(f.mode==='refit-without-thunder')return '卸下全部雷霆';
      if(f.rite&&f.mode==='unfit:'+f.rite)return '卸下此雷';
      if(f.rite&&f.mode==='fit:'+f.rite)return '装入此雷';
    }
    return;
  }
  const key=[r.kind,a.kind,op].join('/');
  const title:Record<string,string>={
    'difference/try/same-enemy':'同敌试演','difference/try/self-shape':'试演分锋','item/try/test-shape':'试演此形',
    'difference/undo/reverse':'换回原装','protect/protect/toggle':'锁定原件','protect/unprotect/toggle':'解除锁定',
    'protect/unprotect/arm-retirement':'允许退藏','protect/undo/cancel-pledge':'撤销预留','protect/undo/return-from-custody':'取回封存物',
    'release/release/release':'永久舍去此物','thunder/refine/refine':'炼化此雷','thunder/defer/defer':'留待日后',
    'thunder/decline/decline':'永久放弃此雷','thunder/undo/undo':'撤回上次选择',
  };
  return title[key];
}
export function price(r:Row,a:Action){
  if(a.kind==='navigate'&&r.kind==='source'&&r.facts.materialNeeded)return '前往免费，开炉需 '+r.facts.cost+' 灵石、'+(material(r.facts.material)??'药材')+' × '+r.facts.materialNeeded;
  if(a.kind==='try'||a.kind==='preview'||a.kind==='navigate')return '';
  const f=r.facts;
  if(a.kind==='release')return '舍去后无法找回，得 '+f.after+' 器魄';
  if(a.kind==='decline')return '本次机会将永久失去，不可撤回';
  if(a.kind==='undo'&&r.kind==='thunder')return f.choice==='taken'?'退回 '+f.cost+' 灵石、'+f.essence+' 器魄':'恢复这次选择';
  if(a.kind==='undo')return r.kind==='difference'&&f.paidLessonRetained?'已付学费不返还':'';
  if(a.kind==='defer')return '保留选择，不补次数';
  if(a.operation==='retain')return '免费，装备不变';
  if(a.kind==='track')return [f.cost?'得手消耗 '+f.cost+' 秒巡守进度':'',f.pillsOnLaunch?'入战用丹 '+String(f.pillsOnLaunch).split(',').length+' 枚':'',f.requiresManual?'须亲自取胜':''].filter(Boolean).join(' · ');
  if(a.operation==='seal-or-swap')return f.custodyMode==='pledge-two-original-parcel'?'双件战果入账时才封存':'封存后暂不可用，跨世不保留真身';
  const terms:string[]=[];
  if(f.cost)terms.push(f.cost+' 灵石');
  if(f.essence)terms.push(f.essence+' 器魄');
  if(f.units)terms.push((material(f.material)??'药材')+' × '+f.units);
  if(f.herbCost)for(const entry of String(f.herbCost).split(',')){
    const [id,n]=entry.split(':');
    if(Number(n)>0)terms.push((material(id)??'药材')+' × '+n);
  }
  return [terms.length?'消耗 '+terms.join('、'):'',f.spendPastReserve||Number(f.shortfallAfter)>Number(f.shortfallBefore)?'会动用破境储备':'',f.replacesFitting?'替换现有塑形':'',f.design&&f.kind==='seek'?'另得一件，原件保留':'',terms.length&&(f.design||a.operation==='fit'||a.operation==='shape'||f.arm==='borrow')?'花费不退':'',a.kind==='refine'?'炼后需另行装入':''].filter(Boolean).join(' · ');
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
  if(r.kind==='difference'&&r.actions.some(a=>a.operation==='confirm'&&a.enabled&&!a.confirm))return floor+(f.arm==='equip'?'已佩此器':'此招已在用');
  if(r.kind==='difference')return floor+(arms[String(f.arm)]??'试招')+(f.won===undefined?'':f.won?' · 胜':' · 败');
  if(r.kind==='protect'&&f.capacity)return '可另铸 '+f.remaining+' 件 · 战果余位 '+f.awardRemaining;
  if(r.kind==='thunder'){
    if(f.mode)return (f.ordinal?'第 '+f.ordinal+' 道雷 · ':'')+'装雷 '+f.before+' → '+f.after;
    if(f.issued!==undefined)return '同行得雷 '+f.issued+' / 9 · 已炼 '+f.used+' · 已装 '+f.installed;
    return (f.ordinal?'第 '+f.ordinal+' 道雷':'雷形')+(f.life?' · 第 '+f.life+' 世':'');
  }
  if(r.kind==='item'&&f.design){
    const label=r.actions.filter(a=>a.kind==='keep').map(a=>actionTitle(r,a)).find(Boolean)??'';
    return label+(f.before!==undefined?' · '+f.before+' → '+f.after:'')+(f.target?' · '+(material(f.material)??'指定材料'):'');
  }
  return [f.name||name, f.sealed?'封存中':f.locked?'已锁定':'', f.stars?f.stars+' 星':'', f.enhance?'温养 '+f.enhance+' 重':''].filter(Boolean).join(' · ');
}
export function readableRows(rows:Row[]){
  const visible=rows.filter(r=>rowTitle(r)&&
    (r.kind!=='source'||Object.hasOwn(routes,String(r.facts.source)))&&
    (r.kind!=='release'||r.actions.some(a=>a.enabled)));
  if(visible[0]?.kind!=='source')return visible;
  const rank=(r:Row)=>r.actions.some(a=>a.enabled)?r.actions.some(a=>a.kind==='track')?0:1:2;
  return visible.sort((a,b)=>rank(a)-rank(b));
}

import {expect,it} from 'vitest';
import {actionTitle,price,rowTitle} from './bridgeTerms28';
import type {Row,Action} from './bridge28';

const a:Action={kind:'keep',operation:'confirm',id:'example',enabled:true,confirm:true};
const r:Row={id:'item',kind:'item',facts:{design:'care',cost:12},actions:[a]};
it('distinguishes a payment from a free decision and rejects unknown verbs',()=>{
  expect(actionTitle(r,a)).toBe('温养');
  expect(price(r,a)).toContain('12 灵石');
  for(const operation of [undefined,'retain','unexpected'])expect(actionTitle(r,{...a,operation})).toBeUndefined();
  const original={...r,kind:'difference',facts:{arm:'keep'}};
  expect(actionTitle(original,{...a,operation:'retain'})).toBe('保留原装');
  expect(actionTitle({...original,facts:{arm:'keep',cost:12}},{...a,operation:'retain'})).toBeUndefined();
});
it('names each directed outcome without disclosing its internal key',()=>{
  const titles=['linger','reach'].map(target=>rowTitle({...r,facts:{design:'directed:'+target,kind:'seek',target}}));
  expect(titles[0]).toContain('留丝');
  expect(titles[1]).toContain('长引');
  expect(titles.join('')).not.toMatch(/[a-z]/);
});
it('keeps optional legacy facts readable but rejects conflicting designs and rites',()=>{
  expect(actionTitle({...r,facts:{design:'care',kind:'seek'}},a)).toBeUndefined();
  const fit={...a,operation:'fit'};
  const scar={...r,kind:'thunder',facts:{mode:'unfit:one',rite:'two'}};
  expect(actionTitle(scar,fit)).toBeUndefined();
  expect(actionTitle({...scar,facts:{...scar.facts,rite:'one'}},fit)).toBe('卸下此雷');
  expect(actionTitle({...r,kind:'difference',facts:{arm:'equip'}},{...a,confirm:false})).toBeUndefined();
});
it('does not confuse displacement with the reserve shortfall or charge twice for borrowed arts',()=>{
  const item={...r,facts:{cost:12,shortfallBefore:10,shortfallAfter:22}};
  expect(price(item,a)).toContain('会动用破境储备');
  expect(price({...item,facts:{cost:12,displaced:'r2'}},a)).not.toContain('储备');
  expect(price({...r,kind:'difference',facts:{arm:'borrow',cost:48,essence:4}},a)).toBe('消耗 48 灵石、4 器魄 · 花费不退');
  expect(price({...r,kind:'thunder',facts:{choice:'taken',cost:2,essence:1}},{...a,kind:'undo',operation:'undo'})).toBe('退回 2 灵石、1 器魄');
});

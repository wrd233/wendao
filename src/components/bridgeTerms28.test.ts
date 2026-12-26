import {expect,it} from 'vitest';
import {actionTitle,price,rowTitle} from './bridgeTerms28';
import type {Row,Action} from './bridge28';

const a:Action={kind:'keep',operation:'confirm',id:'example',enabled:true,confirm:true};
const r:Row={id:'item',kind:'item',facts:{design:'care',cost:12},actions:[a]};
it('distinguishes a payment from a free decision and rejects unknown verbs',()=>{
  expect(actionTitle(r,a)).toBe('强化');
  expect(price(r,a)).toContain('12 灵石');
  for(const operation of [undefined,'retain','unexpected'])expect(actionTitle(r,{...a,operation})).toBeUndefined();
  const original={...r,kind:'difference',facts:{arm:'keep'}};
  expect(actionTitle(original,{...a,operation:'retain'})).toBe('保留原装备');
  expect(actionTitle({...original,facts:{arm:'keep',cost:12}},{...a,operation:'retain'})).toBeUndefined();
});
it('names each directed outcome without disclosing its internal key',()=>{
  const titles=['linger','reach'].map(target=>rowTitle({...r,facts:{design:'directed:'+target,kind:'seek',target}}));
  expect(titles[0]).toContain('留丝');
  expect(titles[1]).toContain('长引');
  expect(titles.join('')).not.toMatch(/[a-z]/);
});

// Optional acceptance of the later production hookup. No data is inserted into the DOM.
// Set V8_EXPECT_CONNECTED=1 when the owner has connected the documented attributes.
import assert from 'node:assert/strict';
export async function cardHooks(io, slots, ids, expected){
  if(process.env.V8_EXPECT_CONNECTED!=='1')return;
  const actual=await io.at('.curated-card').evaluateAll(nodes=>nodes.map(n=>({
    id:n.getAttribute('data-item-id'), slot:n.getAttribute('data-item-slot'),
    available:n.getAttribute('data-can-wear-if-claimed'),
    // Check a real loaded asset, not an ancestor class or a URL string in a model.
    img:[...n.querySelectorAll('img')].some(i=>i.complete&&i.naturalWidth>0),
  })));
  assert.deepEqual(actual,ids.map((id,i)=>({id,slot:slots[i],available:String(expected[i]),img:true})),'integrated-original-cards');
}
export async function arenaHooks(io,fresh){
  if(process.env.V8_EXPECT_CONNECTED!=='1')return;
  const value=await io.at('.duel-result-overlay').getAttribute('data-new-curated-boxes');
  assert.equal(value,String(fresh?1:0),'integrated-current-win-not-the-held-chest');
}

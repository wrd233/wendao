// Same acceptance checks for fresh Chromium runs and the archived matrices.
// Do not derive the expected route or set of high-level features from the UI.
import assert from 'node:assert/strict';

const route = {
  assets:'arts scrolls library star cores laws meridian map',
  low: 'hub story paths ladder word arrival gear intro weapon library technique gates meridian map',
  lowgear: 'gear try arts',
  lowstar: 'star palace node',
  high: 'hub story paths ladder word gear try arts intro weapon library technique star constellation palace node cores laws law-detail meridian meridian-regular meridian-extraordinary map',
};
const star = ['十二星宿','虚空星孔','十二法则','跨系融合','外垣辅星'];
const sword = ['剑格绑定','剑意残卷'];
const meridian = ['十二正经','奇经八脉'];
const byScene = {
  low: { technique:['合击','登峰改招'], meridian },
  lowgear: { arts:sword },
  lowstar: { star },
};
export const hiddenItems = Object.values(byScene).flatMap(map=>Object.values(map).flat());

export function checkProfile(profile, phase) {
  const { label,lane,width,height,dpr,input,steps,screens,complete }=profile;
  const phone=label==='phone', base=phase==='baseline';
  const id=phase+'/'+label+'/'+lane;
  assert.equal(complete,true,id);
  assert.deepEqual([label,width,height,dpr,input],
    phone?['phone',390,844,2,'touch']:['desktop',1280,800,1,'mouse'],id);
  assert.equal(screens.map(s=>s.id).join(' '),route[lane],id+' route');
  assert.equal(steps[0].schemaVersion,21,id+' schema');
  assert(steps.find(s=>s.id==='reload')?.identity,id+' reload');
  if(lane==='low') assert.deepEqual(steps.find(s=>s.id==='realm-lock'),
    { id:'realm-lock', star:false, laws:false },id+' realm lock');
  const scene=name=>screens.find(s=>s.id===name);
  if(scene('word')) {
    assert.deepEqual(steps.find(s=>s.id==='glossary'),
      {id:'glossary',focus:'spiritQi',jump:'meridian'},id+' glossary return & jump');
    if(!base) {
      const word=scene('word');
      const [x,y,w,h]=word.bounds;
      const [number,gain,,action]=word.tones;
      assert(number>=1 && gain && action,id+' glossary emphasis');
      assert(phone ? x===0 && w===width && Math.abs(y+h-height)<0.2
        : w<width/2 && h<height/2,id+' glossary fit');
      assert.equal(scene('hub').gold,1,id+' single beacon');
    }
  }
  if(lane==='assets') {
    assert.deepEqual(steps[0].daoTiers,{},id+' no rank');
    assert.deepEqual(steps.find(s=>s.id==='retained'),{
      id:'retained',grimoire:3,cores:5,laws:3,meridians:19,unearnedSlot:null,
    },id+' assets');
  } else if(lane==='high') {
    for(const [name,expected] of Object.entries({
      arts:sword, library:['本命位','套装筛选'], star, meridian:[...meridian,'溢灵淬体'],
    })) assert.deepEqual(scene(name).tags,expected,id+'/'+name+' legacy');
    if (!base) {
      const [n,g,c]=scene('law-detail').tones;
      assert(n && g && c,id+' law comparison');
      assert(scene('try').tones[1] && scene('try').tones[2],id+' equipment change');
    }
  } else {
    for(const [name,expected] of Object.entries(byScene[lane])) {
      assert.deepEqual(scene(name).tags,base?expected:[],id+'/'+name+' disclosure');
    }
    if(!base) assert.deepEqual(screens.flatMap(s=>s.tags),[],id+' hidden');
  }
  for(const s of screens) {
    const where=id+'/'+s.id;
    assert.equal(s.name,label+'-'+lane+'-'+s.id+'.jpg',where);
    assert(s.chars>0 && s.panels>=0 && s.panels<=s.boxes,where+' metrics');
    assert.equal(s.checked,s.hits,where+' hit test');
    assert.deepEqual(s.problems??[],[],where+' geometry or emphasis');
    if(!base) {
      assert.deepEqual(s.latin??[],[],where+' visible Latin');
      assert(s.gold<=1,where+' competing beacons');
    }
  }
}

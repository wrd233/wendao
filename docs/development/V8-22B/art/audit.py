"""Read-only audit of shipped vector inputs plus two previously rendered Chromium runs.
python3 docs/development/V8-22B/art/audit.py /path/to/evidence/art
Assets and evidence are not modified; writes reports inside supplied evidence directory.
"""
from pathlib import Path
import sys,json,hashlib,gzip,subprocess,xml.etree.ElementTree as ET,itertools,math,collections,csv
ROOT=Path(__file__).resolve().parents[4];E=Path(sys.argv[1]).resolve()
assert not E.is_relative_to(ROOT)
def load(p): return json.loads(p.read_text())
def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(b): return hashlib.sha256(b).hexdigest()
def family(x):return x.split(':',1)[0]
def iou(m,n):
 a=int(m,2);b=int(n,2);return (a&b).bit_count()/(a|b).bit_count()
assets=[]
for root in ['src/assets/v8-21b-items','src/assets/v8-22b-natal']:
 for p in sorted((ROOT/root).rglob('*.svg')):
  b=p.read_bytes();r=ET.fromstring(b);elts=list(r.iter());keys=[node.tag.split('}')[-1] for node in elts]
  assert r.tag.endswith('svg') and not set(keys).intersection(['foreignObject','script','image','text','a','style'])
  assert not any('href' in attr for node in elts for attr in node.attrib)
  assets.append({'file':str(p.relative_to(ROOT)),'sha256':sha(b),'bytes':len(b),'gzip':len(gzip.compress(b,mtime=0))})
brsz=json.loads(subprocess.run(['node','-e',"const fs=require('node:fs'),z=require('node:zlib');let f=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(f.map(p=>z.brotliCompressSync(fs.readFileSync(p)).byteLength)))"],cwd=ROOT,input=json.dumps([a['file'] for a in assets]),text=True,capture_output=True,check=True).stdout)
for a,n in zip(assets,brsz,strict=True):a['brotli']=n
records=load(E/'r2/item-plate-index.json')
def pairs(ds):
 result={}
 for f in ['herb','seed','resource','star-core','spirit-fire','curio','relic','pill','study']:
  subset=[v for v in ds if family(v['id'])==f and not(f=='pill' and any(note in v['id'] for note in ['_warm','_clear','_fine','_celestial','_nether']))]
  scores=[{'a':a['id'],'b':b['id'],'ious16':round(iou(a['sizes']['16']['mask'],b['sizes']['16']['mask']),4)} for a,b in itertools.combinations(subset,2)]
  result[f]=sorted(scores,key=lambda p:(-p['ious16'],p['a'],p['b']))[:6]
 return result
observed=[
 ('resource:memoirs','resource:spiritStones'),('resource:relicEssence','resource:timeDew'),('seed:immortal_peach','seed:chaos_tea'),('seed:moon_spirit_rice','seed:green_spirit_grass'),('curio:abyss_ice','curio:void_blackstone'),('pill:frost_thunder_pill','pill:star_breakthrough_pill'),('pill:hidden_frost_breath','pill:toxic_fiend_pill')]
rounds={}
for rd in ('r1','r2'):
 a=load(E/rd/'desk-geometry.json');b=load(E/rd/'phone-geometry.json'); assert a==b, 'geometry differs on the chosen logical pixel grid'
 maps={v['id']:v['sizes'] for v in a};samples=[z for k in maps.values() for z in k.values()]
 edges=[{'id':k,'size':s,'n':v['edge']} for k,z in maps.items() for s,v in z.items() if v['edge']];nulls=[k for k,z in maps.items() if any(q['ink']<=0 or q['lowLightInk']<=0 for q in z.values())]
 assert not nulls
 rounds[rd]={'geometryIds':len(a),'samplesPerViewport':len(samples),'checks':['valid alpha, threshold 64/255','16px silhouette Jaccard at fixed handedness, alpha>=90','lowLightInk: monochrome composite brightness proxy against dark, not usability or recognition rate'],'edgeSamples':edges,'emptyOrEntirelyDark':nulls,'topNearestByKind':pairs(a),'opticalRetest':{i+' vs '+j:round(iou(maps[i]['16']['mask'],maps[j]['16']['mask']),4) for i,j in observed},'browser':load(E/rd/'browser-report.json')}
 for p in rounds[rd]['browser']['profiles']:assert p['errors']==[] and p['offOriginRequests']==[] and p['afterMetadata']==0 and p['afterUrl']==0 and p['afterDecode']==1 and p['decodedItemIds']==569
assert not rounds['r2']['edgeSamples'],rounds['r2']['edgeSamples']
assert len(records)==569 and all(row['small']['plate'] and row['normal']['plate'] for row in records)
dump(E/'asset-files.json',assets)
dump(E/'optics-audit.json',{'counts':{'sourceFilesNew':sum('v8-22b-natal' in a['file'] for a in assets),'legacy':sum('v8-21b-items' in a['file'] for a in assets),'bytesNew':sum(a['bytes'] for a in assets if 'v8-22b-natal' in a['file']),'maxNew':max(a['bytes'] for a in assets if 'v8-22b-natal' in a['file']),'itemForms':dict(collections.Counter(row['small']['family'] for row in records)),'missingIds':[row['id'] for row in records if row['small']['basis']=='missing']},'rounds':rounds})
with (E/'catalog-569-art.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['kind:id','name_if_canonical','scope','old-art-key','chosen-plate','evidence','actual-sold-ref','optical-small','optical-normal'])
 for row in records:
  m=row['small'];a=m['sourceItem'] or {};w.writerow([row['id'],row['name'] or '',m['family'],m['oldArtKey'] or '',m['plate'],m['reason'],(a.get('kind','')+':'+a.get('id','')) if a else '',m['layer'],row['normal']['layer']])
print('OK',len(records),len(assets));print(json.dumps(rounds['r2']['opticalRetest'],ensure_ascii=False,indent=2))

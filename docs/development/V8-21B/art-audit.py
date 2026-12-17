#!/usr/bin/env python3
"""Isolated vector and raster QA. No network/browser and no writes to source.
Usage: python3 art-audit.py /new/external/folder [--asset-dir DIR] [--index INDEX] [--draft]
Needs Python 3.10+, Pillow, librsvg-2, libgobject-2.0, libcairo. Renders *real* pixels.
"""
import argparse,ctypes as C,ctypes.util,hashlib,itertools,json,math,re,sys
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image, ImageOps

BASE=Path(__file__).resolve().parents[3]
SIZES=(96,48,32,24,16)
FOCUS=('wooden_sword','silk_sword','iron_cleaver','shennian_mask','jiuxiao_armor','danhuo_robe')
BG=(11,23,25)
def bind(handle,name,argtypes,restype):
 f=getattr(handle,name);f.argtypes=argtypes;f.restype=restype;return f
def lib(n):
 s=ctypes.util.find_library(n)
 if not s:raise SystemExit('Missing rendering library: '+n)
 return C.CDLL(s)
class Raster:
 def __init__(self):
  r=lib('rsvg-2');c=lib('cairo');g=lib('gobject-2.0');P=C.c_void_p;i=C.c_int
  self.create=bind(r,'rsvg_handle_new_from_data',[C.c_char_p,C.c_size_t,P],P)
  self.render=bind(r,'rsvg_handle_render_cairo',[P,P],i)
  self.release=bind(g,'g_object_unref',[P],None)
  self.surface=bind(c,'cairo_image_surface_create',[i,i,i],P);self.ctx=bind(c,'cairo_create',[P],P)
  self.scale=bind(c,'cairo_scale',[P,C.c_double,C.c_double],None);self.flush=bind(c,'cairo_surface_flush',[P],None)
  self.data=bind(c,'cairo_image_surface_get_data',[P],P)
  self.destroy=bind(c,'cairo_destroy',[P],None);self.close=bind(c,'cairo_surface_destroy',[P],None)
 def __call__(self,source,px):
  if sys.byteorder!='little':raise RuntimeError('renderer currently verifies little-endian ARGB32')
  root=ET.fromstring(source);native=int(root.attrib['width'])
  h=self.create(source,len(source),None);assert h,'SVG parse failed'
  s=self.surface(0,px,px);cr=self.ctx(s)
  try:
   self.scale(cr,px/native,px/native)
   if not self.render(h,cr):raise ValueError('librsvg failed to render')
   self.flush(s)
   return Image.frombytes('RGBa',(px,px),C.string_at(self.data(s),px*px*4),'raw','BGRa').convert('RGBA')
  finally:self.destroy(cr);self.close(s);self.release(h)

def digest(b):return hashlib.sha256(b).hexdigest()
def tidy_svg(source):
 if re.search(rb'<!|<\?',source):raise ValueError('untrusted XML construct')
 root=ET.fromstring(source)
 ok={'svg','defs','path','g','ellipse','linearGradient','stop','pattern'}
 if root.get('viewBox')!='0 0 160 160' or root.get('height')!=root.get('width'):raise ValueError('square transparent plate expected')
 seen={};uses=set()
 for node in root.iter():
  if node.tag.split('}')[-1] not in ok:raise ValueError('unapproved vector element '+str(node.tag))
  if node.text and node.text.strip():raise ValueError('art may not contain text')
  for k,v in node.attrib.items():
   if k.startswith('on') or k.endswith('href') or k=='style' or re.search(r'javascript|https?:|data:',v,re.I):raise ValueError('unsafe vector attribute '+k)
   if 'url(' in v:
    m=re.fullmatch(r'url\(#([a-zA-Z][\w-]*)\)',v)
    if not m:raise ValueError('non-local paint reference')
    uses.add(m[1])
   if k=='id':
    if v in seen:raise ValueError('duplicate XML id '+v)
    seen[v]=True
 if not uses<=seen.keys():raise ValueError('missing paint server')
def ensure_distinct(rows,field):
 seen={}
 for row in rows:
  d=row[field]
  if d in seen:raise ValueError('duplicate '+field+': '+seen[d]+' / '+row['id'])
  seen[d]=row['id']
def sheet(path,images,cols,cell):
 rows=math.ceil(len(images)/cols); sheet=Image.new('RGB',(cell*cols,cell*rows),BG)
 for i,im in enumerate(images):
  pad=(cell-im.width)//2
  sheet.paste(im,(i%cols*cell+pad,i//cols*cell+pad),im if im.mode=='RGBA' else None)
 sheet.save(path)
def silhouette(im):
 o=Image.new('RGBA',im.size,(*BG,0));o.paste((210,210,197,255),mask=im.getchannel('A'));o.putalpha(im.getchannel('A'));return o
def gray(im):
 a=im.getchannel('A');g=ImageOps.grayscale(im).convert('RGBA');g.putalpha(a);return g
def key_of(f):
 if f.parent.name=='portraits':return 'relic:'+f.stem
 return ('category:' if f.stem in ('herb','pill','technique','seed','codex','blueprint') else 'resource:')+f.stem
def audit(assets,destination,index=None,draft=False):
 if destination.exists():raise ValueError('output must be a new, external directory')
 if destination.resolve().is_relative_to(BASE):raise ValueError('output must be outside the checkout')
 destination.mkdir(parents=True)
 raster=Raster(); rows=[]; images={}; collation={};masks={}
 for f in sorted(assets.glob('*/*.svg')):
  source=f.read_bytes();tidy_svg(source);key=key_of(f)
  origin=raster(source,320)
  bounds=origin.getchannel('A').getbbox();assert bounds, f'{key}: missing visible body'
  margins=[bounds[0],bounds[1],320-bounds[2],320-bounds[3]]
  if min(margins)<(1 if draft else 20):raise ValueError(f'{key}: cropped or insufficient margin {margins}')
  trans=origin.getchannel('A').histogram()
  if not trans[0] or not trans[255] or sum(trans[1:255])==0:raise ValueError(key+': invalid transparency')
  im={n:raster(source,n) for n in SIZES};im[320]=origin;images[key]=im
  mask=im[48].getchannel('A').point(lambda a:255 if a>=100 else 0)
  masks[key]=int.from_bytes(mask.convert('1').tobytes(),'big')
  measurements={}
  for n in SIZES:
   pic=im[n];bg=Image.new('RGB',(n,n),BG);bg.paste(pic,(0,0),pic)
   hist=bg.convert('L').histogram()
   measurements[n]={'visible':sum(pic.getchannel('A').histogram()[32:]),'contrast_60_above_dark':sum(hist[81:])}
   if min(measurements[n].values())<1:raise ValueError(f'{key}: disappears at {n}px')
  rows.append({'id':key,'file':f.relative_to(assets).as_posix(),'bytes':len(source),'sha256':digest(source),'rgba320':digest(origin.tobytes()),'alpha48':digest(mask.tobytes()),'rgbaMargin320':margins,'visibleBounds320':bounds,'alpha0_255_partial':[trans[0],trans[255],sum(trans[1:255])],'sizes':measurements})
 if not rows:raise ValueError('empty or missing art')
 for d in ('sha256','rgba320','alpha48'):ensure_distinct(rows,d)
 # Intentionally substitute one actual plate digest in a synthetic copy: negative control must fail on precise IDs.
 negative={}
 for d in ('sha256','rgba320','alpha48'):
  try:ensure_distinct([rows[0],dict(rows[1],**{d:rows[0][d]})],d)
  except ValueError as ex:negative[d]=str(ex)
  else:raise RuntimeError('tamper escaped: '+d)
 ids={r['id'] for r in rows}
 if index:
  expected=json.loads(index.read_text())['items'];expected={r['id']:r for r in expected}
  if ids!=expected.keys():raise ValueError('item-index mismatch '+repr(ids^expected.keys()))
  for row in rows:
   old=expected[row['id']]
   for field in ('sha256','file','bytes'):
    if row[field]!=old[field]:raise ValueError(row['id']+' changed: '+field)
 # Silhouette IoU is a flag for human comparison, NOT a design-similarity proof.
 pairs=sorted(((float((v&w).bit_count()/(v|w).bit_count()),a,b) for (a,v),(b,w) in itertools.combinations(masks.items(),2)),reverse=True)
 idsR=sorted(k for k in images if k.startswith('relic:'));idsI=sorted(k for k in images if k not in idsR)
 focus=['relic:relic_'+x for x in FOCUS]
 for title,keys in [('relics',idsR),('marks',idsI),('six',focus)]:
  collation[title]=keys
  cols=7 if title=='relics' else 5 if title=='marks' else 3
  for n in SIZES:
   pics=[images[k][n] for k in keys];cell=n+14
   for suffix,fun in [('colour',lambda x:x),('gray',gray),('shape',silhouette)]:
    sheet(destination/f'{title}-{n}-{suffix}.png',[fun(i) for i in pics],cols,cell)
  for start in range(0,len(keys),9):
   sheet(destination/f'{title}-detail-{start+1:02d}.png',[images[k][320] for k in keys[start:start+9]],3,344)
 report={'renderer':'librsvg/cairo; actual native target pixels (not thumbnails scaled from a sheet)','stageRGB':BG,'count':len(rows),'portraitCount':len(idsR),'markCount':len(idsI),'bytes':sum(r['bytes'] for r in rows),'maxBytes':max(r['bytes'] for r in rows),'missing':[] if index else None,'checkedAgainstIndex':str(index.name) if index else None,'negativeControls':negative,'closestAlpha48':[{'iou':round(v,4),'a':a,'b':b} for v,a,b in pairs[:12]],'sheetOrder':collation,'items':rows}
 (destination/'art-results.json').write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps({k:report[k] for k in ('count','portraitCount','markCount','bytes','maxBytes','closestAlpha48')},indent=2))
 return report
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('output',type=Path);ap.add_argument('--asset-dir',type=Path,default=BASE/'src/assets/v8-21b-items');ap.add_argument('--index',type=Path,default=Path(__file__).with_name('art-index.json'));ap.add_argument('--draft',action='store_true');a=ap.parse_args()
 audit(a.asset_dir,a.output,None if a.draft else a.index,a.draft)

"""Rebuild only this revision's hand-cut 64-unit optical plates. Execute in a scratch checkout."""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[4]; DEST=ROOT/'src/assets/v8-23b-relics'
INK='#172623'; BONE='#efe1b9'; BRASS='#cba569'; JADE='#95b49a'; SUT='#6d4b43'
def path(d,f='url(#body)',stroke=INK,w=1,extra=''):
 return f'<path d="{d}" fill="{f}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd" {extra}/>'
def line(d,c,w):return path(d,'none',c,w)
def disc(x,y,r,c):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def shell(paths, colors):
 a,b,c=colors
 return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64"><defs><linearGradient id="body" x2=".77" y2="1"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient></defs>'+''.join(paths)+'</svg>\n'
P={
 'bone':('#f0e6cc','#cab68f','#87735a'),'armor':('#e3ccb1','#a997b2','#5a5363'),'silk':('#eac798','#c98e6c','#895854'),
 'seed':('#e6d3a5','#b9ac73','#82643c'),'leaf':('#c9d1a5','#8eae91','#4d6d61'),'pill':('#eadfc3','#acbca3','#6a8e84'),
 'wood':('#dbd8aa','#a5ad77','#77794f')
}
def draw(k,m,stage=2):
 d=[];simple=m
 if k=='relic--relic_shennian_mask':
  # Pair of true transparent eye cuts. No central finial or sharpened chin. Temple ties frame a face.
  d+=[line('M12 20Q2 17 5 31l3 6M51 20q10-8 9 5l-4 12',BRASS,2.3 if m else 1.65)]
  outline='M7 17Q17 9 24 12l7 4q11-8 24-2l3 8-4 16q-4 12-15 16l-6 2-9-1Q10 48 8 38L5 29Z'
  holes=' M12 25Q20 22 27 29l-2 5q-9 0-14-6Z M37 28q8-7 15-5l-2 7-11 4Z'
  if stage==1:holes=' M12 25l14 4-2 2-13-3Z M38 28l14-5-2 4-11 5Z'
  d+=[path(outline+holes),line('M9 21q9-3 18 5M37 24q8-6 15-5',SUT,2.6),path('M30 23l4-3 3 17-5 3-4-2Z',BRASS),line('M22 43q7-3 11 0 6-3 12-5',INK,2.3)]
  if not m:d+=[line('M11 35l7 3 3 6M48 33l-4 3M26 47q8 4 13-1',BONE,1.4),disc(10,22,1.6,BRASS),disc(54,19,1.6,BRASS),line('M16 15l4 2m21 25 5-2M17 44l2 2',SUT,.9)]
  if stage>=2 and m: d=['<g transform="translate(3.2 3.2) scale(.90)">',*d,'</g>']
  return shell(d,P['bone'])
 if k=='relic--relic_jiuxiao_armor':
  # A rigid sleeveless cavalry coat, split waist and broad wing lamellae (not the smooth Mingwang breast).
  d+=[path('M22 8l6-2 4 5 5-5 6 3 1 8 9 7-8 13-3 1-2 4 6 10-9 3-5-6-4 8-11-4 5-12-3-5-5-1-6-13 11-8Z'),
      path('M5 19l13-7 8 2-4 8-15 7 4-6-7 1Z',BRASS),path('M38 14l7-2 14 8 2 6-8-3 4 7-14-7Z',BRASS),
      line('M18 28l12 5 14-6M19 34l11 5 13-5',INK,2.8 if m else 1.8),line('M24 14l7 5 8-7',BONE,2.5),
      path('M30 20l6-1-3 5 5-1-9 10 2-7-4 1Z',BONE,'none',0)]
  if not m:d+=[line('M10 20l9-4m27 1 8 4M25 44l-2 6m13-7 3 7',BONE,1.3),line('M23 29l1 3m13-4v4m-14 4 1 3m11-3v3',BRASS,1.1)]
  return shell(d,P['armor'])
 if k=='relic--relic_danhuo_robe':
  d+=[path('M21 11l8-4 6 3 8-2 6 6 11 17-7 8-13-10-1 5 4 8 11 6-11 1 6 8-16-4-5 6-8-4 2-7-10 4 5-12 4-8-2-5-11 7-5-7 11-15Z'),
       path('M21 11l8-4 6 4-9 10 12-9 5-4-1 7-16 13Z',BRASS),
       line('M21 32l10 3 10-4',INK,2.7),line('M24 34l9 3 7-3',BONE,1.4),line('M25 40l-3 7m14-8q3 6 7 8',BONE,1.9 if m else 1.2)]
  if not m:d+=[line('M10 28l7-3m28-4 9 10m-25 8q-5 7-2 11m9-8q-1 5 4 8',SUT,1.25),line('M16 17l4-2m23 28 4 3',BRASS,1.2)]
  return shell(d,P['silk'])
 if k=='seed--nether_lotus': # genuine single lotus seed in close-open pod (not a plant blossom)
  d+=[path('M6 27Q9 16 22 14q13 9 12 21-8 18-26 15l4-9Z'),path('M26 40q9-15 20-18 6 1 11 7-3 12-22 19Z',BRASS),line('M11 31q3-11 11-13m10 24 16-14',INK,2 if m else 1.4)]
  if not m:d+=[line('M13 37l4-8m26 7 6-4',BONE,1.25),disc(22,24,1.7,SUT),disc(20,28,1.3,SUT)]
  return shell(d,P['seed'])
 if k=='seed--pearl_fern': # fern propagule: beaded sori cling along one hooked strip
  d+=[line('M8 49q17 0 28-17 12-18 17-18',BRASS,4 if m else 3),path('M11 48q-1-12 6-16 9 3 9 9-6 8-15 7Z'),path('M24 37q-1-11 7-16 8 2 8 10-5 7-15 6Z'),path('M39 24q0-10 8-14 9-2 11 2-3 12-19 12Z')]
  if not m:d+=[disc(17,39,2.3,BONE),disc(31,29,2.3,BONE),disc(49,16,2.1,BONE)]
  return shell(d,P['leaf'])
 if k=='seed--corrosive_vine': # deeply hooked barb encases a mottled kernel
  d+=[path('M9 45q-3-14 5-22 10-6 16-1l2 9-8 5 1 8 15 3q13-3 11-16l-6-11q15 7 14 20-2 12-15 15-13 2-28-5Z'),line('M13 37q-1-8 6-13m7 23 9 2',BONE,1.9 if m else 1.2)]
  if not m:d+=[disc(21,29,2,SUT),disc(17,33,1.3,SUT),line('M42 51l6-3',BRASS,1)]
  return shell(d,P['seed'])
 if k=='herb--thunder_fungus': # tiered polypore shelf, not an orchid blossom
  d+=[path('M8 49Q5 43 9 37q2-8 13-12 0-7 8-12 14-6 25-4 4 7-8 17l-3 2q9 4 8 10-8 9-18 11l-8 5-7-3Z'),line('M12 37q12-1 22-10m-11-1q18-5 27-12',BONE,2.6 if m else 1.65),line('M14 45q12 4 28-7',SUT,2.2)]
  return shell(d,('#e6bf8a','#ba795e','#844b47'))
 if k.startswith('pill--'):
  celestial=k.endswith('_celestial'); fine=k.endswith('_fine'); warm='_warm' in k; clear='_clear' in k
  # A fractured angular pill, seams show its old mineral name but still a medicine not a star icon.
  d+=[path('M10 43l6-17 12-14 10-4 9 11 7 16-6 15-12 4-12-4-10 2Z'),
      path('M17 41l8-13 8-8-2 10 7 2-15 12 4-8Z',INK,'none',0),line('M40 14l4 10 5 10-4 6',BONE,1.9 if m else 1.3)]
  if fine or celestial:d+=[line('M14 44l9 1 11 5 12-4',BRASS,3)]
  if celestial:d+=[line('M21 45l3-5 9 4 10-4',BONE,2)]
  if warm:d+=[path('M9 39l4-7 7 2 1 6-3 3-6-1Z','#ca8369',INK,1.2)]
  if clear:d+=[path('M46 9q-9 8-4 13 7 4 9-3 0-4-5-10Z','#bcdad0',INK,1.1)]
  return shell(d,P['pill'])
 # Wood trait: stable blade, variation in material/balance at known node. Not extra weapons or blue halos.
 twin=k.endswith('twin');stout=k.endswith('stout');swift=k.endswith('swift');knot=k.endswith('storm-knot');mature=k.endswith('spring')
 d+=[path('M6 52l8-9 5 4-9 10Z','#c5ad80'),path('M13 40l4-2 8 9-3 4Z',BRASS),
     path('M18 39l30-28 10-5-4 10-29 31Z'),line('M22 41l24-23 9-9','#efdfac',1.8 if m else 1.3)]
 if twin:
  d+=[path('M25 33l5-5 8 7-5 5Z',BRASS),path('M34 24l5-5 7 7-5 5Z',BRASS),line('M29 32l5 4m3-14 5 4',INK,1.7)]
 elif stout:d+=[path('M20 37l6-7 9 7-5 6Z',BRASS),line('M24 34l7 5',INK,1.9)]
 elif swift:d+=[line('M33 29l7-9 13-9',BONE,2.1),line('M23 40l4-2',JADE,2)]
 elif knot:d+=[path('M32 24l5-6 1 7 3-1-1 5-8 5 3-6-5 3Z',SUT,'none',0),line('M33 28l4-4',BRASS,2)]
 elif k.endswith('ordinary'):d+=[line('M31 24l4 4m8-17 4 5',SUT,1.7)]
 elif mature:d+=[line('M22 38q-5-8-5-16',JADE,2),path('M18 31Q6 25 8 17q9 3 10 14Z',JADE),path('M17 25q-1-14 8-18 2 8-8 18Z',JADE)]
 if not m:d+=[line('M7 51l4 3m-2-6 4 3m22-21 7-7',BRASS,1.1),line('M22 42l5-4m12-9 6-6m-2 5 5-6',SUT,.75)]
 return shell(d,P['wood'])
stems=['relic--relic_'+v for v in ['shennian_mask','jiuxiao_armor','danhuo_robe']]+['seed--'+v for v in ['corrosive_vine','nether_lotus','pearl_fern']]+['herb--thunder_fungus']+['pill--star_breakthrough_pill'+a+b for a in ['','_clear','_warm'] for b in ['','_fine','_celestial']]+['trait--bamboo-'+k for k in ['ordinary','stout','swift','storm-knot','twin']]+['study--bamboo-spring']
if __name__=='__main__':
 stage=int(sys.argv[1]) if len(sys.argv)>1 else 2
 out=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else DEST
 if out!=DEST and out.is_relative_to(ROOT):raise SystemExit('choose an empty scratch directory outside the repository')
 for stem in stems:
  for layer in ['micro','regular']:
   fn=out/layer/(stem+'.svg');fn.parent.mkdir(exist_ok=True,parents=True);fn.write_text(draw(stem,layer=='micro',stage))

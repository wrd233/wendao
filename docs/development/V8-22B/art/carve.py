"""V8-22B small-plate workshop. Shapes below are separately drawn for actual entities.
From repo root: python3 docs/development/V8-22B/art/carve.py /tmp/real-catalog.json
Writes only to the isolated assets directory; no modification to the old atlas.
"""
import json, math, sys
from pathlib import Path
from xml.sax.saxutils import escape
ROOT=Path(__file__).resolve().parents[4]
OUT=ROOT/'src/assets/v8-22b-natal'
ROWS=json.loads(Path(sys.argv[1]).read_text())
TINY=False
PALETTES={
 'bamboo':('#e1d4aa','#999a72','#5e644d','#c0af75'),
 'leaf':('#d6e7ab','#759b6b','#315a4d','#d4ae73'),
 'water':('#e0e8d4','#78b9b4','#365979','#ebcb7f'),
 'moss':('#c4c68e','#77a68e','#304b48','#dba98e'),
 'pearl':('#fff4d4','#b3c2cd','#686986','#8fcbb2'),
 'night':('#edc9f2','#a07caa','#524762','#ceb989'),
 'amber':('#f5d098','#cb8a52','#834638','#d8ceb0'),
 'fire':('#ffdb9f','#dd805f','#8e4444','#f4c96e'),
 'steel':('#e3e8d8','#8facae','#425d6d','#dcbd83'),
 'gold':('#ffdf9c','#bf9758','#77613f','#90b4b0'),
 'teal':('#d6ebd2','#76b4a8','#345f68','#e0c685'),
 'smoke':('#c1b292','#807881','#433f4c','#ccaa75'),
 'rose':('#ffe4c9','#d2959e','#815b78','#a9bd87')}
INK='#212b2b'; SHADE='#334140'; LIGHT='url(#c)'; BODY='url(#a)'; METAL='url(#b)'; HI='#f6ebc6'; BLACK='#293433'
def cut(d,f=BODY,s=INK,w=1.1):
 return '<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd"/>'%(d,f,s,w)
def ln(d,col=LIGHT,w=2):return cut(d,'none',col,w)
def circ(x,y,r,f=BODY,s=INK,w=1):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def ell(x,y,rx,ry,f=BODY,s=INK,w=1):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def group(el,t):return f'<g transform="{t}">{el}</g>'
def mark(d,w=2):return ln(d,HI,w) if not TINY else ''
def shadow(d,w=1):return ln(d,INK,w) if not TINY else ''
def svg(content,pal):
 l,m,d,e=PALETTES[pal]
 def g(id,cols,x1='0%',y1='0%',x2='75%',y2='98%'):
  return f'<linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{a}%" stop-color="{b}"/>' for a,b in cols)+'</linearGradient>'
 defs=g('a',[(0,l),(32,m),(70,m),(100,d)])+g('b',[(0,'#f0dca6'),(37,e),(62,'#907554'),(100,'#746048')])+g('c',[(0,l),(72,e),(100,m)])
 # Object bounds, never a full-plate fill, text, frame, filter, refs to other files or a bitmap.
 return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64"><defs>'+defs+'</defs>'+content+'</svg>\n'
def leaf(x,y,ang=0,s=1,forma='lance'):
 outlines={'lance':'M0 1Q-12-11 -3-26Q5-20 6-14Q8-8 0 1Z','round':'M0 0Q-17-3-14-16Q-9-25-2-22Q7-19 6-11Q5-5 0 0Z','saw':'M0 0L-7-4-5-7-11-10-7-13-10-16-5-17-6-21 0-27 4-18 7-16 5-12 8-10 4-6Z','petal':'M0 0Q-13-5-9-18Q-8-24-3-25Q5-23 6-17Q10-8 0 0Z','needle':'M0 0Q-3-13 4-29Q7-21 4-10Z','fan':'M0 0L-9-9Q-16-21-8-22Q-4-24-1-19Q6-29 10-19Q13-12 0 0Z'}
 return group(cut(outlines[forma])+mark('M0-2Q-3-11-2-19',1),f'translate({x} {y}) rotate({ang}) scale({s})')
def stalk(d):return ln(d,INK,4.2)+ln(d,METAL if TINY else LIGHT,2.7)
def berries(points):return ''.join(circ(x,y,r,METAL)+('' if TINY else circ(x-1,y-1,r/4,HI,'none')) for x,y,r in points)
def flower(x,y,r,n=5):
 return ''.join(leaf(x,y,i*360/n,r/23,'petal') for i in range(n))+circ(x,y,r*.25,METAL)
def bell(x,y,s=1):
 return group(cut('M-6-9Q-3-17 1-15Q7-13 7-7L10 1 3-1 0 3-4 0-11 3Z')+circ(1,3,2,METAL),f'translate({x} {y}) scale({s})')
def lotus(variant):
 if variant==0:return ''.join(leaf(31,42,a,1.15 if i==2 else .94,'petal') for i,a in enumerate([-65,63,0,-32,30]))+ell(32,45,13,4,METAL)+stalk('M32 47Q36 51 30 57')
 if variant==1:return cut('M5 33Q9 25 17 31Q11 23 15 15L27 26Q26 14 33 6Q39 15 38 25Q45 15 53 14Q53 25 45 30Q53 27 58 33Q48 48 33 49Q18 49 5 33Z')+cut('M17 33Q28 35 32 23Q36 35 48 33Q42 45 32 45Q24 44 17 33Z',METAL)+stalk('M32 49Q27 56 20 57')
 return cut('M4 31Q15 28 23 33Q15 21 24 14Q29 18 32 28Q36 13 49 10Q51 21 45 29Q53 24 59 28Q52 40 37 44Q17 48 4 31Z')+mark('M14 33Q32 45 47 31')+stalk('M33 44Q48 51 48 45Q46 41 41 44')
def plant(k):
 if k=='green_spirit_grass':return 'leaf',stalk('M16 56Q32 46 40 23')+leaf(26,47,-40,.9)+leaf(32,40,22,1.22)+leaf(21,51,-62,.76)+leaf(37,33,49,.8)
 if k=='corrosive_vine':return 'moss',ln('M9 51C8 34 30 49 36 33S20 21 28 12Q34 6 45 14',BODY,6)+cut('M16 44L11 33 22 41M28 40L28 28 33 36M33 21L42 15 36 25',METAL)+leaf(24,45,59,.74,'saw')+leaf(32,15,57,.55)
 if k=='crimson_ginseng':return 'fire',leaf(29,24,-68,.63)+leaf(30,23,5,.7)+berries([(38,17,4),(45,19,3)])+cut('M25 22Q34 17 37 25Q43 32 35 39L40 54 34 50 31 44 23 58 23 47 18 51 25 36Q20 34 19 41L16 45 15 40Q16 34 22 30Z')+mark('M25 27Q30 29 34 26M25 33L31 33')
 if k=='ancient_star_lotus':return 'rose',lotus(0)+berries([(17,11,2),(47,15,2)])
 if k=='jade_dew_orchid':return 'teal',stalk('M18 57Q33 46 33 23Q40 12 49 14')+flower(42,18,13,4)+leaf(24,50,-29,.8,'needle')+leaf(24,51,42,1.1,'needle')+ell(51,31,3,4,HI,INK)
 if k=='nether_lotus':return 'night',lotus(1)+berries([(29,39,2),(35,38,2)])
 if k=='star_purple_lingzhi':return 'night',cut('M28 34Q34 44 21 53Q20 58 28 57Q42 50 37 30Z',METAL)+cut('M5 33Q6 20 19 17Q28 6 39 11Q50 8 55 19Q62 29 50 32Q42 34 32 32Q17 36 8 39Q4 39 5 33Z')+ln('M10 31Q20 21 28 21Q40 13 50 20',LIGHT,3)+mark('M18 30Q37 17 47 25')
 if k=='scorpion_grass':return 'moss',cut('M14 52Q36 51 33 35Q31 27 22 24Q15 22 15 17Q14 9 22 8L18 13Q17 17 24 18Q39 20 42 32Q46 48 27 55L12 58Z')+leaf(28,51,-70,.7,'saw')+leaf(39,40,24,.72,'saw')+cut('M18 9L27 4 26 13Z',METAL)+mark('M37 30L40 35M37 43L35 46')
 if k=='snowbell':return 'pearl',stalk('M12 56Q20 44 20 23C20 10 34 9 36 22M27 15Q46 4 49 20')+bell(34,30,1)+bell(49,24,.75)+leaf(21,41,-34,.8)+leaf(21,44,64,.63)
 if k=='thunder_fungus':return 'amber',cut('M16 53Q25 43 26 25L33 25 29 44Q42 42 42 34L47 36Q46 49 28 51L25 57Z',METAL)+cut('M7 27Q12 16 20 16Q24 7 36 10Q45 13 46 23L38 26 30 24 20 29 12 31Z')+cut('M32 36Q36 24 48 25Q59 24 59 34Q52 39 45 36L36 40Z')+ln('M25 14L21 20 29 18 25 25',HI,2)
 if k=='black_jade_scales':return 'moss',''.join(group(cut('M-9-8Q-1-13 9-5Q9 5 0 15Q-9 8-9-8Z')+mark('M-6-6Q0 0 5-3'),f'translate({x} {y}) rotate({a})') for x,y,a in [(40,20,25),(23,25,-30),(32,42,4)])
 if k=='frost_pollen':return 'pearl',cut('M6 44Q16 47 22 41Q30 34 36 35Q50 39 58 37Q55 47 45 51Q29 57 16 51Z')+berries([(18,33,4),(34,25,5),(44,12,3),(49,28,2),(24,16,2)])+mark('M14 47Q29 56 45 45')
 if k=='moon_spirit_rice':
  q=stalk('M12 56Q28 44 34 21Q38 8 48 12');q+=leaf(24,43,-49,.8,'needle')+leaf(25,43,45,.9,'needle')
  for x,y,a in [(34,21,48),(37,15,22),(43,13,-2),(48,16,-30),(47,24,-34),(42,27,-26),(39,33,-25)]: q+=group(ell(0,0,3.1,6,METAL),f'translate({x} {y}) rotate({a})')
  return 'gold',q
 if k=='heaven_reed':return 'steel',stalk('M13 56L43 13M28 37L47 28')+''.join(leaf(x,y,a,s,'needle') for x,y,a,s in [(23,42,-15,.92),(33,28,-8,.6),(38,24,20,.68),(36,29,55,.74),(41,21,49,.6),(25,43,54,.86)])
 if k=='cloud_lotus':return 'water',lotus(2)+mark('M40 48Q55 49 53 43')
 if k=='pearl_fern':return 'leaf',stalk('M12 57Q36 43 40 27Q44 13 36 12Q30 13 34 18')+''.join(leaf(x,y,a,s,'round') for x,y,a,s in [(19,50,-38,.56),(22,48,75,.52),(27,42,-28,.61),(31,38,75,.53),(35,31,-31,.47),(39,26,62,.44)])+berries([(36,12,3)])
 if k=='heaven_orchid':return 'night',stalk('M18 57Q30 44 28 25')+''.join(leaf(27,28,a,s,'petal') for a,s in [(-68,.78),(-20,.84),(22,.8),(77,1)])+cut('M24 27Q30 18 36 26Q36 36 33 39L29 32 24 35Z',METAL)+leaf(23,50,60,1.05,'needle')
 if k=='immortal_peach':return 'rose',cut('M29 22Q18 15 10 27Q1 41 25 53L32 58Q37 52 44 50Q62 42 54 27Q48 16 35 22Z')+stalk('M31 25Q37 14 36 10')+leaf(34,19,70,.85)+ln('M34 27Q44 38 32 50',LIGHT,2.4)
 if k=='chaos_tea':return 'moss',stalk('M14 54Q34 44 43 18')+leaf(24,46,-58,.9,'saw')+leaf(29,39,57,.89,'saw')+leaf(38,29,-19,.78,'saw')+cut('M36 45Q43 37 51 38Q48 48 40 49Z',METAL)
 raise KeyError(k)
# Each seed is described by its own hull and embryo. Do not use a bag with a universal seed inside.
SEEDS={
'green_spirit_grass':('leaf','M12 48Q11 28 25 17Q35 11 42 8Q43 15 49 17Q45 31 32 40L19 52Z','M18 43Q23 29 38 19'),
'corrosive_vine':('moss','M8 38Q9 20 25 14Q36 10 42 18L53 11 49 25Q54 39 41 48Q24 58 13 49L6 52Z','M16 37Q19 20 34 22Q44 23 35 34Q30 40 24 37'),
'crimson_ginseng':('fire','M9 37Q11 19 26 16Q36 13 39 24Q51 20 55 31Q57 45 45 50Q28 59 21 47Q10 48 9 37Z','M24 44Q35 41 38 27'),
'ancient_star_lotus':('rose','M7 35Q10 20 26 19Q39 12 49 22Q56 35 45 43Q29 56 15 49Q8 46 7 35Z M16 33Q18 26 27 25Q26 31 20 36Z','M20 35Q24 25 34 23M37 40L42 33'),
'jade_dew_orchid':('teal','M10 47Q18 37 20 24Q23 13 36 13L41 8 43 15Q50 20 47 29Q43 41 29 45L16 53Z','M17 46Q35 32 38 21'),
'nether_lotus':('night','M10 30L17 18 26 20 35 10 40 19 52 18 52 33Q48 47 30 53Q15 49 10 30Z','M20 28Q32 36 44 25M24 39L31 44 38 37'),
'scorpion_grass':('moss','M9 41Q9 27 23 25Q38 23 41 16Q40 12 37 11L48 10Q55 18 49 24L43 29Q42 43 28 50Q13 55 9 41Z','M16 41Q20 33 31 33Q38 32 42 26'),
'snowbell':('pearl','M10 39Q10 20 24 14Q36 9 44 17Q50 21 52 34L48 51 39 44 31 52 23 44 15 48Z','M17 34Q20 21 31 19M35 42L37 31'),
'thunder_fungus':('amber','M7 35Q9 23 22 23Q20 12 33 11Q47 9 48 23Q60 27 53 39Q48 49 35 44Q24 55 13 47Z','M36 15L29 27 38 25 26 37'),
'moon_spirit_rice':('gold','M6 42Q14 31 28 28L38 27 54 13 46 26 59 21 49 30 54 30 41 36Q22 45 6 42Z','M13 39Q29 38 42 30'),
'heaven_reed':('steel','M7 51L20 31 32 24 36 14 40 22 54 9 51 22 58 18 44 34 33 41Z','M15 45L36 32'),
'cloud_lotus':('water','M7 33Q14 23 30 26Q39 25 43 16Q49 17 51 23Q56 32 47 42Q32 55 17 46Q7 43 7 33Z','M15 34Q27 42 42 31'),
'pearl_fern':('leaf','M11 37Q7 23 21 17Q27 13 39 17Q49 15 53 24Q58 35 45 44Q37 49 30 46Q23 55 15 48Z','M17 38Q16 23 28 23Q39 22 39 31Q38 37 31 36'),
'heaven_orchid':('night','M8 43Q15 26 28 25L43 9 43 20 56 17 49 29Q46 41 31 45L15 52Z','M16 43Q33 36 43 25'),
'immortal_peach':('amber','M11 44Q7 24 25 17L38 9Q40 16 48 19Q57 25 51 38Q42 54 27 53Q17 53 11 44Z','M19 44L25 36 22 30 31 22M32 45L41 37 39 29'),
'chaos_tea':('moss','M5 37Q4 23 16 20Q21 17 26 23Q27 11 38 13Q49 13 49 24Q49 32 43 34Q56 37 50 47Q42 59 31 51L26 44Q19 49 11 46Q6 43 5 37Z','M14 28Q18 36 25 37Q30 27 39 21M26 37L42 43')}
def seed(k):
 pal,outline,germ=SEEDS[k]
 return pal,cut(outline)+ln(germ,LIGHT,3.1 if TINY else 2.6)+shadow(germ,0.6)
def sig(out,*parts):
 return cut(out)+''.join(parts)
# Pictograms share a metal/glaze palette, never a square or gold rim.
def sign(k):
 if k=='spirit':return 'water',cut('M6 32Q28 5 55 28L58 31Q36 57 9 36Z')+ell(32,31,8,13,METAL)+ell(32,31,3,8,INK)+mark('M9 30Q22 17 33 18')
 if k=='qi':return 'teal',cut('M5 35Q13 17 25 20Q31 8 44 15Q52 20 47 29Q44 32 40 32Q43 25 39 23Q33 19 29 29Q18 25 5 35Z')+cut('M7 44Q15 47 25 43Q36 36 44 38Q53 40 60 33Q55 45 44 46Q35 44 25 49Q14 53 7 44Z')
 if k=='spiritStones':return 'teal',sig('M6 31L21 14 43 10 57 25 42 52 26 56Z',cut('M21 14L32 30 6 31 26 56 32 30 43 10',LIGHT,'none'),ln('M32 30L57 25M32 30L42 52',INK,1.4))
 if k=='immortalSeekTokens':return 'gold',sig('M12 20L31 6 50 15 54 43 34 58 13 47Z',circ(32,15,3,INK),cut('M21 40L28 27 33 33 39 22 44 39 34 45Z','url(#a)',INK,1.8),mark('M16 22L18 43 33 53'))
 if k=='timeDew':return 'water',sig('M33 5C32 18 10 31 13 44C16 59 41 62 50 46C57 32 40 24 33 5Z',ln('M18 40Q17 49 28 51',HI,3.5),mark('M36 29Q43 35 44 43'))
 if k=='daoEssence':return 'gold',ln('M55 22C47 5 19 7 10 23C1 44 24 58 42 49C53 42 50 24 36 22C25 20 17 29 22 37Q30 44 37 34',BODY,7)+circ(37,34,3,METAL)
 if k=='talentPoints':return 'gold',sig('M32 4L38 22 51 17 45 29 60 34 43 39 47 52 36 46 30 60 26 43 12 49 18 37 4 32 22 26 18 14 27 20Z',cut('M31 19L36 31 30 45 26 32Z',HI,'none'))
 if k=='relicEssence':return 'amber',sig('M7 34Q18 41 18 29L15 21Q23 21 25 28Q25 13 33 6Q33 18 41 19Q45 17 49 12L47 27Q55 26 57 20Q59 33 51 40L46 48 39 48 34 56 28 50 19 51 20 46Q11 44 7 34Z',cut('M25 38L32 26 40 34 37 43 31 49Z',METAL),mark('M29 38L32 43'))
 if k=='heavenShards':return 'pearl',cut('M6 44L9 28 23 12 21 36Z')+cut('M26 54L29 32 43 15 42 41Z')+cut('M45 48L48 35 59 26 57 43Z')
 if k=='starCoreShards':return 'night',cut('M6 24L22 15 32 21 22 38Z')+cut('M29 56L32 35 56 28 46 47Z')+cut('M33 14L41 6 43 18Z',METAL)+ln('M33 39L45 40',HI,2)
 if k=='reforgeStones':return 'steel',sig('M6 44L12 26 38 15 55 23 51 43 24 53Z',cut('M12 26L25 34 55 23 51 43 24 53 25 34Z',METAL),ln('M17 40L22 42M32 38L46 32',INK,2),mark('M16 26L37 18'))
 if k=='deductionPoints':return 'pearl',stalk('M11 50L46 9M20 55L54 14M10 24L49 48')+circ(25,33,5,METAL)+circ(36,34,4,METAL)
 if k=='immortalSource':return 'water',cut('M5 45L16 28 22 34 31 12 38 19 43 11 59 42 47 48 34 46 22 52Z')+ln('M27 43Q36 37 38 31L45 39 43 47',HI,3)+cut('M31 12L30 26 35 22 39 27 36 16Z',METAL)
 if k=='daoFruits':return 'rose',sig('M29 23C10 13 5 35 15 46Q22 54 32 58Q41 53 48 47C59 37 54 17 35 22Z',stalk('M31 26Q30 14 39 9'),leaf(33,17,65,.6),mark('M19 30Q15 35 19 42'))
 if k=='starDust':return 'pearl',cut('M22 8L25 18 34 21 25 25 21 35 18 25 8 23 17 18Z')+cut('M41 26L43 35 52 36 45 42 43 52 38 43 30 43 37 35Z',METAL)+berries([(11,44,3),(25,53,3),(51,16,3)])
 if k=='fragments':return 'smoke',cut('M6 39L15 17 29 13 26 27 20 29 21 40Z')+cut('M26 49L30 30 38 27 42 13 54 21 55 42 38 55Z')+ln('M38 43L42 35 48 36',LIGHT,2)
 if k=='memoirs':return 'amber',sig('M7 23L20 22 18 15 32 16 35 9 50 16 53 42 44 43 45 49 31 51 28 55 13 51Z',cut('M15 26L22 25 22 20 43 17 46 40 19 49Z',LIGHT),ln('M24 28L36 24M25 34L37 30M28 40L37 37',INK,2),ln('M39 10L41 21 49 17',METAL,3))
 if k=='faith':return 'amber',sig('M11 40Q32 46 54 35L48 49 38 52 36 57 30 53 24 57 22 52 16 50Z',ln('M22 39L17 17M31 39L31 8M39 38L46 15',LIGHT,2.7),mark('M14 44Q33 49 48 42'))
 if k=='longevityChests':return 'amber',sig('M7 26Q7 16 19 16L44 12Q54 12 56 22L57 44 24 55 8 47Z',ln('M8 30L23 37 55 26M24 38L25 52',INK,3),cut('M30 33L37 31 37 43 30 44Z',METAL),ln('M14 24L20 21',HI,2))
 if k=='bodyTemperExp':return 'fire',sig('M10 44L19 34 18 24 24 17 29 20 30 13 36 11 41 15 44 13 50 19 50 30 54 31 50 42 41 48 32 58Z',ln('M23 24L28 32M32 17L34 27M42 19L41 28M21 42L34 50',INK,2))
 if k=='bossBreakStacks':return 'rose',cut('M7 18L23 23 33 14 44 23 57 16 54 33 45 45 37 46 34 55 27 47 17 45 10 35Z')+ln('M36 18L29 29 36 30 27 44',INK,4)+cut('M16 30L26 33 22 36ZM42 32L50 28 45 36Z',HI)
 if k=='arenaPrestige':return 'gold',stalk('M10 56L24 8')+cut('M24 10Q37 17 53 10L47 22 55 27Q42 36 20 29Z')+cut('M30 31L31 45 36 41 40 46 42 32Z',METAL)+mark('M27 17Q37 20 44 17')
 if k=='pendingCuratedPicks':return 'teal',cut('M6 37L17 30 51 24 57 32 43 48 16 54Z')+cut('M7 28L12 18 44 8 54 14 51 21 14 32Z',METAL)+cut('M17 33L25 25 30 32 26 38ZM32 30L40 23 44 29 39 34Z',LIGHT)+ln('M15 41L42 35',INK,2)
 if k=='pillRefinedEssence':return 'fire',cut('M8 38Q11 30 21 28L46 28 56 36Q53 48 43 51L39 58 23 58 22 51Q11 48 8 38Z')+ell(32,36,19,6,METAL)+cut('M28 29Q21 21 30 15Q32 20 35 19Q35 9 41 6Q46 16 41 21Q38 27 33 29Z',LIGHT)
 raise KeyError(k)
def core(k):
 if k=='sword_core':return 'steel',sig('M8 49L23 34 21 26 33 28 49 6 56 7 49 23 36 37 38 46 29 42 15 56Z',ln('M34 33L50 13',LIGHT,3))
 if k=='alchemy_core':return 'fire',cut('M10 34Q16 28 12 20Q22 21 25 26Q23 16 33 7Q33 17 42 21L48 15Q58 29 49 38L42 43 21 43Z')+cut('M13 41Q33 45 52 37L47 49 40 51 39 57 25 57 23 52 17 49Z',METAL)
 if k=='cave_core':return 'teal',sig('M4 34L18 18 29 23 39 8 58 25 53 43 34 56 22 50 13 52Z',cut('M17 34L29 26 44 30 36 43 25 44Z',METAL),ln('M25 36L32 31 37 33 31 39Z',INK,2))
 if k=='body_core':return 'amber',sig('M7 21L20 14 26 17 31 10 38 18 47 13 56 19 51 33 41 38 38 49 30 56 23 47 20 36 11 34Z',cut('M20 24L29 17 41 21 44 31 33 44 23 37Z',METAL),ln('M28 23L32 33 40 27',INK,3))
 if k=='thunder_core':return 'night',sig('M33 6L53 8 40 24 53 22 27 56 30 36 11 42 21 22 17 22Z',ln('M37 14L27 29 37 27 32 39',HI,2.8))
 if k=='fortune_core':return 'gold',sig('M11 19L29 8 46 11 55 24 50 42 30 56 14 49 7 34ZM24 26L36 22 39 34 27 39Z',mark('M17 21L30 13 41 15M18 44L28 49'))
 if k=='spirit_core':return 'water',sig('M6 33Q14 24 18 17L31 12 44 16 57 30 45 43 30 51 17 46Z',cut('M13 32Q28 16 49 29Q30 46 13 32Z',METAL),ell(31,31,4,8,INK))
 if k=='boundary_core':return 'steel',cut('M6 42L12 27 29 11 32 22 22 30 28 34 20 48Z')+cut('M34 53L31 42 40 34 33 30 45 15 55 21 52 36Z')+ln('M18 35L22 30M39 43L44 38',LIGHT,2)
 if k=='constellation_core':
  return 'night',ln('M10 38L22 16 44 21 52 41 31 50Z',METAL,4)+''.join(cut(f'M{x} {y-r}l{r} {r} -{r} {r} -{r} -{r}Z') for x,y,r in [(10,38,5),(22,16,7),(44,21,6),(52,41,6),(31,50,5)])
 if k=='set_core':return 'steel',cut('M6 26L21 11 37 16 40 27 31 30 28 24 22 22 15 28 18 36 25 38 28 46 17 47 9 40Z')+cut('M26 34L42 20 54 23 57 38 47 53 32 56 24 48 31 41 35 47 42 44 48 36 47 30 42 30 33 39Z',METAL)
 if k=='curio_core':return 'moss',sig('M12 13L47 10 52 17 46 22 42 27Q60 39 45 50L37 52 34 58 27 54 20 55 16 50Q6 40 18 30L23 25 19 21 12 22Z',ln('M17 19L46 15M20 39Q29 46 43 37',LIGHT,2))
 if k=='dual_core':return 'teal',cut('M8 49Q3 31 22 15Q36 5 43 14L43 22 37 22Q35 14 25 21Q11 34 15 44Q20 50 33 37L38 41Q20 61 8 49Z')+cut('M23 41Q20 32 33 21Q46 10 54 17Q65 33 43 50Q31 60 25 51L30 46Q36 52 44 41Q55 29 50 23Q43 19 34 29L29 37Z',METAL)
 if k=='eclipse_core':return 'smoke',cut('M37 8Q20 12 23 29Q27 48 50 41Q44 54 29 55Q12 53 8 38Q4 19 20 11Q28 6 37 8Z')+cut('M36 15L44 12 55 19 57 30 48 38 36 36 30 26Z',METAL)
 if k=='dawn_core':return 'amber',cut('M6 39Q26 43 58 33L53 45 27 54 11 49Z')+cut('M15 35Q17 16 33 14Q47 14 50 31Z',METAL)+ln('M31 11L30 5M14 20L9 16M48 16L53 11',LIGHT,2.6)
 raise KeyError(k)
def flame(k):
 if k=='lotus':return 'teal',sig('M5 32Q15 33 22 37Q14 23 19 14Q25 18 28 26Q29 15 39 5Q39 23 45 26Q52 23 56 17Q59 36 48 46Q36 59 23 53Q9 47 5 32Z',cut('M20 42Q30 44 32 33Q39 38 45 34Q43 44 31 48Z',LIGHT))
 if k=='nether':return 'night',sig('M10 42Q5 31 16 18Q13 29 23 27Q26 16 34 11Q31 25 36 27Q53 23 49 7Q62 20 52 34Q47 40 48 46Q41 59 25 54Q34 50 32 44Q20 49 10 42Z',ln('M18 39Q24 36 29 37',METAL,3))
 if k=='thunder':return 'fire',sig('M7 43L16 19 21 26 32 8 35 23 45 11 42 28 53 24 56 33 41 51 24 57 25 46 16 49Z',cut('M35 22L22 38 31 37 26 47 43 30 34 32Z',HI))
 if k=='moon':return 'pearl',sig('M42 5Q31 14 37 24Q45 33 58 22Q52 39 41 46Q23 57 14 50Q5 44 12 31Q11 39 18 39Q27 32 22 22Q24 12 32 9Q28 19 33 20Q35 11 42 5Z',mark('M17 46Q32 49 43 38'))
 if k=='chaos':return 'gold',sig('M15 47Q3 34 17 21Q18 29 23 29Q19 16 34 7Q31 17 38 20Q45 11 48 10Q58 24 44 37Q52 36 56 31Q60 46 42 52Q27 60 15 47Z',cut('M19 39Q22 45 28 42Q31 38 29 32Q28 25 36 22Q34 29 39 32Q45 42 34 47Q24 52 19 39Z',METAL))
 raise KeyError(k)
def category(k):
 if k=='star-core':return core('constellation_core')
 if k=='spirit-fire':return flame('lotus')
 if k=='curio':return 'moss',sig('M12 12L47 12 49 17 42 20 40 26Q53 31 52 42Q49 49 39 50L42 56 22 56 24 50Q12 48 10 39Q10 30 23 25L22 19 14 19Z',ln('M17 36Q25 40 29 34Q32 29 37 34Q42 39 46 34',LIGHT,2.5),mark('M24 24L39 24'))
 if k=='scroll':return 'amber',sig('M11 14Q15 9 20 13L48 12Q54 11 55 18Q55 22 50 24L49 47Q46 56 39 53L13 53Q9 52 10 46L15 44 16 21Q7 20 11 14Z',ln('M17 19L48 18M16 46L42 46',METAL,3),ln('M23 26L39 25M24 32L37 31',INK,1.8),cut('M34 37L47 34 46 42 41 44Z',METAL))
 raise KeyError(k)
# Relic IDs are always original IDs. The four bamboo states are never inferred from the count of
# storms; callers explicitly select an experimental depiction. Compact form keeps a spine + bevel.
def sword(k):
 if k=='relic_silk_sword':
  return 'pearl',stalk('M12 52L26 37')+sig('M22 38L31 25Q39 18 57 5Q54 16 44 26L32 37 27 40Z',cut('M25 39L54 10Q42 26 28 39Z',LIGHT,'none'),ln('M27 38Q40 23 54 11',INK,1.35))+cut('M16 31Q22 34 25 34Q29 35 35 42L27 40 25 38 18 38Z',METAL)+circ(12,52,3,METAL)+ln('M24 40Q33 45 41 39Q49 32 52 35Q54 39 45 45Q34 53 35 55',LIGHT,2.0 if TINY else 1.5)+mark('M11 49L15 51M15 45L19 47',1)
 if k=='relic_jiuxiao_spear':
  return 'steel',ln('M8 55L49 16',METAL,4)+sig('M32 32L39 17 44 21 56 6 54 19 46 26 42 25Z',ln('M40 27L51 15',HI,1.5))+cut('M33 31Q25 27 18 33L24 34 18 38Q30 38 35 31Z','url(#b)')+ln('M15 49L28 37',INK,1)
 if k=='relic_thunder_box':
  return 'night',sig('M7 30L18 24 16 16 43 7 50 11 50 17 56 20 56 35 22 53 8 46Z',cut('M12 29L25 34 53 20 46 17Z',METAL),cut('M16 28L26 31 45 22 38 21Z',INK),ln('M26 38L34 34 38 35 46 29',METAL,2)+ell(35,40,3.5,3.6,METAL)+ell(35,40,1.3,1.6,INK)+mark('M12 33L16 35M44 38L50 35',1.1),ln('M11 30L22 35 23 48',LIGHT,2))+cut('M19 27L25 15 25 23 36 15 30 26Z',LIGHT)
 if k=='relic_tianji_sword':
  return 'gold',ln('M10 54L23 40',METAL,5)+cut('M17 31Q25 34 26 34L37 41 29 42 23 38 16 39Z',BODY)+cut('M25 34L29 24 44 11 56 7 52 17 36 33 29 37Z',LIGHT)+''.join(group(cut('M-4-3L0-6 5-3 6 1 2 5-4 4-6 0ZM-1-1v3h3v-3Z',METAL),f'translate({x} {y}) scale({s})') for x,y,s in [(30,31,.92),(37,25,.82),(44,18,.68)])+circ(10,54,2.8,METAL)
 if k.startswith('bamboo-'):
  # Hand-carved optical counterpart to the reference master: no curve, wings, pommel tassel or sawteeth.
  # Smooth bamboo blade, shallow transverse nodes, short rectangular ferrule, flax grip and red butt binding.
  state=k.split('-')[1]; w=2.95 if TINY else 2.4
  blade=f'M13 {-w}Q29 {-w-.15} 48 {-w}L60 -.8 51 {w} 14 {w+.3}Z'
  q=cut('M-1-3Q4-3.8 13-3L14 3 0 3.7Q-2 3.4-1-3Z','#cabb8f')+cut('M-2-3.4L.4-3.4 .8 3.7 -2 4Z',METAL)+cut('M1-3.1L3-3.2 3.9 3.3 1.8 3.5Z','#a75843')
  q+=cut(blade,BODY)+cut('M15-.4Q34-1.4 53-1L59-.8 50 1.6 15 1.7Z','#a99e72','none')
  if not TINY:
   q+=ln('M15-1.5Q26-2 33-1.8M37-1.6L50-1.8M22 1.7Q29 .8 35 1.1M44 .8L50 .3','#e1d19c',.6)
   for x in (4,6.2,8.4,10.6):q+=ln(f'M{x}-2.7l2.7 5.6m-3.3-.9 2.3-4.4','#5f5849',.55)
  for x in (27,40,51):q+=ln(f'M{x} {-w+.3}q-1.6 1.6 .6 {2*w-.7}', '#645934',1.15 if TINY else .82)
  q+=cut('M11.3-5.4Q13.3-6.2 15.2-5L16 4.9Q14.6 5.8 12.2 5.7Z',METAL)+ln('M13-4.3L13.8 4.4','#b8ae81',.9)
  if state!='plain':
   for j,x in enumerate((18,21,25,29,33,37,42,46,49)):
    if not TINY or j%3==0:
     yy=(-1,.35,-.5)[j%3];q+=cut(f'M{x-1.4} {yy+.6}q.2-1.6 2.3-1.4l.8.4-2.1 1.3Z','#584332','none')
  if state=='return':
   q+=cut('M18-2.1L21-1.9 19.9-.1 22.4 1.2 20 1.8 18.8.8 16.7.7 18.7-.6Z','#d9e5df','#738f87',.55 if TINY else .35)
   if not TINY:q+=ln('M18.4.5L20.2-.8','#f2efdb',.62)
  if state=='deep':
   q+=ln('M17 .8L23-.8 27 .3 30-.8 35-.5 39-1.4 42-.7 45-1.1 51-.8', '#657580',2.9 if TINY else 2.1)
   q+=ln('M17 .8L23-.8 27 .3 30-.8 35-.5 39-1.4 42-.7 45-1.1 51-.8','#ded9b3',1.25 if TINY else .9)
   q+=ln('M27 .3L30 1.4 32 .8M36-.6L38 .8 42 .3','#b5c5b7',.9)
  return 'bamboo',group(q,'translate(8.2 50.2) rotate(-39)')
 if k.startswith('mirror-'):
  # A woven bamboo binding and top hanging loop, not the handle of the existing water mirror.
  q=group(cut('M-5 2Q-7-8 1-9Q9-9 7 0Q6 4 2 7L-3 5ZM-2 0Q-2 3 0 3Q5 0 4-4Q2-8 0-5Z',METAL),'translate(41 14) rotate(16)')
  q+=circ(30.5,36,21,BODY)+circ(30.5,36,18.7,'#4f574e','#c5b484',1.1)+circ(30.5,36,16.1,'#667c79',INK,1.3)
  q+=cut('M16 40Q15 46 23 49Q34 54 43 42Q39 54 28 52Q20 51 16 46Z','#c8cfc1','none')
  for x,y,d in [(14,23,'3 3'),(28,15,'.4 3.6'),(44,21,'-2.2 3'),(50,37,'-3.4 0'),(44,51,'-2.6-2.4'),(30,56,'0-3.7'),(15,49,'2.4-2.5'),(10,36,'3.5 .2')]:
   if not TINY:q+=ln(f'M{x} {y}l{d}', '#c2a778',1.65)
  q+=ln('M37 16L42 18M37 14L42 16',METAL,1.8)
  if k=='mirror-return':q+=ln('M16 39Q21 42 25 39L29 36 28 39 35 35', '#efdfad',2.9 if TINY else 1.8)
  return 'bamboo',q
 raise KeyError(k)
# Individual laboratory plates: compact pieces, not bottles/rarity frames. Coatings = edge layers, inscription = wax fold or dew incision.
PILL_FORMS={
 'qi_gathering_pill':('teal','M10 35Q7 22 23 15Q38 7 49 18Q60 29 51 43Q45 55 30 54Q15 53 10 35Z','M17 34Q20 23 31 24Q43 24 39 34Q36 41 29 37'),
 'spirit_focus_pill':('pearl','M7 32Q16 21 22 16Q33 8 45 16Q52 22 57 32Q46 45 41 49Q31 56 21 49Q14 43 7 32Z','M17 31Q29 20 45 29Q33 42 20 33M31 26L32 36'),
 'toxic_fiend_pill':('night','M7 38Q7 28 17 28Q12 16 24 13Q36 8 41 20Q53 17 56 28Q59 39 47 42Q45 55 33 54Q26 55 21 48Q8 50 7 38Z','M18 37Q29 40 29 30Q26 22 38 21Q45 21 44 29'),
 'star_breakthrough_pill':('gold','M8 31L18 18 32 12 48 17 56 28 52 44 38 53 22 52 12 43Z','M21 41L32 19 39 29 31 29 29 40 44 30'),
 'waste_pill':('smoke','M8 39L13 24 24 22 30 13 45 17 50 28 56 32 49 43 46 50 30 53 21 49 13 51Z','M17 37L23 30 29 34 35 25M35 42L43 34'),
 'refined_waste_pill':('night','M7 38L13 25 19 24 20 16 29 20 37 10 42 18 50 17 50 27 57 36 49 48 32 54 18 51Z','M19 39L27 28 31 33 40 23M34 44L41 36'),
 'frost_thunder_pill':('water','M8 37L16 22 23 22 29 9 37 19 50 12 48 27 56 27 48 42 38 41 29 54 25 45 14 49Z','M35 18L24 32 34 30 28 43M21 25L24 29M39 33L44 30'),
 'hidden_venom_pill':('moss','M7 33Q11 22 22 17L31 10 40 18Q57 21 56 36L49 47 34 53 21 50 13 45Z','M18 27L23 41 29 30M35 30L38 41 46 25'),
 'hidden_reverie_pill':('night','M8 37Q11 29 18 26Q15 18 24 14Q29 12 35 18Q45 10 51 16Q57 22 51 30Q61 37 54 44Q50 50 43 46Q37 59 28 50Q20 53 15 46Q7 46 8 37Z','M18 34Q24 21 36 22Q46 23 44 32Q41 40 30 36'),
 'hidden_frost_breath':('pearl','M7 43Q13 27 25 27Q33 24 36 11Q44 13 45 19L55 14Q57 30 46 39Q39 48 26 49Q17 47 7 43Z','M16 39Q28 28 44 23M28 32L24 26M32 29L38 33'),
 'hidden_crimson_light':('fire','M9 35Q13 22 19 20Q24 12 34 12Q46 16 47 21Q58 26 54 38Q44 54 29 52Q10 51 9 35Z','M19 37Q26 36 26 27Q33 32 34 21Q44 29 39 37Q32 44 23 40'),
 'hidden_void_bloom':('rose','M7 31Q15 20 24 23L31 12 38 22Q51 14 53 25Q60 35 49 46Q36 54 23 49Q12 46 7 31Z','M17 31Q26 38 32 26Q36 35 46 29Q43 42 31 43Q23 42 17 36'),
 'battle_fury':('fire','M10 35L18 23 22 24 29 12 38 18 44 13 53 26 55 36 47 48 29 53 15 48Z','M20 40L25 26M29 42L35 20M38 38L44 26'),
 'battle_life':('teal','M7 28Q10 11 24 15L31 21Q42 10 52 18Q64 32 46 46L31 54Q20 47 13 41Q8 36 7 28Z','M15 32L24 32 28 25 33 39 37 30 47 30'),
 'battle_wind':('water','M5 38Q23 42 19 26Q20 16 33 15L52 12Q52 25 43 30L55 25Q51 44 32 47Q13 54 5 38Z','M17 42Q30 38 45 20M31 34L41 33'),
 'battle_pierce':('steel','M8 36L17 21 28 15 50 12 55 29 46 45 28 54 14 48Z','M17 42L31 28 27 24 44 20 38 37 34 32 22 45'),
 'battle_focus':('gold','M10 30Q14 22 24 19L32 10 40 19 50 19 55 32 50 45 39 48 32 55 21 48 12 44Z','M18 31Q25 25 32 23Q43 25 47 31Q37 42 26 39Z')}
def pill(p):
 pal,outline,sigmark=PILL_FORMS[p['pill']['base']]
 note='warm' if '_warm' in p['id'] else 'clear' if '_clear' in p['id'] else None
 grade='fine' if p['id'].endswith('_fine') else 'celestial' if p['id'].endswith('_celestial') else 'nether' if p['id'].endswith('_nether') else None
 q=cut(outline)+ln(sigmark,LIGHT,3.0 if TINY else 2.4)
 if grade:q+=ln('M13 42Q17 51 27 52',METAL,4.1 if TINY else 3.2)
 if grade in ['celestial','nether']:q+=cut('M14 42L8 51 18 49 21 57 30 52 30 47Z',METAL)+mark('M37 50Q46 48 48 43',1.8)
 if note=='warm':q+=cut('M38 13L45 6 54 12 51 24 45 20 38 23Z',METAL)
 if note=='clear':q+=cut('M51 5Q49 12 43 17Q38 24 46 25Q55 26 54 16Z',LIGHT)
 return pal,q
# Curio inventory is distinct from the market card minigame: these are not substitute cards.
def curio(k):
 if k=='bronze_mirror':return 'gold',stalk('M18 52L25 42')+ell(34,27,18,19,METAL)+ell(34,27,14,14,BODY)+ln('M24 31Q30 23 44 22',LIGHT,3)
 if k=='sword_rubbing':return 'smoke',sig('M10 15L46 9 54 44 18 55 11 48Z',cut('M21 42L26 31 25 27 30 28 40 16 37 28 31 33 34 34 28 35Z',INK),ln('M17 48L44 40',METAL,2))
 if k=='ward_plate':return 'steel',sig('M9 17L30 11 48 16 55 30 45 34 46 42 32 51 25 46 15 47 12 34Z',ln('M16 22L29 30 44 21M17 33L27 39 40 33',LIGHT,3))
 if k=='dragon_tooth':return 'pearl',sig('M11 16L20 12 29 15 39 10 48 16Q54 38 23 55Q29 38 22 30Q17 23 11 16Z',cut('M18 18L46 15 44 23 24 24Z',METAL),mark('M36 29Q38 40 30 46'))
 if k=='altar_censer':return 'gold',cut('M13 34L8 28Q3 21 9 18Q14 17 17 25L21 27Q32 22 45 26L50 19Q56 16 58 22L53 32 49 35Q47 44 40 48L43 55 35 54 32 49 27 50 22 55 15 54 21 46Q14 43 13 34Z')+ell(32,30,15,5,METAL)+stalk('M26 24Q20 17 24 11M36 22Q42 15 36 8')
 if k=='hero_tassel':return 'fire',circ(39,15,6,METAL)+cut('M36 20L44 23Q37 33 40 41L45 49 38 46 34 35 35 53 31 50 28 39 24 52 18 56 22 39 11 48Q13 40 23 32Z')+ln('M31 25L39 29',METAL,3)
 if k=='duel_jade':return 'teal',stalk('M20 19Q19 7 28 7L36 12')+cut('M16 22Q20 10 33 17Q43 12 50 23Q57 36 44 46L34 54 20 50 13 37ZM27 27Q25 37 34 37Q41 34 37 28Z')+mark('M20 29Q16 41 28 46')
 if k=='arena_banner':return 'rose',stalk('M11 57L22 8')+cut('M22 12Q34 19 52 12L48 24 55 28 44 37 38 34 32 41 30 36 17 33Z')+cut('M26 21L37 22 31 27 24 27Z',METAL)
 if k=='last_challenger':return 'amber',cut('M10 23L38 15 47 42 25 54 16 51Z')+ln('M20 33L27 28 25 37 33 32',INK,2.6)+cut('M32 32L51 8 56 11 38 35 30 40Z',METAL)
 if k=='merchant_weights':return 'gold',cut('M17 28Q24 24 34 26Q44 25 48 29L54 47Q35 58 11 46Z')+cut('M23 25Q17 12 29 10Q42 7 42 20L38 27 32 26Q38 19 33 16Q26 14 29 24Z',METAL)+ln('M19 41Q34 47 47 40',LIGHT,2)
 if k=='jade_calculator':return 'moss',sig('M6 23L46 9 57 38 17 54ZM12 25L21 47 51 36 43 15Z',ln('M17 24L25 43M26 20L34 40M35 17L43 36',METAL,2.8),berries([(21,32,3.5),(30,26,3.5),(33,34,3),(40,26,3.5)]))
 if k=='old_vault_key':return 'gold',sig('M7 49L31 29Q26 16 38 10Q49 5 55 15Q60 27 48 32Q43 34 38 33L29 42 32 46 27 50 23 45 15 54Z M38 17L36 22 41 27 48 25 50 19 45 15Z',mark('M14 49L32 32'))
 if k=='vein_globe':return 'moss',circ(31,32,23)+ln('M10 32Q20 37 24 28Q27 18 36 23Q43 28 51 21M19 47Q26 37 35 38Q42 41 47 34',METAL,2.7)+mark('M21 18Q28 13 35 14')
 if k=='incense_tablet':return 'amber',sig('M14 46L17 19 30 7 43 15 47 44 52 49 51 55 11 55 10 50Z',ln('M22 42L23 22 30 15 39 21 40 41Z',LIGHT,2),mark('M24 46L39 45'))
 if k=='sect_compass':return 'teal',sig('M4 34L22 16 42 10 59 26 51 44 27 53 10 47Z',ell(32,32,15,12,METAL),cut('M19 40L29 28 46 20 35 35Z',BODY))
 if k=='ancestral_focus':return 'gold',sig('M7 38L39 28 56 36 57 46 25 56 7 48Z',cut('M18 34Q16 27 28 24L26 17 32 10 35 21 41 14 46 17 40 25 44 29Z',METAL),ln('M11 42L26 47 53 39',LIGHT,2))
 if k=='traveler_ink':return 'smoke',sig('M9 31L34 13 50 16 54 35 30 52 13 48Z',ell(33,32,13,7,INK),ln('M16 37L21 37M26 20L38 17',LIGHT,2.4))
 if k=='caravan_jade':return 'teal',sig('M11 26Q20 12 38 13L47 20 48 29 56 32Q49 48 33 52L17 49 9 39ZM19 27Q23 25 24 30Q22 33 19 31Z',ln('M21 44Q28 36 38 39L45 33',LIGHT,2.4))
 if k=='astral_chart':return 'steel',sig('M8 22L21 12 32 16 45 9 55 42 43 51 31 46 20 55Z',ln('M23 17L31 44M36 18L42 43',INK,1.6),ln('M14 29L25 32 31 25 42 30 47 23',LIGHT,2),berries([(16,29,2),(30,25,2),(42,30,2)]))
 if k=='distant_bell':return 'gold',cut('M11 46Q17 34 16 26Q16 16 26 13Q26 7 32 7Q38 7 38 13Q47 14 47 25Q47 36 55 43L54 48 12 52Z')+ell(33,48,19,4,METAL)+circ(33,52,4,METAL)+mark('M21 32L44 29')
 if k=='seed_amber':return 'amber',sig('M9 36L14 22 30 12 47 16 55 28 50 44 33 54 18 50Z',group(ell(0,0,6,11,METAL), 'translate(32 32) rotate(27)'),mark('M17 34L22 25 28 22'))
 if k=='living_root':return 'moss',cut('M10 47Q15 36 26 35L30 25 26 16 33 20 42 8 39 22 52 18 46 26 37 29 34 38 48 35 56 40 48 41 43 39 35 45 26 43 19 53 13 55 17 45Z')+leaf(39,22,42,.46)
 if k=='moon_leaf':return 'pearl',leaf(23,52,24,1.65,'saw')+stalk('M17 57L28 44')+mark('M27 42L38 34M30 33L28 26')
 if k=='pill_ladle':return 'steel',ln('M28 40L49 10',METAL,5)+ell(22,43,13,9,BODY)+ell(22,41,9,4,METAL)+mark('M38 26L48 12')
 if k=='red_elixir':return 'rose',cut('M8 39Q11 28 23 24L26 15 38 12 43 19 41 25Q52 26 54 35L47 44 48 50 35 49 24 53 20 47 12 48Z')+ell(31,35,12,9,METAL)+ln('M25 36L31 30 37 34 32 39Z',INK,2)
 if k=='furnace_gasket':
  q=ell(32,34,25,16,BODY)
  for a in range(6):
   t=a*math.pi/3;q+=ell(round(32+14*math.cos(t),1),round(34+8*math.sin(t),1),2.6,2.1,INK)
  return 'amber',q+ell(32,34,3,2.5,INK)+cut('M25 20Q23 8 34 8Q46 8 42 18L36 19Q39 13 34 13Q29 14 31 19Z',METAL)
 if k=='abyss_ice':return 'water',sig('M5 46L15 25 20 30 29 7 38 10 42 25 51 18 58 37 47 46 27 54Z',cut('M15 18L26 29 33 8 38 25 55 35 30 34 24 55 26 29Z',LIGHT,'none'),mark('M12 40L16 28'))
 if k=='void_blackstone':return 'smoke',sig('M5 45L12 37 12 28 27 19 45 21 48 26 54 28 57 40 47 48 24 51Z',cut('M15 30L32 25 43 23 45 30 33 38Z',METAL,'none'),ln('M20 44L33 39',LIGHT,2))
 if k=='star_fragment':return 'pearl',cut('M8 36L19 24 31 28 23 42Z')+cut('M29 43L37 25 49 20 52 34 40 48Z',METAL)+berries([(21,50,3.5),(16,16,3),(51,45,3),(33,12,2.6)])
 if k=='celestial_anchor':return 'steel',circ(37,13,6,METAL)+stalk('M36 19L27 47')+cut('M6 32L18 36 14 39Q17 45 26 45L31 38 33 45Q44 44 49 34L43 33 56 24 55 40 52 38Q46 50 31 52L26 59 22 52Q10 51 7 41Z')+ln('M23 28L45 31',METAL,3)
 raise KeyError(k)
def run():
 made=set()
 for item in ROWS:
  k,i=item['kind'],item['id']
  f={'herb':plant,'seed':seed,'star-core':core,'spirit-fire':flame,'resource':sign,'curio':curio}.get(k)
  if k=='pill': f=lambda _i: pill(item)
  if k=='relic' and i in ('relic_silk_sword','relic_thunder_box','relic_tianji_sword','relic_jiuxiao_spear'):f=sword
  if f:
   write(k+'--'+i,f,i);made.add(k+'--'+i)
 for i in ('star-core','spirit-fire','scroll','curio'):write('category--'+i,category,i)
 for i in ('bamboo-plain','bamboo-scars','bamboo-return','bamboo-deep','mirror-plain','mirror-return'):write('study--'+i,sword,i)
def write(name,fn,i):
 global TINY
 for TINY in (False,True):
  pal,content=fn(i)
  # Tiny art: optical weight and less internal hatching; identical simple designs share one asset.
  if TINY:
   content=content.replace('stroke-width="1.1"','stroke-width="1.35"')
  parent=OUT/('micro' if TINY else 'regular')
  parent.mkdir(exist_ok=True,parents=True)
  (parent/(name+'.svg')).write_text(svg(content,pal))
if __name__=='__main__':run()

"""Review derivatives only. The supplied generator PNGs are never edited or optimized in place."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import argparse,hashlib,json,math,csv,shutil
ap=argparse.ArgumentParser();ap.add_argument('root',type=Path);ap.add_argument('--refinements',action='store_true');a=ap.parse_args();r=a.root
images=sorted((r/'originals').glob('*.png'));assert len(images)==4
if a.refinements: images[1:3]=[r/'refinements'/'02-three-thunder-r2.png',r/'refinements'/'03-nine-thunder-r2.png']
out=r/('review-r2' if a.refinements else 'review');out.mkdir(exist_ok=True)
labels=['初生 · 竹本色','取三 · 银线补缀','取九 · 焦节通脉','零取 · 灵木生叶']
if a.refinements:labels[1:3]=['取三 · 三处银环','取九 · 三簇焦棘']
slugs=['young','three','nine','wood'];fontpath='/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
def font(n):
 try:return ImageFont.truetype(fontpath,n,index=2)
 except OSError:return ImageFont.truetype('DejaVuSans.ttf',n)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def lum(c):
 a=[v/255 for v in c[:3]];v=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in a];return sum(x*y for x,y in zip(v,(.2126,.7152,.0722)))
def share_thumb(im,n):
 im=im.copy();im.thumbnail((n,n),Image.Resampling.LANCZOS);sq=Image.new('RGBA',(n,n));sq.alpha_composite(im,((n-im.width)//2,(n-im.height)//2));return sq
bg={'dark':(18,29,33),'light':(239,234,216)}
board=Image.new('RGB',(1440,600),(20,28,31));d=ImageDraw.Draw(board);d.text((28,18),'一柄青竹 · 四种结局',font=font(32),fill='#eadab6');d.text((28,68),'同角度、同等比；九渡是机会，不是升级阶梯。原图无此题签。',font=font(17),fill='#becfc0')
lex=[];small=Image.new('RGB',(1040,860),bg['dark']);p=ImageDraw.Draw(small);p.text((24,15),'原尺寸缩样 · 深浅底',font=font(28),fill='#edddb8')
for i,path in enumerate(images):
 im=Image.open(path);assert im.mode=='RGBA' and max(im.size)>=1024; alpha=im.getchannel('A');mask=alpha.point(lambda a:255 if a>=96 else 0);box=mask.getbbox();assert box
 assert sum(alpha.histogram()[:8])/(im.width*im.height)>.40
 frame=share_thumb(im,340);x=15+i*357
 for top,color in [(123,bg['dark']), (329,bg['light'])]:
  b=Image.new('RGBA',(344,185),color);pic=im.copy();pic.thumbnail((332,182),Image.Resampling.LANCZOS);b.alpha_composite(pic,((344-pic.width)//2,(185-pic.height)//2));board.paste(b.convert('RGB'),(x,top))
 d.text((x+8,526),labels[i],font=font(21),fill='#eddbb5')
 item={'file':str(path.relative_to(r)),'sha':sha(path),'size':im.size,'alpha96_box':box,'fullFrameTransparentShare':round(alpha.histogram()[0]/(im.width*im.height),5),'thumbs':{}}
 startx=135+222*i;p.text((startx,77),labels[i],font=font(16),fill='#e3d4b2')
 for j,n in enumerate([32,48,96]):
  t=share_thumb(im,n);t.save(out/f'{slugs[i]}-{n}.png');darkY=125+j*226;item['thumbs'][n]={}
  for side,(k,bgc) in enumerate(bg.items()):
   y=darkY+side*103
   p.rectangle((20,y,1019,y+98),fill=bgc) if i==0 else None
   fg='#dfd9bf' if k=='dark' else '#3b443e'
   if i==0:p.text((28,y+24),f'{n}px '+('黛' if k=='dark' else '绢'),font=font(17),fill=fg)
   b=Image.new('RGBA',(n,n),bgc);b.alpha_composite(t);small.paste(b.convert('RGB'),(startx+(158-n)//2,y+(98-n)//2))
   b.convert('RGB').save(out/f'{slugs[i]}-{n}-{k}.png')
   c0=lum(bgc);contrast=[(max(c0,lum(c))+.05)/(min(c0,lum(c))+.05) for c in b.getdata()]
   item['thumbs'][n][k]={'pixelsContrast>=1.5':sum(x>=1.5 for x in contrast),'pixelsContrast>=2':sum(x>=2 for x in contrast),'visibleAlpha>=128':sum(v>=128 for v in t.getchannel('A').getdata()),'sha':sha(out/f'{slugs[i]}-{n}-{k}.png')}
 lex.append(item)
board.save(out/'same-angle.png');small.save(out/'native-size-dark-light.png');(out/'metrics.json').write_text(json.dumps(lex,indent=2,ensure_ascii=False)+'\n')
print('4 untouched RGBA; 36 separate size/ground derivatives; two sheets')

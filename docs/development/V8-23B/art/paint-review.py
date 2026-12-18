"""Read-only contact/provenance proof for authorised original PNGs; never edits them. Works after unpacking art ZIP."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
import numpy as np,hashlib,sys,json
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
names=['01-plain-original','09-nine-scorch-matte-original','03-one-thunder-original','06-deep-thunder-matte-original','05-bamboo-mirror-original','11-evergreen-r1','12-ripple-mirror-r1']
if (root/'13-evergreen-r2.png').is_file():names.append('13-evergreen-r2')
if (root/'14-mirror-r2.png').is_file():names.append('14-mirror-r2')
imgs={n:Image.open(root/(n+'.png')).convert('RGBA') for n in names}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def rgba(n):return np.asarray(imgs[n])[:,:,3]
def iou(a,b):return round(float(np.logical_and(a,b).sum()/np.logical_or(a,b).sum()),5)
def composite(im,bg,box):
 x=Image.new('RGB',box,bg);a=ImageOps.contain(im,box,Image.Resampling.LANCZOS);x.paste(a,((box[0]-a.width)//2,(box[1]-a.height)//2),a);return x
stats=[]
for n,im in imgs.items():
 a=rgba(n);m=a>=64; yy,xx=np.where(m);ref='05-bamboo-mirror-original' if 'mirror' in n else '01-plain-original';b=rgba(ref); smallF=np.array(Image.fromarray(m).resize((250,250)))
 stats.append({'file':n+'.png','source':'V8-22B recovered exact original' if n[0]=='0' else 'V8-23B built-in ImageGen direct edit, raw candidate',
  'size':str(im.size),'bytes':(root/(n+'.png')).stat().st_size,'sha256':digest(root/(n+'.png')),
  'alpha0':int((a==0).sum()),'faint1to7':int(((a>0)&(a<8)).sum()),'edges64+':int(m[0].sum()+m[-1].sum()+m[:,0].sum()+m[:,-1].sum()),
  'corners':a[[0,0,-1,-1],[0,-1,0,-1]].tolist(),'solidBBox':[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1],
  'iouAgainstSameTypeBase64':iou(m,b>=64) if a.shape==b.shape else None})
(out/'paint-source.json').write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n')
for bg,code in [('#15201f','ink'),('#eadbbd','paper'),('#393f49','slate')]:
 w,h=360,236;board=Image.new('RGB',(w*3,(h+24)*((len(imgs)+2)//3)),bg);draw=ImageDraw.Draw(board)
 for i,(n,im) in enumerate(imgs.items()):
  x=i%3*w;y=i//3*(h+24);board.paste(composite(im,bg,(w-8,h)),(x+4,y));draw.text((x+8,y+h),n,fill=('#352f28' if code=='paper' else '#dbd1af'))
 board.save(out/('contacts-'+code+'.jpg'),quality=88)
for group,pair in [('bamboo',['09-nine-scorch-matte-original','11-evergreen-r1']+(['13-evergreen-r2'] if '13-evergreen-r2' in imgs else [])),('mirror',['05-bamboo-mirror-original','12-ripple-mirror-r1']+(['14-mirror-r2'] if '14-mirror-r2' in imgs else []))]:
 w=350;board=Image.new('RGB',(w*len(pair),510),'#192521');d=ImageDraw.Draw(board)
 for i,n in enumerate(pair):
  im=imgs[n];crop=(285,475,630,803) if group=='bamboo' else (430,620,940,1020);tile=composite(im.crop(crop),'#192521',(w-6,290));board.paste(tile,(w*i+3,12));d.text((w*i+10,311),n,fill='#ded7bb')
  for q,xx in [(16,5),(24,28),(32,58),(48,100),(96,156)]:
   chip=composite(im,'#192521',(q,q));board.paste(chip,(i*w+xx,340))
 board.save(out/('crops-'+group+'.jpg'),quality=93)
print(json.dumps(stats,ensure_ascii=False))

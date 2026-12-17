"""Read-only alpha/shape measurements of submitted hero originals; Python + Pillow."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageChops

source = Path(sys.argv[1])
images = sorted(source.glob('*-original.png'))
assert images, "place the downloaded detail originals in a directory"
base = Image.open(source / '01-plain-original.png').getchannel('A')
alpha_mask = lambda a: a.point(lambda x: 255 if x >= 128 else 0)
baseline = alpha_mask(base)
output = []
for path in images:
    with Image.open(path) as image:
        assert image.mode == 'RGBA', path
        width, height = image.size
        alpha = image.getchannel('A')
        mask = alpha_mask(alpha)
        ix = None
        if image.size == baseline.size:
            intersection = ImageChops.darker(mask, baseline).histogram()[-1]
            union = ImageChops.lighter(mask, baseline).histogram()[-1]
            ix = round(intersection / union, 6)
        w0,h0,w1,h1 = mask.getbbox()
        hist = alpha.histogram()
        output.append(dict(file=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
             dimensions=[width,height], solidBBox=[w0,h0,w1,h1], margin=[w0,h0,width-w1,height-h1],
             outsideOpacityCorner=[alpha.getpixel((x,y)) for x,y in [(0,0),(width-1,0),(0,height-1),(width-1,height-1)]],
             actualTransparent=hist[0], faintPixelsUnder8=sum(hist[1:8]), partialPixels8to63=sum(hist[8:64]),
             solidMaskSharesWithBamboo=ix))
print(json.dumps(output,ensure_ascii=False,indent=2))

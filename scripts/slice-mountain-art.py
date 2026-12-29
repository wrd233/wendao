"""python3 scripts/slice-mountain-art.py panorama.png buildings.png icons.png
Requires Pillow (WebP) and numpy. Inputs are the original 12g1 sheets.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / 'public/art/mountain'
BUILDINGS = 'market codex cave forge_terrace alchemy clone_cliff sect_hall thunder_altar law_observatory rebirth_gate mist_cloud coffer_vessel'.split()
ICONS = 'mountain world tower cultivation armory world_boss arena school karma'.split()


def panorama(source):
    # Inverse mesh: align the painted terrace centers to the contract.
    src = Image.open(source).convert('RGB')
    assert src.size == (1536, 1024)
    # Each band lists (destination x, destination y, source x, source y).
    bands = [
        [(544,188,530,88), (996,172,1025,87)],
        [(376,388,395,310), (768,364,768,298), (1172,380,1150,310)],
        [(448,596,440,533), (824,620,815,529), (1136,580,1165,531)],
        [(336,812,350,758), (1176,804,1100,764)]
    ]
    def column(x):
        ys, dx, sy = [0], [0], [0]
        for band in bands:
            xx, yy, u, v = np.array(band).T
            ys.append(np.interp(x, xx, yy))
            dx.append(np.interp(x, [0,*xx,1536], [0,*(u-xx),0]))
            sy.append(np.interp(x, xx, v))
        return ys + [1024], dx + [0], sy + [1000]

    # Smooth vertical changes across neighboring mesh columns.
    def points(i):
        x = i * .8
        y = np.arange(0,1281,16) * .8
        ys, dx, sy = column(x)
        return np.stack([x + np.interp(y,ys,dx),np.interp(y,ys,sy)],axis=1)

    grid = np.array([points(i) for i in range(0,1921,16)])
    for axis in (0,1):
        for _ in range(6):
            a = grid.swapaxes(0,axis)
            a[1:-1] = (a[:-2]+2*a[1:-1]+a[2:])/4
    mesh = []
    for i in range(120):
        for j in range(80):
            quad = np.concatenate([grid[i,j],grid[i,j+1],grid[i+1,j+1],grid[i+1,j]])
            mesh.append(((16*i,16*j,16*i+16,16*j+16),tuple(quad)))
    out = src.transform((1920,1280),Image.Transform.MESH,mesh,Image.Resampling.BICUBIC)
    out = out.filter(ImageFilter.GaussianBlur(.55))
    path = ROOT/'panorama.webp'
    for q in range(90,84,-1):
        out.save(path,quality=q,method=6)
        if path.stat().st_size <= 600000:
            break
    print(path.name, q, path.stat().st_size)


def key(cell, name):
    rgb = np.asarray(cell,dtype=np.float32)
    r,g,b = rgb.transpose(2,0,1)
    spill = np.minimum(r,b)-g
    # Suppress magenta while preserving purple lightning and red lanterns.
    tolerance = 65 if name == 'thunder_altar' else 19
    alpha = np.clip((230-spill)/(230-tolerance),0,1)
    alpha[alpha < .23] = 0
    amount = np.maximum(spill-tolerance,0)
    r -= amount
    b -= amount
    rgba = np.dstack([rgb,255*alpha]).clip(0,255).astype('uint8')
    sprite = Image.fromarray(rgba)
    box = sprite.getbbox()
    l,t,right,bottom = box
    assert min(l,t,cell.width-right,cell.height-bottom)>0, (name,box,cell.size)
    return sprite.crop(box)


def sheet(source, buildings):
    src = Image.open(source).convert('RGB')
    if buildings:
        assert src.size == (1448,1086)
        names, cols, rows, size = BUILDINGS, 4, [0,354,714,1086], 512
    else:
        assert src.size == (1254,1254)
        names, cols, rows, size = ICONS, 3, [0,413,795,1254], 256
    for index,name in enumerate(names):
        row,col = divmod(index,cols)
        w = src.width//cols
        sprite = key(src.crop((col*w,rows[row],(col+1)*w,rows[row+1])),name)
        scale = size*.83/max(sprite.size)
        sprite = sprite.resize(tuple(round(n*scale) for n in sprite.size), Image.Resampling.LANCZOS)
        out = Image.new('RGBA',(size,size))
        y = round(.92*size)-sprite.height if buildings else (size-sprite.height)//2
        out.paste(sprite,((size-sprite.width)//2,y))
        folder = 'buildings' if buildings else 'tabs' if index<5 else 'world'
        path = ROOT/folder/(name+'.webp')
        path.parent.mkdir(exist_ok=True)
        out.save(path,quality=94,method=6)
        check = Image.open(path)
        assert check.size == (size,size) and check.mode == 'RGBA'
        a = np.asarray(check)[:,:,3]
        assert not a[[0,-1]].any() and not a[:,[0,-1]].any()
        print(path.name,check.getbbox(),path.stat().st_size)


if __name__ == '__main__':
    landscape,buildings,icons = sys.argv[1:]
    ROOT.mkdir(parents=True,exist_ok=True)
    panorama(landscape)
    sheet(buildings,True)
    sheet(icons,False)

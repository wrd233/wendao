"""成熟版独立候选模型。无游戏代码依赖，不访问正式用户资料。仅用 Python 3.9+ 标准库。"""
import csv
import json
import math
import os
from pathlib import Path
from hashlib import blake2b
from statistics import mean

HERE = Path(__file__).resolve().parent
RESULTS = HERE / 'results'
MS = 1000
H = 3600 * MS
DAY = 24 * H

def to_json(name, obj):
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / (name + '.json')).write_text(
        json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False, allow_nan=False) + '\n',
        encoding='utf8')

def to_csv(name, data, keys=None):
    RESULTS.mkdir(exist_ok=True)
    keys = keys or list(data[0].keys())
    with (RESULTS / (name + '.csv')).open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=keys, lineterminator='\n')
        writer.writeheader()
        writer.writerows(data)

def seedkey(*args):
    """分用途计数，避开内置 hash 受进程种子的影响。"""
    return int.from_bytes(blake2b(json.dumps(args,ensure_ascii=True,separators=(',',':')).encode(),
                                   digest_size=8).digest(), 'little')

def u01(*args):
    return (seedkey(*args) >> 11) / 2**53

def dist(a):
    """只统计成功的样本时同时报告总数，以最近秩取分位。"""
    valid = sorted(v for v in a if v is not None and math.isfinite(v))
    d = dict(n=len(a),k=len(valid))
    if not valid: return d
    d['mean'] = round(mean(valid), 5)
    for p in (0,10,50,90,100):
        d['p'+str(p)] = round(valid[max(0,math.ceil(len(valid)*p/100)-1)],5)
    return d

def ceildiv(n, d):
    assert d>0
    return -(-n // d)

# hours in real time by original realmIndex. Keep realmSubStage separately.
REALMS = ('炼气初','炼气圆满','筑基初','筑基圆满','金丹','元婴','化神','化神圆满','炼虚','合体','大乘','真仙')
P_HOURS = (24,24,36,36,48,72,96,96,120,144,168,168)

def work4(t, cap):
    """自实际参与经过 t，四分之一毫秒为单位的累计可用工时。上限改变时从改变刻分段取差。"""
    assert t>=0 and cap>0
    return 4*min(t,cap) + 2*max(0,min(t-cap,2*cap)) + max(0,min(t-3*cap,4*cap))

def decay4(t, cap):
    """当前工时率×4和下一切换点。"""
    for limit,f in ((cap,4),(3*cap,2),(7*cap,1)):
        if t<limit: return f,limit
    return 0,10**30


# 底价、倍率百分数、格数、单阶封顶
DESTINY={'引灵':(5,180,10,32),'剑魂':(6,185,10,36),'紫府':(5,175,8,30),'纳岁':(68,175,3,78),'祖庭薪火':(90,170,5,90)}
def fruit_price(key,i,new=True):
    b,g,n,cap=DESTINY[key]
    assert 0<=i<n
    cost=b*g**i//100**i
    return min(cost,cap) if new else cost

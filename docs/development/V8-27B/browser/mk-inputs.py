"""Assemble controlled reproduction inputs from the independently generated V8-27B engine ledgers. Never opens a real save."""
import argparse, json
from pathlib import Path
P=argparse.ArgumentParser();P.add_argument('evidence',type=Path);P.add_argument('output',type=Path);a=P.parse_args();r=a.evidence
out=a.output;assert out.is_absolute() and not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text())
for_runs={}
for name,folder,stem in [('field-gourd','atlas-main','venom_gourd-2'),('frontier-robe','atlas-natural-robe','jiuxiao_armor-1')]:
 d=r/folder;p=read(d/(stem+'-proof.json')); w=p['best']; for_runs[name]={'paid':(d/(stem+'.v21.json')).read_text().strip(),'counterfactual':(d/(stem+'-ablated.v21.json')).read_text().strip(),'id':w['id'],'source':w['source'],'aspect':w['facet'],'floor':w['floor'],'plan':w['plan'],'tape':w['tape'],'positive':[p['accepted']['result'][k] for k in ('won','ticks')], 'negative':[w['ablated']['outcome']=='won',w['ablated']['ticks']], 'expectedFacts':[w['row']['release'],w['row']['cost'],w['row']['hits'],w['row']['actualDamage']]}
(out/'field-input.json').write_text(json.dumps(for_runs,separators=(',',':'),ensure_ascii=False)+'\n')
d=r/'first-r2';f=read(d/'frontier-and-forge.json');w=read(Path(__file__).resolve().parent.parent/'first'/'mirror-cases.json');m={'ids':f['idByRoute'],'beforePayment':f['frontier31'],'common':(d/'paid-common.v21.json').read_text().strip(),'witness':w};(out/'mirror-input.json').write_text(json.dumps(m,separators=(',',':'),ensure_ascii=False)+'\n')

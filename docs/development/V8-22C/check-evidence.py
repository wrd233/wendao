"""Check an extracted evidence directory, independent of the game build."""
from pathlib import Path
from hashlib import sha256
import json, re, sys
root=Path(sys.argv[1])
def read(path):
    return json.loads((root/path).read_text())
for line in (root/'SHA256SUMS').read_text().splitlines():
    expected,path=line.split('  ',1)
    assert sha256((root/path).read_bytes()).hexdigest()==expected,path
for href in re.findall(r'(?:href|src)="([^"]+)"',(root/'index.html').read_text()):
    assert href.startswith('#') or (root/href).is_file(),href
for lane,count in [('quest-before',10),('quest-first',28),('quest-final',26),('fixed',2),('quest-extra',2)]:
    r=read(lane+'/summary.json')
    assert r['complete'] and not r['errors'] and len(r['profiles'])==count,lane
    for file in (root/lane).glob('*/actions.json'):
        s=json.loads(file.read_text())
        assert s['ok'] and not s['uncaught'] and not s['failedAssets']
        for shot in s['shots']:
            assert sha256((file.parent/shot['file']).read_bytes()).hexdigest()==shot['sha256'],file
        if lane in ('quest-first','quest-before'):
            other=root/'quest-final'/file.parent.name/'actions.json'
            if not other.is_file():other=root/'fixed'/file.parent.name/'actions.json'
            assert s['input']==json.loads(other.read_text())['input'],file
stamps=set()
for folder in ('beforeB','arena-runs','tower-one','items-final','power-rich','power-eco','power-still'):
    file,=list((root/folder).glob('*/run.json'))
    run=json.loads(file.read_text())
    assert run['complete'] and not run['errors'],file
    if folder.startswith('power-') or folder=='items-final':
        stamps.add(run['productionTree']['sha256'])
    for profile in run['profiles']:
        assert profile['pass']
        for shot in profile['shots']:
            assert sha256((file.parent/shot['name']).read_bytes()).hexdigest()==shot['sha256']
            if folder=='items-final' or folder.startswith('power-'):
                assert [shot['width'],shot['height']]==shot['root']
assert len(stamps)==1
assert read('power.log')['pass']
help_rows=read('help-final/report.json')
assert len(help_rows)==30
for row in help_rows:
    assert row['ok'] and row['focus']=='scene-info-btn'
    if row['id']!='prestige':
        assert row['anchor']['focus'] and row['anchor']['count']==0
cold=read('cold.log')
assert cold['final']['totals'][0]<=cold['baseline']['totals'][0]
assert read('coldA.json')['rawPass'] and read('coldA.json')['chunkPass']
print('Verified checksums, links, A routes, B pictures, power, focus and cold closure.')

"""Record the actual offline Chromium trace viewer (not the production game). Requires Chromium, ffmpeg and Playwright."""
from __future__ import annotations
import argparse, base64, json, os, pathlib, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument("directory",type=pathlib.Path);args=ap.parse_args()
root=args.directory.resolve();entry=root/'回放.html';assert entry.is_file()
dest=root/'recordings';dest.mkdir(exist_ok=True);result=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium') or None,args=['--disable-dev-shm-usage'])
    try:
        for label,w,h,touch in [('desktop',1280,800,False),('phone',390,844,True)]:
            context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=touch,has_touch=touch,offline=True)
            page=context.new_page();page.goto(entry.as_uri());page.get_by_role('heading',name='旧敌照影').wait_for()
            meta=[];actions=[]
            with tempfile.TemporaryDirectory() as tmp:
                temp=pathlib.Path(tmp);client=context.new_cdp_session(page)
                def receive(f):
                    i=len(meta);meta.append(float(f['metadata']['timestamp']))
                    (temp/f'{i:04}.jpg').write_bytes(base64.b64decode(f['data']))
                    client.send('Page.screencastFrameAck',{'sessionId':f['sessionId']})
                client.on('Page.screencastFrame',receive)
                client.send('Page.startScreencast',{'format':'jpeg','quality':78,'maxWidth':w,'maxHeight':h,'everyNthFrame':1})
                for key in ['rapid','charged','thread','timber']:
                    element=page.locator('#take-'+key);(element.tap() if touch else element.click())
                    button=page.locator('#play');(button.tap() if touch else button.click())
                    page.wait_for_timeout(950);(button.tap() if touch else button.click())
                    actions.append({'case':key,'observed':page.evaluate('window.audit.state()')})
                page.wait_for_timeout(110);client.send('Page.stopScreencast');client.detach()
                assert len(meta)>=28 and meta[-1]>meta[0]+3
                lines=['ffconcat version 1.0']
                for i,t in enumerate(meta):
                    lines+=['file '+f'{i:04}.jpg','duration '+str(max(.001,meta[i+1]-t) if i+1<len(meta) else .1)]
                lines+=['file '+f'{len(meta)-1:04}.jpg']
                (temp/'seq.ffconcat').write_text('\n'.join(lines)+'\n');mp4=dest/(label+'-实验回放.mp4')
                subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(temp/'seq.ffconcat'),
                                '-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','fast','-crf','20','-movflags','+faststart',str(mp4)],check=True)
                stream=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(mp4)]))
                s=stream['streams'][0];assert len(stream['streams'])==1 and s['codec_name']=='h264' and s['width']==w and s['height']==h and 3.5<float(stream['format']['duration'])<30
                result.append({'viewport':[w,h],'device':label,'chromium':browser.version,'purpose':'offline laboratory viewer; no product UI or staged combat data',
                               'physicalFramesRecorded':len(meta),'firstToLastSec':meta[-1]-meta[0],'decodableVideoSec':float(stream['format']['duration']),
                               'interval':'Chrome Page.startScreencast timestamps; 24fps output holds original spacing','file':mp4.name,'actions':actions})
            context.close()
    finally: browser.close()
(dest/'capture.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(result)

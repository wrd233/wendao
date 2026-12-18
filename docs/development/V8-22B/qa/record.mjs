// Optional CDP screencast of actual rendered Chromium pixels (no reenactment).
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const exec=promisify(execFile);
export async function recordScene(context,page,out,phone){
  const scope=await mkdtemp(join(tmpdir(),'wendao-screencast-'));
  const cdp=await context.newCDPSession(page),frames=[],jobs=[];
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    if(frames.length>=850)return;
    const name=String(frames.length).padStart(5,'0')+'.jpg';
    frames.push({name,t:metadata.timestamp??Date.now()/1000});
    jobs.push(writeFile(join(scope,name),Buffer.from(data,'base64')));
  });
  try {
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:68,maxWidth:phone?390:900,maxHeight:phone?844:600,everyNthFrame:4});
  } catch(e) {
    await cdp.detach();await rm(scope,{force:true,recursive:true});throw e;
  }
  return async () => {
    try{
      await cdp.send('Page.stopScreencast');
      await Promise.all(jobs);
      if(frames.length<2)throw Error('CDP screencast did not receive visible frames');
      const list=frames.map(({name,t},i)=>`file '${name}'\nduration ${Math.max(.018,Math.min(2.75,(frames[i+1]?.t??t+.1)-t)).toFixed(5)}`).join('\n')+`\nfile '${frames.at(-1).name}'\n`;
      await writeFile(join(scope,'frames.txt'),list);
      await exec(process.env.FFMPEG||'ffmpeg',['-nostdin','-loglevel','error','-f','concat','-safe','1','-i','frames.txt',
        '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-r','24','-c:v','libx264','-threads','2','-preset','veryfast','-crf','27',
        '-pix_fmt','yuv420p','-movflags','+faststart',out],{cwd:scope,timeout:60_000});
      return {file:'real-play.mp4',frames:frames.length,first:frames[0].t,last:frames.at(-1).t,cap:850};
    }finally{
      await cdp.detach().catch(()=>{});await rm(scope,{force:true,recursive:true});
    }
  };
}

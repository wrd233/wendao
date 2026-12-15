import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

// Optional human-readable companion to the exact JSON tape. Capture just the
// visible browser replay AFTER the benchmark. CDP delivers variable-rate JPEGs;
// keep the last frame on screen until its successor's timestamp at 24 fps.
export async function captureReplay(page, log, out, play) {
  if (process.env.G18_VIDEO !== '1') return play()
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  const { width, height } = log.settings.viewport
  const file = width + '-replay.mp4'
  const path = join(out, file)
  cdp.on('Page.screencastFrame', frame => {
    frames.push({ jpeg: Buffer.from(frame.data, 'base64'), at: frame.metadata.timestamp })
    cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {})
  })
  try {
    await cdp.send('Page.startScreencast', {
      format: 'jpeg', quality: 90, maxWidth: width, maxHeight: height, everyNthFrame: 1,
    })
    await play()
    await cdp.send('Page.stopScreencast')
  } finally {
    await cdp.detach()
  }
  assert(frames.length > 15 && frames.every(f => Number.isFinite(f.at)), '无有效浏览器录像')
  frames.sort((a, b) => a.at - b.at)
  const duration = frames.at(-1).at - frames[0].at
  assert(duration > 1 && duration < 60)
  const fps = 24
  const buffer = []
  let k = 0
  for (let i = 0; i <= Math.ceil(fps * duration); i++) {
    while (frames[k + 1] && frames[k + 1].at - frames[0].at <= i / fps) k++
    buffer.push(frames[k].jpeg)
  }
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-n', '-f', 'image2pipe', '-framerate', String(fps),
    '-vcodec', 'mjpeg', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-preset', 'veryfast', '-threads', '2', '-crf', '19', '-movflags', '+faststart', path],
  { input: Buffer.concat(buffer), timeout: 90000 })
  const data = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,nb_frames,duration',
    '-of', 'json', path], { encoding: 'utf8' })
  const [stream] = JSON.parse(data).streams
  assert.equal(stream.codec_name, 'h264')
  assert.equal(Number(stream.nb_frames), buffer.length)
  assert(Math.abs(Number(stream.duration) - duration) < .1)
  log.video = { file, ...stream, fps, sourceFrames: frames.length }
}

import type { CloudPayload, CloudRecord, CloudSummary } from './protocol'

// The vocabulary is public. Each line pairs a family of images with words
// for light, season or colour. Keep issued words valid across future releases.
const images = [
  ['青白紫碧丹金银玉玄赤素苍翠红蓝墨黛朱黑黄流飞幽灵寒清远暮晚晨秋春夏冬朝夜残初新古长孤明静深浅淡微疏轻凝浮落漫归澄冷暖暗晴星雪月山海云江天临含听问寻观望映照',
   '霜露霞雪雨风云烟雾月星光影虹雷电晖阳夜灯火香泉潭波潮江河湖海溪谷山峰林松竹梅柳荷花莲叶草藤枝岩石玉湖舟帆桥岸洲城阁亭楼台塔钟笛琴歌鹤龙凤鹿雁鱼鸟羽阵剑扇珠镜扉门'],
  ['踏听枕看望寻问拂过访吟迎揽采携乘倚临渡看追随逐伴落归停泊泛观弄画照醉寄入梦凝护种栖藏',
   '松雪风花月云雨竹泉水山星海江荷梅琴霜露溪茶鹤潮霞舟柳光石雁春秋灯剑影曲波峰涛雷钟'],
] as const

export const SEAL_WORDS = Object.freeze([...new Set([
  ...'扶摇 逍遥 昆仑 蓬莱 方寸 忘川 知秋 若水 上善 听松 青霜 寒潭 白露 孤灯 问剑 落霞 疏竹 明月 枕云 踏雪 太初 无尘 静心 随缘 归元 凌波 破晓 长生 不染 惊鸿 天涯 晨曦 水墨 阡陌 归途'.split(' '),
  ...images.flatMap(([a, b]) => [...a].flatMap(x => [...b].filter(y => y !== x).map(y => x + y))),
])])
const vocabulary = new Set(SEAL_WORDS)
const separator = ' · '
const encode = (value: string) => new TextEncoder().encode(value)

export class CloudFailure extends Error {}

export function normalizeSeal(input: string): string {
  const cleaned = input.normalize('NFKC').replace(/[\s·•・，,。、./|:;‐‑‒–—−﹣-]+/gu, '')
  const words = cleaned.match(/[\u4e00-\u9fff]{2}/gu)
  if (cleaned.length !== 8 || words?.length !== 4 || !words.every(w => vocabulary.has(w))) {
    throw new CloudFailure('请核对道印，四词各两字。')
  }
  return words.join(separator)
}

export function generateSeal(): string {
  if (!globalThis.crypto?.subtle) throw new CloudFailure('此处暂不能结印，请从安全山门入山。')
  const n = SEAL_WORDS.length
  const limit = 65536 - 65536 % n
  const words = []
  const sample = new Uint16Array(1)
  while (words.length < 4) {
    crypto.getRandomValues(sample)
    if (sample[0] < limit) words.push(SEAL_WORDS[sample[0] % n])
  }
  return words.join(separator)
}

const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
export async function deriveSeal(input: string) {
  if (!globalThis.crypto?.subtle) throw new CloudFailure('此处暂不能解印，请从安全山门入山。')
  const subtle = crypto.subtle
  const seed = await subtle.importKey('raw', encode(normalizeSeal(input)), 'PBKDF2', false, ['deriveBits'])
  // Deterministic lookup requires a stable domain salt. A stolen database
  // still permits costly offline guesses; this is not 256 bits of entropy.
  const bytes = new Uint8Array(await subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000,
    salt: encode('wendao:cloud:seal:v1'),
  }, seed, 256))
  const root = await subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits', 'deriveKey'])
  bytes.fill(0)
  const subkey = (purpose: string) => ({
    name: 'HKDF', hash: 'SHA-256', salt: encode('wendao:cloud:keys:v1'), info: encode(purpose),
  })
  const proof = hex(await subtle.deriveBits(subkey('request-proof'), root, 256))
  const sealKey = hex(await subtle.digest('SHA-256', encode(proof)))
  const cipherKey = await subtle.deriveKey(subkey('save-encryption'), root,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  return { sealKey, proof, cipherKey }
}
type Keys = Awaited<ReturnType<typeof deriveSeal>>

function base64(bytes: Uint8Array) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(out)
}
const decode = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0))

// The server supplies updatedAt. Authenticate all other displayed fields,
// the destination and the revision independently of JSON key order.
function aad(key: string, rev: number, s: CloudSummary) {
  return encode(JSON.stringify(['wendao:cloud:v1', key, rev, s.realmName,
    s.lifeNumber, s.bestWave, s.deviceLabel, s.hasMeridianJournal]))
}
export async function encryptSave(keys: Keys, rev: number, summary: CloudSummary, plain: string): Promise<CloudPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const bytes = await crypto.subtle.encrypt({
    name: 'AES-GCM', iv, additionalData: aad(keys.sealKey, rev, summary),
  }, keys.cipherKey, encode(plain))
  return { summary, iv: base64(iv), ciphertext: base64(new Uint8Array(bytes)) }
}
export async function decryptSave(keys: Keys, record: CloudRecord) {
  try {
    const bytes = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: decode(record.iv), additionalData: aad(keys.sealKey, record.rev, record.summary),
    }, keys.cipherKey, decode(record.ciphertext))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new CloudFailure('道印不合或卷中文字有损，本机原卷未动。')
  }
}

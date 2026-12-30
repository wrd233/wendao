import { describe, expect, it, vi } from 'vitest'
import { decryptSave, deriveSeal, encryptSave, generateSeal, normalizeSeal, SEAL_WORDS } from './seal'

const token = '青霜 · 寒潭 · 听松 · 白露'
const summary = { realmName: '筑基初期', lifeNumber: 2, bestWave: 45, deviceLabel: '案头卷', hasMeridianJournal: true }

describe('四词道印，仅在本机解卷', () => {
  it('词库唯一，每个双字均可再认，宽松分隔与连写不改变顺序', () => {
    expect(new Set(SEAL_WORDS).size).toBe(SEAL_WORDS.length)
    expect(SEAL_WORDS.length).toBeGreaterThan(4096)
    expect(SEAL_WORDS.every(word => /^[\u4e00-\u9fff]{2}$/.test(word))).toBe(true)
    for (const sample of [' 青霜 - 寒潭  听松－白露 ', '青霜、寒潭，听松。白露', '青霜寒潭听松白露', '青霜・寒潭·听松•白露']) {
      expect(normalizeSeal(sample)).toBe(token)
    }
    for (const input of ['', '青霜寒潭听松', '青霜寒潭听松白露月', '青霜寒潭x听松白露', '青霜寒潭听松白露\u200d', '甲甲乙乙丙丙丁丁']) {
      expect(() => normalizeSeal(input)).toThrow()
    }
  })

  it('穷举所有十六位样本的整组区间，每个词准确等频，尾段必须重取', () => {
    let sequence = 0
    const sample = vi.spyOn(crypto, 'getRandomValues').mockImplementation(buffer => {
      if (!(buffer instanceof Uint16Array)) throw Error('unexpected entropy source')
      buffer[0] = sequence++ & 65535
      return buffer
    })
    try {
      const counts = new Map<string, number>()
      const limit = 65536 - 65536 % SEAL_WORDS.length
      const accepted = Math.floor(limit / 4) * 4
      for (let i = 0; i < accepted; i += 4) {
        for (const word of generateSeal().split(' · ')) counts.set(word, (counts.get(word) ?? 0) + 1)
      }
      expect(counts.size).toBe(SEAL_WORDS.length)
      expect([...counts.values()].every(n => n === limit / SEAL_WORDS.length)).toBe(true)
      expect(generateSeal().split(' · ')).toEqual(SEAL_WORDS.slice(0, 4))
      expect(sequence).toBe(65540)
    } finally { sample.mockRestore() }
  })

  it('密钥不可导出，异印、篡改卷文、换题签或旧卷冒充新卷均拒收', async () => {
    const a = await deriveSeal(token)
    const b = await deriveSeal('青霜-寒潭-听松-白露')
    const wrong = await deriveSeal('听松 青霜 寒潭 白露')
    expect(a.sealKey).toMatch(/^[a-f0-9]{64}$/)
    expect(a.proof).not.toBe(a.sealKey)
    expect(a.cipherKey.extractable).toBe(false)
    expect(a.cipherKey.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 })
    expect(b.sealKey).toBe(a.sealKey)
    expect(wrong.sealKey).not.toBe(a.sealKey)
    const text = '此中有真意。'.repeat(8000)
    const first = { ...await encryptSave(a, 3, summary, text), rev: 3, updatedAt: 15999 }
    const next = await encryptSave(a, 3, summary, text)
    expect(first.iv).not.toBe(next.iv)
    expect(first.ciphertext).not.toBe(next.ciphertext)
    expect(await decryptSave(b, first)).toBe(text)
    await expect(decryptSave(wrong, first)).rejects.toThrow()
    await expect(decryptSave(a, { ...first, rev: 4 })).rejects.toThrow()
    await expect(decryptSave(a, { ...first, summary: { ...summary, lifeNumber: 3 } })).rejects.toThrow()
    await expect(decryptSave(a, { ...first, iv: next.iv })).rejects.toThrow()
    await expect(decryptSave(a, { ...first, ciphertext: first.ciphertext.slice(4) })).rejects.toThrow()
  }, 30000)
})

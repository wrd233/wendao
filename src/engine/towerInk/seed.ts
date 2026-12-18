import { K_charCodeAt, K_length } from '../../data/natalCraft/compactKeys';
// model/common.py seedkey(812, floor). BLAKE2b-64 is parameterized for
// eight output bytes, NOT a truncated BLAKE2b-512. Only a single, final
// block of ASCII decimal digits and JSON punctuation is needed (RFC 7693).
const IV = [
  0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
]
const SIGMA = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
  [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
  [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
  [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
  [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
  [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
  [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
  [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
]
const MASK = (1n << 64n) - 1n
const rotate = (n: bigint, by: bigint) => (n >> by) | ((n << (64n - by)) & MASK)

export function placementSeed(floor: number): bigint {
  const input = '[812,' + floor + ']'
  const words = Array<bigint>(16).fill(0n)
  for (let i = 0; i < input[K_length]; i++) {
    words[i >> 3] |= BigInt(input[K_charCodeAt](i)) << BigInt((i % 8) * 8)
  }
  const v = [...IV, ...IV]
  const first = IV[0] ^ 0x01010008n
  v[0] = first
  v[12] ^= BigInt(input[K_length])
  v[14] ^= MASK
  function mix(a: number, b: number, c: number, d: number, x: bigint, y: bigint) {
    v[a] = (v[a] + v[b] + x) & MASK
    v[d] = rotate(v[d] ^ v[a], 32n)
    v[c] = (v[c] + v[d]) & MASK
    v[b] = rotate(v[b] ^ v[c], 24n)
    v[a] = (v[a] + v[b] + y) & MASK
    v[d] = rotate(v[d] ^ v[a], 16n)
    v[c] = (v[c] + v[d]) & MASK
    v[b] = rotate(v[b] ^ v[c], 63n)
  }
  for (let round = 0; round < 12; round++) {
    const s = SIGMA[round % 10]
    for (let i = 0; i < 4; i++) {
      mix(i, i + 4, i + 8, i + 12, words[s[2 * i]], words[s[2 * i + 1]])
    }
    for (let i = 0; i < 4; i++) {
      mix(i, (i + 1) % 4 + 4, (i + 2) % 4 + 8, (i + 3) % 4 + 12,
        words[s[8 + 2 * i]], words[s[9 + 2 * i]])
    }
  }
  // Python interprets the eight digest bytes little-endian: the first word.
  return first ^ v[0] ^ v[8]
}

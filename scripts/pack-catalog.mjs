#!/usr/bin/env node
/**
 * Repack src/data/natalCraft/catalog/{gearDepth,gearSets,relicsAndTechniques,refining}.ts
 * into src/data/natalCraft/catalog/packet.ts and verify 100% lossless rehydration
 * via runtime25.ts.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});

try {
  const gd = await server.ssrLoadModule('/src/data/natalCraft/catalog/gearDepth.ts');
  const gs = await server.ssrLoadModule('/src/data/natalCraft/catalog/gearSets.ts');
  const rt = await server.ssrLoadModule('/src/data/natalCraft/catalog/relicsAndTechniques.ts');
  const rf = await server.ssrLoadModule('/src/data/natalCraft/catalog/refining.ts');

  const root = [
    gd.REFORGE_AFFIXES,
    gd.REFORGE_GRADES,
    gd.NATAL_FORGE_TIERS,
    gd.TECHNIQUE_MASTERY_RANKS,
    gd.CORE_TECHNIQUE_SECRETS,
    gd.GEAR_FOCUS_PATHS,
    gd.TECHNIQUE_COMBOS,
    gs.LEGENDARY_EFFECTS,
    gs.GEAR_SETS,
    rt.THUNDERSTORM,
    rt.CAVE_OVERLOAD,
    rt.LIFE_LEECH,
    rt.VOID_SWORD,
    rt.TECHNIQUES,
    rt.RELICS,
    rf.REFINING_TIERS,
    rf.INSCRIPTIONS,
  ];

  const shapes = [];
  const shapeIndex = new Map();
  const seen = new Map();
  let nextId = 1;

  function encode(value) {
    if (value === undefined) return [-1, 0];
    if (value === null || typeof value !== 'object') return value;
    const prev = seen.get(value);
    if (prev !== undefined) return [-1, prev];
    const id = nextId++;
    seen.set(value, id);
    if (Array.isArray(value)) {
      return [0, ...value.map(encode)];
    }
    const keys = Object.keys(value);
    const sig = JSON.stringify(keys);
    let tag = shapeIndex.get(sig);
    if (tag === undefined) {
      shapes.push(keys);
      tag = shapes.length;
      shapeIndex.set(sig, tag);
    }
    return [tag, ...keys.map((k) => encode(value[k]))];
  }

  const payload = JSON.stringify([shapes, encode(root)]);

  const py = `
import json, sys, zlib
digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_\`{|}~-"
raw = sys.stdin.read().encode("gb18030")
comp = zlib.compressobj(level=9, method=zlib.DEFLATED, wbits=-15)
z = comp.compress(raw) + comp.flush()
b = 0
n = 0
out = []
for byte in z:
    b |= byte << n
    n += 8
    if n > 13:
        v = b & 8191
        if v > 88:
            b >>= 13
            n -= 13
        else:
            v = b & 16383
            b >>= 14
            n -= 14
        out.append(digits[v % 91])
        out.append(digits[v // 91])
if n:
    out.append(digits[b % 91])
    if n > 7 or b > 90:
        out.append(digits[b // 91])
print(json.dumps({"packed": "".join(out), "compressedBytes": len(z), "decodedBytes": len(raw)}))
`;

  const result = JSON.parse(execFileSync('python3', ['-c', py], { input: payload, encoding: 'utf8' }));
  const packetPath = resolve('src/data/natalCraft/catalog/packet.ts');
  const content =
    `// Generated only from editable equipment catalogue masters; data, never executable.\n` +
    `export const packed = ${JSON.stringify(result.packed)};\n` +
    `export const compressedBytes = ${result.compressedBytes};\n` +
    `export const decodedBytes = ${result.decodedBytes};\n`;
  writeFileSync(packetPath, content, 'utf8');

  // Verify round-trip via runtime25.ts
  const { catalogue } = await import(`../src/data/natalCraft/catalog/runtime25.ts?t=${Date.now()}`);
  assert.deepStrictEqual(catalogue, root);
  console.log(`Packed packet.ts cleanly (${result.compressedBytes} compressed / ${result.decodedBytes} decoded bytes) and verified 100% lossless round-trip.`);
} finally {
  await server.close();
}

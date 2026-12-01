export function seededRandom(seed: number): () => number {
  let value = Math.trunc(seed) >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function pickWeighted<T>(items: readonly T[], weight: (item: T) => number, random: () => number): T {
  const weights = items.map(weight);
  let roll = random() * weights.reduce((sum, value) => sum + value, 0);
  for (const [index, value] of weights.entries()) {
    roll -= value;
    if (roll < 0) return items[index];
  }
  return items[items.length - 1];
}

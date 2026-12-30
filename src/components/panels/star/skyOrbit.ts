export function orbit(index: number, count: number, radius: number) {
  const a = index * Math.PI * 2 / count;
  return { x: 50 + Math.sin(a) * radius, y: 50 - Math.cos(a) * radius };
}

export const nearTurn = (from: number, to: number) => from + (((to - from + 180) % 360 + 360) % 360 - 180);
export const turnIndex = (angle: number, count: number) => ((Math.round(-angle * count / 360) % count) + count) % count;

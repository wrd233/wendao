/** Unit space for both paint and collisions. Each gate shares the same
 * winding road and returns to its own breach after a complete circuit. */
export function routePoint(gate: number, progress: number): { x: number; y: number } {
  const t = Math.max(0, Math.min(1, progress))
  const circuit = Math.max(0, Math.min(1, (t - .1) / .77))
  const angle = (gate - 1) * Math.PI / 2 + circuit * 2 * Math.PI
  const wave = .032 * Math.sin(angle * 8) + .017 * Math.sin(angle * 12)
  const radius = 1 + wave + Math.max(0, .1 - t) * 2.4 - Math.max(0, t - .87) * (.29 / .13)
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}

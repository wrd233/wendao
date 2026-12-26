import { describe, expect, it } from 'vitest'
import { VALLEYS } from '../../../data/caveDao/valleys'
import { createDefense, issue } from '../../../engine/caveDao/defense'
import { collision, dragMarks, flagBox, keyTarget, lotusLayout, type Box } from './valleyHands'
import { padSize, project, valleyView } from './valleyView'

describe.each([[390, 844], [1280, 800], [320, 568], [844, 390]])('指尖阵令 %i × %i', (w, h) => {
  const view = valleyView(w, h)
  function visible(b: Box) {
    return b.w >= 44 && b.h >= 44 && Math.min(b.x, w - b.x) >= b.w / 2 && Math.min(b.y, h - b.y) >= b.h / 2
  }

  it('全部地图建塔五瓣与收起印各自可点，不裁边', () => {
    for (const valley of VALLEYS) for (const pad of valley.pads) {
      const flower = lotusLayout(view, project(view, pad), true)
      const size = flower.compact ? 64 : 70
      const buttons = [...flower.spots, { x: flower.x, y: flower.y, w: size, h: size }]
      expect(buttons).toHaveLength(6)
      for (const [i, button] of buttons.entries()) {
        expect(visible(button), valley.name).toBe(true)
        expect(buttons.slice(0, i).some(other => collision(other, button)), valley.name).toBe(false)
      }
    }
  })

  it('每个山口的召令均可点，朱旗不占阵基，凝于山口上方', () => {
    const size = padSize(view)
    for (const valley of VALLEYS) for (const [index, road] of valley.paths.entries()) {
      const flag = flagBox(view, valley, index)
      expect(visible(flag)).toBe(true)
      expect(flag.x - flag.w / 2 + flag.tail).toBeCloseTo(project(view, road[0]).x, 5)
      for (const pad of valley.pads) {
        expect(collision(flag, { ...project(view, pad), w: size, h: size }, 0), valley.name).toBe(false)
      }
    }
  })

  it('满营且本尊贴近集结旗：移旗、英雄、阵基与召令均有独立热区', () => {
    const size = padSize(view)
    for (const valley of VALLEYS) {
      const g = createDefense({ stage: valley.id })
      // Stress only: a full board of camps is not a winning strategy.
      g.qi = 1600
      const pads = valley.pads.map((p, pad) => {
        expect(issue(g, { type: 'build', pad, kind: 'camp' })).toBe(true)
        return { ...project(view, p), w: size, h: size }
      })
      for (const [i, road] of valley.paths.entries()) {
        const flag = flagBox(view, valley, i)
        for (const point of road) {
          g.hero.x = point.x
          g.hero.y = point.y
          const used = [...pads, flag]
          const marks = dragMarks(view, g, flag)
          const clear = marks.length === 1 + pads.length && marks.every(({ handle }) => {
            if (!visible(handle) || used.some(b => collision(b, handle, 0))) return false
            used.push(handle)
            return true
          })
          expect(clear, valley.name).toBe(true)
        }
      }
    }
  })
})

it('方向键沿本路前后移动，抵达山门不跳出，岔路可选', () => {
  const first = VALLEYS[0], road = first.paths[0]
  expect(keyTarget(first, road[0], 'ArrowLeft')).toEqual(road[0])
  expect(keyTarget(first, road[0], 'ArrowRight')).not.toEqual(road[0])
  expect(keyTarget(first, road.at(-1)!, 'ArrowRight')).toEqual(road.at(-1))
  const fork = VALLEYS[1]
  expect(keyTarget(fork, fork.paths[0][0], 'ArrowDown')).toEqual(fork.paths[1][0])
  expect(keyTarget(fork, fork.paths[1][0], 'ArrowUp')).toEqual(fork.paths[0][0])
})

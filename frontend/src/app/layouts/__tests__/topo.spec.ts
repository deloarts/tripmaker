import { describe, expect, it } from 'vitest'

import { drawTopo } from '@/app/layouts/topo'

const WIDTH = 480
const HEIGHT = 320

/** The start and end point of every line in some path data. */
function lineEnds(path: string): [number[], number[]][] {
  return path
    .split('M')
    .slice(1)
    .map((line) => {
      const numbers = line.match(/-?\d+(\.\d+)?/g)!.map(Number)
      return [numbers.slice(0, 2), numbers.slice(-2)]
    })
}

const onEdge = ([x, y]: number[]) => x === 0 || x === WIDTH || y === 0 || y === HEIGHT

describe('drawTopo', () => {
  it('draws the same landscape for the same seed and another for a different one', () => {
    expect(drawTopo(1, WIDTH, HEIGHT)).toEqual(drawTopo(1, WIDTH, HEIGHT))
    expect(drawTopo(1, WIDTH, HEIGHT)).not.toEqual(drawTopo(2, WIDTH, HEIGHT))
  })

  it.each([1, 2, 3, 4, 5])('closes every line or runs it to the edge (seed %i)', (seed) => {
    const topo = drawTopo(seed, WIDTH, HEIGHT)
    const lines = [...lineEnds(topo.contours), ...lineEnds(topo.indexContours)]

    expect(lineEnds(topo.indexContours).length).toBeGreaterThan(0)
    for (const [start, end] of lines) {
      const closed = start[0] === end[0] && start[1] === end[1]
      expect(closed || (onEdge(start) && onEdge(end))).toBe(true)
    }
  })
})

/**
 * Draws the contour lines of an invented mountain landscape, the way a
 * topographic map shows one. The terrain comes from a seed, so the same seed
 * always gives the same landscape and nothing has to be downloaded.
 */
export interface Topo {
  /** The thin contour lines, as the path data of an SVG. */
  contours: string
  /** Every fifth line, which maps draw stronger to make heights countable. */
  indexContours: string
}

type Point = [x: number, y: number]
type Noise = (x: number, y: number) => number

// The distance between two height samples, in units of the drawing.
const CELL = 8
const LEVELS = 34
const INDEX_EVERY = 5
// A closed line with fewer points than this is a speck, not a hilltop.
const MIN_POINTS = 10

/** A small seeded random generator (mulberry32), giving numbers from 0 to 1. */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth gradient noise around 0, roughly between -0.7 and 0.7. */
function createNoise(random: () => number): Noise {
  const angles = Array.from({ length: 256 }, () => random() * Math.PI * 2)
  const order = Array.from({ length: 256 }, (_, index) => index)
  for (let index = 255; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[order[index], order[other]] = [order[other]!, order[index]!]
  }
  const slope = (ix: number, iy: number, dx: number, dy: number) => {
    const angle = angles[order[(order[ix & 255]! + iy) & 255]!]!
    return Math.cos(angle) * dx + Math.sin(angle) * dy
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t

  return (x, y) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const dx = x - ix
    const dy = y - iy
    const top = mix(slope(ix, iy, dx, dy), slope(ix + 1, iy, dx - 1, dy), fade(dx))
    const bottom = mix(slope(ix, iy + 1, dx, dy - 1), slope(ix + 1, iy + 1, dx - 1, dy - 1), fade(dx))
    return mix(top, bottom, fade(dy))
  }
}

/** The height at a point: ridges and side valleys on top of broad massifs. */
function createTerrain(random: () => number): Noise {
  const noise = createNoise(random)
  return (px, py) => {
    // Bending the coordinates makes the ridges wind instead of running straight.
    const x = px / 430 + noise(px / 380 + 40, py / 380) * 0.55
    const y = py / 430 + noise(px / 380, py / 380 + 70) * 0.55
    const massif = noise(x * 0.6 + 11, y * 0.6 + 5) + 0.5

    let ridges = 0
    let strength = 0.5
    let scale = 1
    let weight = 1
    for (let octave = 0; octave < 4; octave++) {
      const ridge = (1 - Math.min(1, Math.abs(noise(x * scale + octave * 17, y * scale)) * 1.9)) ** 2 * weight
      ridges += ridge * strength
      // Fine ridges only branch off high ground, so the valley floors stay calm.
      weight = Math.min(1, ridge * 1.4)
      strength *= 0.42
      scale *= 2.1
    }
    return massif * 0.75 + ridges * (0.35 + massif * 0.8)
  }
}

/** Follows one height through the grid and returns its lines, open or closed. */
function traceLevel(heights: Float64Array, columns: number, rows: number, level: number): Point[][] {
  // Every side between two samples has a number: even ones run right, odd ones down.
  const points = new Map<number, Point>()
  const links = new Map<number, number[]>()

  const crossing = (column: number, row: number, down: 0 | 1): number => {
    const from = row * columns + column
    const side = from * 2 + down
    if (!points.has(side)) {
      const start = heights[from]!
      const end = heights[down ? from + columns : from + 1]!
      const share = (level - start) / (end - start)
      points.set(side, down ? [column, row + share] : [column + share, row])
      links.set(side, [])
    }
    return side
  }

  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const at = row * columns + column
      const topLeft = heights[at]! > level
      const topRight = heights[at + 1]! > level
      const bottomLeft = heights[at + columns]! > level
      const bottomRight = heights[at + columns + 1]! > level

      const sides: number[] = []
      if (topLeft !== topRight) sides.push(crossing(column, row, 0))
      if (topRight !== bottomRight) sides.push(crossing(column + 1, row, 1))
      if (bottomLeft !== bottomRight) sides.push(crossing(column, row + 1, 0))
      if (topLeft !== bottomLeft) sides.push(crossing(column, row, 1))

      // On a saddle all four sides are crossed, and neighbours are joined in pairs.
      for (let index = 0; index < sides.length; index += 2) {
        const [a, b] = [sides[index]!, sides[index + 1]!]
        links.get(a)!.push(b)
        links.get(b)!.push(a)
      }
    }
  }

  const seen = new Set<number>()
  const follow = (start: number): Point[] => {
    const line: Point[] = []
    let side: number | undefined = start
    while (side !== undefined) {
      seen.add(side)
      line.push(points.get(side)!)
      side = links.get(side)!.find((next) => !seen.has(next))
    }
    return line
  }

  const lines: Point[][] = []
  // Lines that leave the drawing start at its edge; what is left is closed.
  for (const [side, next] of links) {
    if (next.length === 1 && !seen.has(side)) lines.push(follow(side))
  }
  for (const side of links.keys()) {
    if (seen.has(side)) continue
    const ring = follow(side)
    if (ring.length >= MIN_POINTS) lines.push([...ring, ring[0]!])
  }
  return lines
}

/** Writes a line as path data, rounding its corners into curves. */
function toPath(line: Point[]): string {
  const format = ([x, y]: Point) => `${(x * CELL).toFixed(1)} ${(y * CELL).toFixed(1)}`
  let path = `M${format(line[0]!)}`
  for (let index = 1; index < line.length - 1; index++) {
    const [x, y] = line[index]!
    const [nextX, nextY] = line[index + 1]!
    path += `Q${format([x, y])} ${format([(x + nextX) / 2, (y + nextY) / 2])}`
  }
  return `${path}L${format(line[line.length - 1]!)}`
}

export function drawTopo(seed: number, width: number, height: number): Topo {
  const terrain = createTerrain(randomFrom(seed))
  const columns = Math.ceil(width / CELL) + 1
  const rows = Math.ceil(height / CELL) + 1
  const heights = new Float64Array(columns * rows)
  let lowest = Infinity
  let highest = -Infinity
  for (let index = 0; index < heights.length; index++) {
    const value = terrain((index % columns) * CELL, Math.floor(index / columns) * CELL)
    heights[index] = value
    lowest = Math.min(lowest, value)
    highest = Math.max(highest, value)
  }

  const topo: Topo = { contours: '', indexContours: '' }
  for (let step = 1; step < LEVELS; step++) {
    const level = lowest + ((highest - lowest) * step) / LEVELS
    const path = traceLevel(heights, columns, rows, level).map(toPath).join('')
    if (step % INDEX_EVERY === 0) topo.indexContours += path
    else topo.contours += path
  }
  return topo
}

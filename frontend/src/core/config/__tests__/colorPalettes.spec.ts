import { describe, expect, it } from 'vitest'

import { PRIMARY_COLORS } from '@/core/config/colorPalettes'

const road = PRIMARY_COLORS.find((color) => color.name === 'road')!.palette

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

// WCAG AA asks for 4.5:1 for normal text. The theme pairs these shades: white
// on 500, 600 and 700 (button, hover, pressed) in the light theme, the darkest
// surface shades on 400, 300 and 200 in the dark one.
describe('the default accent', () => {
  it.each(['500', '600', '700'] as const)('carries white text on %s', (shade) => {
    expect(contrast(road[shade], '#ffffff')).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['400', '300', '200'] as const)('carries dark text on %s', (shade) => {
    expect(contrast(road[shade], '#18181b')).toBeGreaterThanOrEqual(4.5)
  })
})

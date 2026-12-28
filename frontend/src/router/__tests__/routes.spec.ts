import { describe, expect, it } from 'vitest'

import { routes } from '@/router'

describe('feature routes', () => {
  it('collects the pages of every feature module', () => {
    const names = routes.map((route) => route.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'login',
        'home',
        'account',
        'admin',
        'legal',
      ]),
    )
  })

  it('keeps the catch-all last', () => {
    expect(routes.at(-1)?.path).toBe('/:pathMatch(.*)*')
  })
})

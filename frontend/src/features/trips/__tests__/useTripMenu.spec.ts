import { describe, expect, it, vi } from 'vitest'

import type { Trip } from '@/features/trips/types'
import { useTripMenu } from '@/features/trips/useTripMenu'

import { stop, trip } from './tripFixtures'
import { withTrip } from './withSetup'

vi.mock('@/features/trips/api/trips')
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn<() => void>() }) }))

const openDialog = vi.fn<(dialog: string) => void>()
const labels = async (opened: Trip) => {
  const menu = await withTrip(opened, () => useTripMenu({ openDialog, openNearby: () => {}, onImported: () => {} }))
  return menu.value.flatMap((entry) => (entry.label ? [String(entry.label)] : []))
}

describe('useTripMenu', () => {
  it('offers an owner everything but leaving a trip of their own', async () => {
    const shown = await labels(trip({ stops: [stop('Oslo')] }))
    expect(shown).toEqual(expect.arrayContaining(['Edit trip', 'Public links', 'Find places nearby', 'Delete trip']))
    expect(shown).not.toContain('Leave trip')
  })

  it('lets a viewer look, export and leave, but change nothing', async () => {
    const members = [{ accepted: true }, { accepted: true }] as never
    const shown = await labels(trip({ role: 'viewer', members }))
    expect(shown).toEqual(expect.arrayContaining(['People', 'Export trip', 'Leave trip']))
    for (const label of ['Edit trip', 'Public links', 'Import places (GPX)', 'Delete trip']) expect(shown).not.toContain(label)
  })

  it('opens the dialog an entry names', async () => {
    const menu = await withTrip(trip(), () => useTripMenu({ openDialog, openNearby: () => {}, onImported: () => {} }))
    const people = menu.value.find((entry) => entry.label === 'People')
    people?.command?.({} as never)
    expect(openDialog).toHaveBeenCalledWith('people')
  })
})

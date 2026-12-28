import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import OpenVue from 'openvue/config'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { item, stop, trip } from '@/features/trips/__tests__/tripFixtures'
import DaysTab from '@/features/trips/components/DaysTab.vue'
import type { Day, ItemEntry } from '@/features/trips/itinerary'

const base = stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' })
const visit = (id: string, day: string, values = {}) =>
  item(id, { stop_id: 'Oslo', start_date: day, place: { ...base.place, name: id }, ...values })
const plan = [visit('Museum', '2027-06-02'), visit('Park', '2027-06-02'), visit('Opera', '2027-06-02')]

let wrapper: VueWrapper
function open(items = plan, selected: string | null = null) {
  wrapper = mount(DaysTab, {
    props: {
      trip: trip({ first_day: '2027-06-01', last_day: '2027-06-03', stops: [base], items }),
      editable: true,
      selected,
    },
    global: { plugins: [i18n, OpenVue, createPinia()], directives: { tooltip: {} } },
  })
}
const button = (label: string) => wrapper.findAll('button').find((b) => b.text() === label)!
const day = (number: number) => wrapper.findAll('section.day')[number - 1]!
const moves = () =>
  (wrapper.emitted('moveEntry') ?? []).map((args) => {
    const [entry, to, index] = args as [ItemEntry, Day, number]
    return [entry.item.id, to.number, index]
  })

/** Lays the cards of a day out below each other, 100 px each, and drags one over the day. */
async function drag(id: string, over: number, clientY: number) {
  const cards = day(over).findAll('[data-entry]')
  cards.forEach((card, index) => {
    vi.spyOn(card.element, 'getBoundingClientRect').mockReturnValue({ top: index * 100, height: 100 } as DOMRect)
  })
  const entry = wrapper.findAll('.entry').find((e) => e.text().includes(id))!
  await entry.get('[draggable]').trigger('dragstart')
  await day(over).trigger('dragover', { clientY })
}

describe('moving entries in the days', () => {
  afterEach(() => wrapper.unmount())

  it('moves the opened card with its buttons, and no further than the day goes', async () => {
    open(plan, 'Park')
    await button('Earlier').trigger('click')
    await button('Later').trigger('click')
    expect(moves()).toEqual([['Park', 2, 0], ['Park', 2, 2]])
    wrapper.unmount()
    open(plan, 'Museum')
    expect(button('Earlier').attributes('disabled')).toBeDefined()
  })

  it('does not offer a position that contradicts the times', () => {
    open([visit('Museum', '2027-06-02', { start_time: '10:00:00' }), visit('Park', '2027-06-02', { start_time: '15:00:00' })], 'Park')
    expect(button('Earlier').attributes('disabled')).toBeDefined()
  })

  it('drops an entry into the gap below the pointer', async () => {
    open()
    await drag('Museum', 2, 260)
    await day(2).trigger('drop')
    expect(moves()).toEqual([['Museum', 2, 2]])
  })

  it('leaves an entry dropped at its own place where it is', async () => {
    open()
    await drag('Park', 2, 160)
    await day(2).trigger('drop')
    expect(moves()).toEqual([])
  })

  it('takes a visit to another day', async () => {
    open()
    await drag('Park', 1, 0)
    await day(1).trigger('drop')
    expect(moves()).toEqual([['Park', 1, 0]])
  })

  it('moves nothing after the drag was given up', async () => {
    open()
    await drag('Museum', 2, 260)
    await wrapper.findAll('[draggable]')[0]!.trigger('dragend')
    await day(2).trigger('drop')
    expect(moves()).toEqual([])
  })

  it('keeps a booking on its day', async () => {
    const flight = item('Flight', { kind: 'transport', start_date: '2027-06-02' })
    open([...plan, flight])
    await drag('Flight', 1, 0)
    await day(1).trigger('drop')
    expect(moves()).toEqual([])
  })
})

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import { i18n } from '@/core/i18n'
import PlannerFrame from '@/features/trips/components/PlannerFrame.vue'

const wide = vi.hoisted(() => ({ value: true }))
vi.mock('@/shared/composables/useWideScreen', () => ({ useWideScreen: () => ref(wide.value) }))

const open = () => mount(PlannerFrame, { global: { plugins: [i18n] }, slots: { panel: 'panel', map: 'map' } })

describe('PlannerFrame', () => {
  beforeEach(() => localStorage.clear())

  it('resizes the panel with the keyboard within its limits and remembers it', async () => {
    wide.value = true
    const wrapper = open()
    const splitter = wrapper.get('[role="separator"]')
    await splitter.trigger('keydown', { key: 'ArrowRight' })
    expect(splitter.attributes('aria-valuenow')).toBe('420')
    for (let i = 0; i < 20; i++) await splitter.trigger('keydown', { key: 'ArrowLeft' })
    expect(splitter.attributes('aria-valuenow')).toBe('300')
    expect(open().get('[role="separator"]').attributes('aria-valuenow')).toBe('300')
  })

  it('moves the sheet of a phone between three heights and gives the map room', async () => {
    wide.value = false
    const wrapper = open()
    const height = () => wrapper.get('.panel').attributes('style')
    expect(height()).toContain('55')
    await wrapper.get('.sheet-handle').trigger('keydown', { key: 'ArrowUp' })
    expect(height()).toContain('94')
    ;(wrapper.vm as unknown as { show: (what: string) => void }).show('map')
    await wrapper.vm.$nextTick()
    expect(height()).toContain('25')
  })
})

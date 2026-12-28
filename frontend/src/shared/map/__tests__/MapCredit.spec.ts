import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import MapCredit from '../MapCredit.vue'

describe('MapCredit', () => {
  it('keeps the links of a credit and drops any other markup', () => {
    const credit = 'Search by <a href="https://example.org">Example</a><img src=x onerror=alert(1)>'
    const wrapper = mount(MapCredit, { props: { credit } })
    expect(wrapper.get('a').attributes('href')).toBe('https://example.org')
    expect(wrapper.text()).toBe('Search by Example')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('shows nothing without a credit', () => {
    expect(mount(MapCredit, { props: { credit: '' } }).find('small').exists()).toBe(false)
  })
})

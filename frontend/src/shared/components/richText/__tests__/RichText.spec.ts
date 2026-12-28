import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import RichText from '@/shared/components/richText/RichText.vue'

describe('RichText', () => {
  it('renders the Markdown subset and escapes HTML', () => {
    const wrapper = mount(RichText, { props: { text: 'Back at **noon**. <img src=x>' } })
    expect(wrapper.get('strong').text()).toBe('noon')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('<img src=x>')
  })
})

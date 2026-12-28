import { mount } from '@vue/test-utils'
import OpenVue from 'openvue/config'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import { i18n, setInstanceName, setLocale } from '@/core/i18n'
import { FALLBACK_LOCALE, LOCALES } from '@/core/i18n/locales'
import { applyOpenVueLocale } from '@/core/i18n/openvueLocale'
import { localeTag } from '@/core/utils/dates'
import { firstWeekday } from '@/core/utils/displayFormats'
import LanguageSelect from '@/shared/components/LanguageSelect.vue'

import { PSEUDO, registerPseudoLocale } from './pseudoLocale'

function mountPicker() {
  return mount(LanguageSelect, {
    props: { modelValue: FALLBACK_LOCALE, inputId: 'language', label: 'Language' },
    global: { plugins: [i18n, OpenVue] },
  })
}

describe('the language registry', () => {
  let unregister: () => void
  beforeEach(() => {
    setActivePinia(createPinia())
    unregister = registerPseudoLocale()
  })
  afterEach(() => unregister())

  it('offers a registered language in the picker, which hides itself with only one', async () => {
    const wrapper = mountPicker()
    expect(wrapper.find('[data-testid="language-select"]').exists()).toBe(true)
    const select = wrapper.findComponent({ name: 'Select' })
    expect(select.props('options')).toHaveLength(LOCALES.length)
    expect(JSON.stringify(select.props('options'))).toContain('Pseudo')

    unregister()
    await nextTick()
    expect(wrapper.find('[data-testid="language-select"]').exists()).toBe(false)
  })

  it('reaches the texts, <html lang>, Intl formats and the week start', async () => {
    expect(document.documentElement.lang).toBe('en-GB')
    setLocale(PSEUDO)
    await nextTick()
    expect(document.documentElement.lang).toBe('de-DE')
    expect(i18n.global.t('common.save')).toBe('[Save]')
    // The features' modules have no file for it, so the fallback's texts show.
    expect(i18n.global.t('home.empty')).toBe('Nothing is planned yet.')
    expect(new Intl.NumberFormat(localeTag(i18n.global.locale.value)).format(1.5)).toBe('1,5')
    expect(firstWeekday()).toBe(6)
  })

  it('gives OpenVue the texts of the language', () => {
    const config: { locale?: Record<string, unknown> } = { locale: { dateFormat: 'yy-mm-dd', aria: {} } }
    applyOpenVueLocale(config, PSEUDO)
    expect(config.locale?.emptyMessage).toBe('[Empty]')
    expect(config.locale?.aria).toEqual({ close: '[Close]' })
    expect(config.locale?.dateFormat).toBe('yy-mm-dd')
  })

  it('falls back for a language the app does not ship', () => {
    setLocale('xx-XX')
    expect(i18n.global.locale.value).toBe(FALLBACK_LOCALE)
  })
})

describe('the instance name in texts', () => {
  it('replaces the default in a linked message, whatever characters it holds', () => {
    setInstanceName('Trips {at} | home')
    expect(i18n.global.t('legal.back')).not.toContain('Trips')
    expect(i18n.global.t('app.name')).toBe('Trips {at} | home')
  })
})

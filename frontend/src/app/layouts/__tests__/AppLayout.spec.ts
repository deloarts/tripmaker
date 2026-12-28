import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import AppLayout from '@/app/layouts/AppLayout.vue'
import { i18n } from '@/core/i18n'

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<p>page</p>' } },
      { path: '/map', component: { template: '<p>map</p>' }, meta: { layout: 'wide' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(AppLayout, {
    global: {
      plugins: [router, i18n],
      stubs: {
        AppHeader: true,
        AppSidebar: true,
        AppBottomNav: true,
        AppMaintenanceBanner: true,
        AppNoticeBanner: true,
        AppNoticeDialog: true,
        AppSystemUserWarningDialog: true,
        LegalLinks: true,
      },
    },
  })
  return { wrapper, router }
}

describe('AppLayout', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('puts a page into the content frame, closed by the legal links', async () => {
    const { wrapper } = await mountAt('/')
    expect(wrapper.get('.page-frame').text()).toContain('page')
    expect(wrapper.findComponent({ name: 'LegalLinks' }).exists()).toBe(true)
  })

  it('gives a wide page the main area without the frame and keeps the navigation', async () => {
    const { wrapper, router } = await mountAt('/map')
    expect(wrapper.find('.page-frame').exists()).toBe(false)
    expect(wrapper.get('main').classes()).toContain('wide')
    expect(wrapper.get('main').text()).toContain('map')
    expect(wrapper.findComponent({ name: 'LegalLinks' }).exists()).toBe(false)
    for (const name of ['AppHeader', 'AppSidebar', 'AppBottomNav']) {
      expect(wrapper.findComponent({ name }).exists()).toBe(true)
    }

    await router.push('/')
    await flushPromises()
    expect(wrapper.find('.page-frame').exists()).toBe(true)
    expect(wrapper.get('main').classes()).not.toContain('wide')
  })
})

/** Runs a composable in a component, where injections and lifecycle hooks work. */
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ConfirmationService from 'openvue/confirmationservice'
import ToastService from 'openvue/toastservice'

import { i18n } from '@/core/i18n'
import { getTrip } from '@/features/trips/api/trips'
import { useTripStore } from '@/features/trips/tripStore'
import type { Trip } from '@/features/trips/types'
import { vi } from 'vitest'

/** Opens the trip and answers what the composable returns. The spec mocks the trips API. */
export async function withTrip<T>(opened: Trip, composable: () => T): Promise<T> {
  setActivePinia(createPinia())
  vi.mocked(getTrip).mockResolvedValue(opened)
  await useTripStore().open(opened.id)
  let result!: T
  mount(
    {
      setup: () => {
        result = composable()
        return () => null
      },
    },
    { global: { plugins: [i18n, OpenVue, ToastService, ConfirmationService] } },
  )
  return result
}

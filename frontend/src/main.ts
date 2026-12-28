import { createApp, watch, watchEffect } from 'vue'
import { createPinia } from 'pinia'
import { registerSW } from 'virtual:pwa-register'

import OpenVue from 'openvue/config'
import ToastService from 'openvue/toastservice'
import ConfirmationService from 'openvue/confirmationservice'
import Tooltip from 'openvue/tooltip'

import { i18n } from '@/core/i18n'
import { applyOpenVueFormats, applyOpenVueLocale } from '@/core/i18n/openvueLocale'
import { defaultThemePreset } from '@/core/config/themePresets'
import { installAppUpdates } from '@/core/pwa/appUpdate'

import App from '@/App.vue'
import router from '@/router'

import '@fontsource/anta'
import '@fontsource-variable/inter'
import '@mdi/font/css/materialdesignicons.css'
import '@/assets/styles/main.scss'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(OpenVue, {
  theme: {
    preset: defaultThemePreset,
    options: { darkModeSelector: '.p-dark' },
  },
  ripple: true,
})
const openvue = app.config.globalProperties.$primevue.config
// OpenVue's own texts follow the UI language.
watch(
  i18n.global.locale,
  (code) => applyOpenVueLocale(openvue, code),
  { immediate: true },
)
// Its date pickers follow the instance's date format and week start, which
// arrive with the public info.
watchEffect(() => applyOpenVueFormats(openvue))
app.use(ToastService)
app.use(ConfirmationService)
app.directive('tooltip', Tooltip)

installAppUpdates(router, registerSW)

app.mount('#app')

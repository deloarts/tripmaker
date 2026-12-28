import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import Components from 'unplugin-vue-components/vite'
import { PrimeVueResolver } from '@openvue/auto-import-resolver'
import { VitePWA } from 'vite-plugin-pwa'

import { DEFAULT_INSTANCE_NAME } from './src/core/config/instance.ts'
import { LOCALES } from './src/core/i18n/locales.ts'

/** The licences of everything the build contains, served as a plain text file. */
const LICENCES = 'third-party-licenses.txt'

/** What Vite's own list leaves out: packages that only add styles or fonts, and the service worker's library. */
const LICENCES_TO_ADD = ['@fontsource-variable/inter', '@fontsource/anta', '@mdi/font', 'maplibre-gl', 'workbox-core']

function licenceOf(name: string): string {
  const folder = new URL(`./node_modules/${name}/`, import.meta.url)
  const { version, license } = JSON.parse(readFileSync(new URL('package.json', folder), 'utf8')) as Record<string, string>
  const file = ['LICENSE', 'LICENSE.txt', 'LICENSE.md'].map((n) => new URL(n, folder)).find((url) => existsSync(url))
  if (!file) throw new Error(`${name} has no licence file`)
  return `\n## ${name} - ${version} (${license})\n\n${readFileSync(file, 'utf8')}`
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    // index.html is shown before the app knows the instance's name and the
    // user's language, so it carries the defaults the app itself falls back to.
    {
      name: 'index-html-defaults',
      transformIndexHtml: (html) =>
        html.replaceAll('%LANG%', LOCALES[0]!.tag).replaceAll('%APP_NAME%', DEFAULT_INSTANCE_NAME),
    },
    // The licences ask for their texts to go along with every copy.
    {
      name: 'more-licences',
      apply: 'build',
      enforce: 'post',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const list = bundle[LICENCES]
          if (list?.type !== 'asset') throw new Error('the list of licences is missing')
          const text = String(list.source)
          list.source = text + LICENCES_TO_ADD.filter((name) => !text.includes(`## ${name} `)).map(licenceOf).join('\n')
        },
      },
    },
    // OpenVue components are imported on use, so a page only ships the
    // components it renders.
    Components({
      resolvers: [PrimeVueResolver()],
      dts: 'src/components.d.ts',
    }),
    // The service worker that makes the site installable as an app and opens
    // it without a round trip. It precaches the app shell only (scripts,
    // styles, fonts, icons and index.html); everything below /api goes to
    // the network, so trips and sessions are never served stale. The
    // manifest comes from the backend (index.html links it), because it
    // carries the instance's name and language. A new release waits until
    // the next navigation in the open app, which then reloads into it
    // (src/core/pwa/appUpdate.ts registers the worker).
    VitePWA({
      manifest: false,
      injectRegister: false,
      registerType: 'prompt',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The browser fetches these font subsets only for text in their
        // scripts, so precaching them would download them for nothing.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,vietnamese}-*.woff2'],
        cleanupOutdatedCaches: true,
        // The icon font is requested with its version as `?v=`, and must be
        // found in the cache all the same.
        ignoreURLParametersMatching: [/^v$/],
        navigateFallback: '/index.html',
        // Paths the backend or nginx answer themselves, which a navigation
        // must reach instead of the cached app shell.
        navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//, /^\/objects\//, /^\/robots\.txt$/, /^\/third-party-licenses\.txt$/, /^\/health$/, /^\/ready$/],
      },
    }),
  ],
  css: {
    preprocessorOptions: {
      // Every SCSS block, global or scoped, sees the breakpoint scale without
      // its own @use. The partial holds variables only, so it adds no CSS.
      scss: { additionalData: `@use '@/assets/styles/breakpoints' as *;\n` },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // npm sets `npm_package_version` from package.json for every `npm run`
  // script, so this is the single source of the running app's version.
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  // The app calls the API on its own port (VITE_API_URL), but OAuth clients
  // follow the URLs the backend derives from DOMAIN, which is this dev
  // server. These paths are passed on, so an MCP client can connect to a
  // local instance through OAuth as it would in production. The whole API is
  // passed on too, so a device on the local network can use the dev server
  // alone when VITE_API_URL is set empty in .env.development.local.
  // The port is fixed: the backend's DOMAIN names this origin for CORS and
  // passkeys, so a silent move to the next free port would break sign-in.
  server: {
    port: 5175,
    strictPort: true,
    proxy: {
      '/.well-known/oauth-': 'http://localhost:3001',
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    license: { fileName: LICENCES },
    // The content security policy loads fonts from the app itself only, so a
    // small one must stay a file instead of moving into the CSS as a data URL.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') || file.endsWith('.woff') ? false : undefined),
    // The entry chunk carries the four OpenVue theme presets a user can
    // switch between at runtime, which puts it past the 500 kB default.
    chunkSizeWarningLimit: 800,
  },
})

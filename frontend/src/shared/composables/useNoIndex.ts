/**
 * Asks search engines not to index the page while it is shown. Every page
 * behind the sign-in is closed by robots.txt already, so this is only for a
 * page that a public link opens.
 */
import { onBeforeUnmount, onMounted } from 'vue'

export function useNoIndex(): void {
  const tag = document.createElement('meta')
  tag.name = 'robots'
  tag.content = 'noindex, nofollow'
  onMounted(() => document.head.appendChild(tag))
  onBeforeUnmount(() => tag.remove())
}

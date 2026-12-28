/**
 * Whether the screen is at least the small breakpoint `$bp-sm` (48rem),
 * where management tables gain their columns and filter row. Below it they
 * fall back to one stacked column.
 */
import { useMediaQuery } from '@vueuse/core'

export function useWideScreen() {
  return useMediaQuery('(min-width: 48rem)')
}

/**
 * Whether the screen is at least the large breakpoint `$bp-lg` (70rem),
 * where a page has room for a
 * second panel beside its content.
 */
export function useLargeScreen() {
  return useMediaQuery('(min-width: 70rem)')
}

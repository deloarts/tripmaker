/**
 * Live connections to the backend's server-sent events. A stream sends
 * `ready` once connected, then `change` whenever something it covers changes.
 * An event only says what changed, so the page refetches; a reconnect (the
 * stream closes every now and then, and networks drop) also refetches,
 * because changes may have been missed in between.
 */
import { onBeforeUnmount, readonly, ref, watch, type Ref } from 'vue'

export interface LiveEventHandlers<Change> {
  /** Something changed. `null` stands for a reconnect or an event that cannot be read, so everything is refetched. */
  onChange: (change: Change | null) => void
  /** Whether the stream is up, for a small indicator. */
  onConnected?: (connected: boolean) => void
}

/** The address of an event stream below the web API, such as `/trips/<id>/events`. */
export function liveEventsUrl(path: string): string {
  return `${import.meta.env.VITE_API_URL ?? ''}/api/v1/web${path}`
}

function parse<Change>(data: string): Change | null {
  try {
    return JSON.parse(data) as Change
  } catch {
    return null
  }
}

/** Opens a stream and returns the function that closes it. Without EventSource support it does nothing. */
export function openLiveEvents<Change>(url: string, handlers: LiveEventHandlers<Change>): () => void {
  if (typeof EventSource === 'undefined') return () => undefined
  const source = new EventSource(url, { withCredentials: true })
  let seenReady = false

  source.addEventListener('ready', () => {
    handlers.onConnected?.(true)
    // A second ready means the browser reconnected.
    if (seenReady) handlers.onChange(null)
    seenReady = true
  })
  source.addEventListener('change', (event: MessageEvent<string>) => {
    handlers.onChange(parse<Change>(event.data))
  })
  source.onerror = () => handlers.onConnected?.(false)

  return () => {
    source.close()
    handlers.onConnected?.(false)
  }
}

/**
 * Keeps a stream open for the address in `url` while the component lives,
 * following it when it changes and pausing while it is null.
 */
export function useLiveEvents<Change>(url: Ref<string | null>, onChange: (change: Change | null) => void) {
  const connected = ref(false)
  let close: (() => void) | null = null

  watch(
    url,
    (value) => {
      close?.()
      close = value
        ? openLiveEvents<Change>(value, { onChange, onConnected: (up) => (connected.value = up) })
        : null
    },
    { immediate: true },
  )
  onBeforeUnmount(() => close?.())

  return { connected: readonly(connected) }
}

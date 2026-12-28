import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'

import { liveEventsUrl, openLiveEvents, useLiveEvents } from '@/core/api/liveEvents'

class FakeEventSource {
  static opened: FakeEventSource[] = []
  closed = false
  onerror: (() => void) | null = null
  private listeners = new Map<string, (event: { data: string }) => void>()

  constructor(
    readonly url: string,
    readonly init: { withCredentials: boolean },
  ) {
    FakeEventSource.opened.push(this)
  }

  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, listener)
  }

  emit(type: string, data = '') {
    this.listeners.get(type)?.({ data })
  }

  close() {
    this.closed = true
  }
}

interface Change {
  type: string
}

beforeEach(() => {
  FakeEventSource.opened = []
  vi.stubGlobal('EventSource', FakeEventSource)
})

describe('openLiveEvents', () => {
  it('ignores the first ready and asks for a refetch after a reconnect', () => {
    const onChange = vi.fn<(change: Change | null) => void>()
    openLiveEvents<Change>('/events', { onChange })
    const [source] = FakeEventSource.opened
    expect(source!.init.withCredentials).toBe(true)
    source!.emit('ready')
    expect(onChange).not.toHaveBeenCalled()
    source!.emit('ready')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('hands over a change, and null for one it cannot read', () => {
    const onChange = vi.fn<(change: Change | null) => void>()
    openLiveEvents<Change>('/events', { onChange })
    const [source] = FakeEventSource.opened
    source!.emit('change', '{"type":"stop_moved"}')
    expect(onChange).toHaveBeenLastCalledWith({ type: 'stop_moved' })
    source!.emit('change', 'not json')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('reports whether the stream is up and closes it', () => {
    const onConnected = vi.fn<(connected: boolean) => void>()
    const close = openLiveEvents('/events', { onChange: () => undefined, onConnected })
    const [source] = FakeEventSource.opened
    source!.emit('ready')
    expect(onConnected).toHaveBeenLastCalledWith(true)
    source!.onerror?.()
    expect(onConnected).toHaveBeenLastCalledWith(false)
    close()
    expect(source!.closed).toBe(true)
  })
})

describe('useLiveEvents', () => {
  it('follows the address and closes with the component', async () => {
    const url = ref<string | null>(liveEventsUrl('/trips/t1/events'))
    const wrapper = mount(
      defineComponent({
        setup: () => useLiveEvents(url, () => undefined),
        template: '<i>{{ connected }}</i>',
      }),
    )
    const first = FakeEventSource.opened[0]!
    expect(first.url).toBe('/api/v1/web/trips/t1/events')
    first.emit('ready')
    await nextTick()
    expect(wrapper.text()).toBe('true')

    url.value = liveEventsUrl('/trips/t2/events')
    await nextTick()
    expect(first.closed).toBe(true)
    expect(FakeEventSource.opened).toHaveLength(2)

    wrapper.unmount()
    expect(FakeEventSource.opened[1]!.closed).toBe(true)
  })
})

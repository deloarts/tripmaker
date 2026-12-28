/** An in-memory stand-in for the browser's cache storage, which jsdom lacks. */
const urlOf = (request: RequestInfo | URL) =>
  new URL(request instanceof Request ? request.url : String(request), 'http://localhost').href

export function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const open = async (name: string) => {
    const entries = stores.get(name) ?? new Map<string, Response>()
    stores.set(name, entries)
    return {
      put: async (request: RequestInfo | URL, response: Response) => void entries.set(urlOf(request), response),
      match: async (request: RequestInfo | URL) => entries.get(urlOf(request))?.clone(),
      delete: async (request: RequestInfo | URL) => entries.delete(urlOf(request)),
      keys: async () => [...entries.keys()].map((url) => new Request(url)),
    }
  }
  return {
    stores,
    storage: {
      open,
      has: async (name: string) => stores.has(name),
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    } as unknown as CacheStorage,
  }
}

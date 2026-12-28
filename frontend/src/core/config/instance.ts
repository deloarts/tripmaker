/**
 * The name shown until the instance's own name has loaded, or when it cannot
 * be read. Every instance can have its own, so nothing else spells it out: components
 * read `usePublicInfoStore().instanceName`, and texts use `@:{'app.name'}`.
 */
export const DEFAULT_INSTANCE_NAME = 'Tripmaker'

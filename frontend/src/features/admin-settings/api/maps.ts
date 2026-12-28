/** The map types and map services of the instance. */
import { webApi, type WebRequestOptions } from '@/core/api/webRequest'

type SourceBody = WebRequestOptions<'/maps/admin/sources', 'post'>['body']
type ServiceBody = WebRequestOptions<'/settings/map-services', 'put'>['body']

export const listMapSources = () => webApi.get('/maps/admin/sources')
export const createMapSource = (body: SourceBody) => webApi.post('/maps/admin/sources', { body })
export const updateMapSource = (source_id: string, body: SourceBody) =>
  webApi.put('/maps/admin/sources/{source_id}', { path: { source_id }, body })
export const deleteMapSource = (source_id: string) =>
  webApi.delete('/maps/admin/sources/{source_id}', { path: { source_id } })
export const orderMapSources = (ids: string[]) => webApi.put('/maps/admin/sources/order', { body: { ids } })

export const getMapServices = () => webApi.get('/settings/map-services')
export const saveMapServices = (body: ServiceBody) => webApi.put('/settings/map-services', { body })
export const testMapServices = () => webApi.post('/maps/admin/test')
export const getMapUsage = () => webApi.get('/maps/admin/usage')

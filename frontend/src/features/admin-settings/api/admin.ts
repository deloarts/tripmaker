/** The admin area's read-out of the backend log. */
import { webApi, type QueryOf } from '@/core/api/webRequest'

export type AdminLogQuery = QueryOf<'/admin/logs'>

export const adminApi = {
  logs: (query: AdminLogQuery) => webApi.get('/admin/logs', { query }),
}

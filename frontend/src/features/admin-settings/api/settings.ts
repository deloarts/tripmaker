/** The admin settings sections, each read and saved as a whole. */
import { webApi, type WebRequestOptions } from '@/core/api/webRequest'

type SaveBody<P extends string> = WebRequestOptions<P, 'put'>['body']

export const getBannerSettings = () => webApi.get('/settings/banner')
export const saveBannerSettings = (body: SaveBody<'/settings/banner'>) => webApi.put('/settings/banner', { body })

export const getFeatureSettings = () => webApi.get('/settings/features')
export const saveFeatureSettings = (body: SaveBody<'/settings/features'>) => webApi.put('/settings/features', { body })

export const getMaintenanceSettings = () => webApi.get('/settings/maintenance')
export const saveMaintenanceSettings = (body: SaveBody<'/settings/maintenance'>) =>
  webApi.put('/settings/maintenance', { body })

export const getPrivacySettings = () => webApi.get('/settings/privacy')
export const savePrivacySettings = (body: SaveBody<'/settings/privacy'>) => webApi.put('/settings/privacy', { body })

export const getRetentionSettings = () => webApi.get('/settings/retention')
export const saveRetentionSettings = (body: SaveBody<'/settings/retention'>) =>
  webApi.put('/settings/retention', { body })

export const getNotificationSettings = () => webApi.get('/settings/notifications')
export const saveNotificationSettings = (body: SaveBody<'/settings/notifications'>) =>
  webApi.put('/settings/notifications', { body })

export const getAgentSettings = () => webApi.get('/settings/agents')
export const saveAgentSettings = (body: SaveBody<'/settings/agents'>) => webApi.put('/settings/agents', { body })

export const getGeneralSettings = () => webApi.get('/settings/general')
export const saveGeneralSettings = (body: SaveBody<'/settings/general'>) => webApi.put('/settings/general', { body })

export const getSecuritySettings = () => webApi.get('/settings/security')
export const saveSecuritySettings = (body: SaveBody<'/settings/security'>) =>
  webApi.put('/settings/security', { body })

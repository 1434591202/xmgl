import { del, get, post, put } from './request'
import type { NotificationItem, PageResult } from '@/types/domain'

export interface NotificationQuery {
  read?: 'read' | 'unread'
  type?: string
  page?: number
  pageSize?: number
}

export interface NotificationPage extends PageResult<NotificationItem> {
  unreadCount: number
}

export interface NotificationRule {
  id: string
  name: string
  resourceTypeId: string
  resourceTypeName: string
  remindDays: number[]
  channels: string[]
  enabled: boolean
  description: string
}

export interface NotificationRulePayload {
  name: string
  resourceTypeId?: string
  remindDays?: number[]
  channels?: string[]
  enabled?: boolean
  description?: string
}

export const notificationApi = {
  list(params: NotificationQuery = {}) {
    return get<NotificationPage>('/notifications', params)
  },
  markRead(id: string) {
    return post<{ id: string; read: boolean }>(`/notifications/${id}/read`)
  },
  markAllRead() {
    return post<{ updated: number }>('/notifications/read-all')
  },
  remove(id: string) {
    return del<{ id: string }>(`/notifications/${id}`)
  },
  rules() {
    return get<NotificationRule[]>('/notification-rules')
  },
  createRule(data: NotificationRulePayload) {
    return post<{ id: string }>('/notification-rules', data)
  },
  updateRule(id: string, data: Partial<NotificationRulePayload>) {
    return put<{ id: string }>(`/notification-rules/${id}`, data)
  },
  removeRule(id: string) {
    return del<{ id: string }>(`/notification-rules/${id}`)
  },
}

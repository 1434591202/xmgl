import { del, get, post, put } from './request'
import type { PageResult, ResourceItem, ResourceTypeOption } from '@/types/domain'

export interface ResourceQuery {
  keyword?: string
  type?: string
  renewalStatus?: string
  expiry?: string
  ownerId?: string
  projectId?: string
  page?: number
  pageSize?: number
}

export interface ResourcePayload {
  name: string
  type?: string
  typeId?: string
  projectId?: string | null
  vendor?: string
  purchaseDate?: string | null
  expireDate: string
  price?: number
  owner?: string
  ownerId?: string
  renewalStatus?: string
  remark?: string
}

export const resourceApi = {
  list(params: ResourceQuery = {}) {
    return get<PageResult<ResourceItem>>('/resources', params)
  },
  expiring(days = 30) {
    return get<ResourceItem[]>('/resources/expiring', { days })
  },
  types() {
    return get<ResourceTypeOption[]>('/resources/types')
  },
  create(data: ResourcePayload) {
    return post<ResourceItem>('/resources', data)
  },
  update(id: string, data: ResourcePayload) {
    return put<ResourceItem>(`/resources/${id}`, data)
  },
  remove(id: string) {
    return del<{ id: string }>(`/resources/${id}`)
  },
  renew(id: string) {
    return post<ResourceItem>(`/resources/${id}/renew`)
  },
}

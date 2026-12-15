import { del, get, post, put } from './request'
import type { Followup, FollowupRecord, PageResult } from '@/types/domain'

export interface FollowupQuery {
  keyword?: string
  contractStatus?: string
  status?: string
  ownerId?: string
  page?: number
  pageSize?: number
}

export interface FollowupPayload {
  name: string
  customer: string
  contact?: string
  contactPhone?: string
  customerAddress?: string
  owner?: string
  ownerId?: string
  devStartDate?: string | null
  expectedSignDate?: string | null
  progress?: number
  zentaoUrl?: string
  remark?: string
}

export interface FollowupRecordPayload {
  content: string
  feedback?: string
  nextTime?: string | null
  result?: string
  time?: string
  progress?: number
}

export interface ConvertPayload {
  name?: string
  category?: string
  owner?: string
  ownerId?: string
  startDate?: string
  expectedDate?: string
  remark?: string
}

export const followupApi = {
  list(params: FollowupQuery = {}) {
    return get<PageResult<Followup>>('/followups', params)
  },
  detail(id: string) {
    return get<Followup>(`/followups/${id}`)
  },
  create(data: FollowupPayload) {
    return post<Followup>('/followups', data)
  },
  update(id: string, data: FollowupPayload) {
    return put<Followup>(`/followups/${id}`, data)
  },
  remove(id: string) {
    return del<{ id: string }>(`/followups/${id}`)
  },
  updateCustomer(
    id: string,
    data: { customer?: string; contact?: string; contactPhone?: string; customerAddress?: string },
  ) {
    return put<Followup>(`/followups/${id}/customer`, data)
  },
  records(id: string) {
    return get<FollowupRecord[]>(`/followups/${id}/records`)
  },
  addRecord(id: string, data: FollowupRecordPayload) {
    return post<FollowupRecord>(`/followups/${id}/records`, data)
  },
  convert(id: string, data: ConvertPayload) {
    return post<{ projectId: string; code: string; name: string }>(`/followups/${id}/convert`, data)
  },
}

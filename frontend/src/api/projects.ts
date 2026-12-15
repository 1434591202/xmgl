import { del, get, post, put } from './request'
import type { PageResult, ProgressRecord, Project } from '@/types/domain'

export interface ProjectQuery {
  keyword?: string
  status?: string
  ownerId?: string
  projectType?: string
  page?: number
  pageSize?: number
}

export interface ProjectPayload {
  name: string
  customer: string
  category?: string
  status?: string
  owner?: string
  ownerId?: string
  members?: string[]
  memberIds?: string[]
  startDate?: string | null
  expectedDate?: string | null
  actualDate?: string | null
  progress?: number
  zentaoUrl?: string
  remark?: string
  customerContact?: string
  customerPhone?: string
  customerAddress?: string
  maintenanceStart?: string | null
  maintenanceEnd?: string | null
  maintenanceNote?: string
}

export interface CustomerPayload {
  customer?: string
  customerContact?: string
  customerPhone?: string
  customerAddress?: string
}

export interface ProjectMember {
  id: string
  userId: string
  realName: string
  username: string
  roleName: string
  email: string
  phone: string
}

export interface ProjectLogItem {
  id: string
  time: string
  user: string
  action: string
  note: string
  result: string
}

export const projectApi = {
  list(params: ProjectQuery = {}) {
    return get<PageResult<Project>>('/projects', params)
  },
  nextCode() {
    return get<{ code: string }>('/projects/next-code')
  },
  detail(id: string) {
    return get<Project>(`/projects/${id}`)
  },
  create(data: ProjectPayload) {
    return post<Project>('/projects', data)
  },
  update(id: string, data: ProjectPayload) {
    return put<Project>(`/projects/${id}`, data)
  },
  remove(id: string) {
    return del<{ id: string }>(`/projects/${id}`)
  },
  updateCustomer(id: string, data: CustomerPayload) {
    return put<Project>(`/projects/${id}/customer`, data)
  },
  members(id: string) {
    return get<ProjectMember[]>(`/projects/${id}/members`)
  },
  setMembers(id: string, data: { members?: string[]; memberIds?: string[] }) {
    return post<ProjectMember[]>(`/projects/${id}/members`, data)
  },
  removeMember(id: string, userId: string) {
    return del<{ id: string }>(`/projects/${id}/members/${userId}`)
  },
  progressLogs(id: string) {
    return get<ProgressRecord[]>(`/projects/${id}/progress-logs`)
  },
  addProgressLog(id: string, data: { progress: number; note?: string; reportedAt?: string }) {
    return post<ProgressRecord>(`/projects/${id}/progress-logs`, data)
  },
  resources(id: string) {
    return get<unknown[]>(`/projects/${id}/resources`)
  },
  sourceFollowup(id: string) {
    return get<{ id: string; code: string; name: string; customer: string; owner: string; records: unknown[] } | null>(
      `/projects/${id}/source-followup`,
    )
  },
  operationLogs(id: string, params: { page?: number; pageSize?: number } = {}) {
    return get<PageResult<ProjectLogItem>>(`/projects/${id}/operation-logs`, params)
  },
}

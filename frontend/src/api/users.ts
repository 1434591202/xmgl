import { get, post, put } from './request'
import type { DepartmentItem, PageResult, UserItem, UserOption, UserStatus } from '@/types/domain'

export interface UserQuery {
  keyword?: string
  status?: string
  roleId?: string
  departmentId?: string
  page?: number
  pageSize?: number
}

export interface UserPayload {
  username?: string
  password?: string
  realName?: string
  phone?: string
  email?: string
  roleIds?: string[]
  roleNames?: string[]
  roleName?: string
  departmentId?: string
  department?: string
}

export const userApi = {
  list(params: UserQuery = {}) {
    return get<PageResult<UserItem>>('/users', params)
  },
  options() {
    return get<UserOption[]>('/users/options')
  },
  departments() {
    return get<DepartmentItem[]>('/users/departments')
  },
  create(data: UserPayload) {
    return post<UserItem>('/users', data)
  },
  update(id: string, data: UserPayload) {
    return put<UserItem>(`/users/${id}`, data)
  },
  setStatus(id: string, status: UserStatus) {
    return post<UserItem>(`/users/${id}/${status === 'active' ? 'enable' : 'disable'}`)
  },
  resetPassword(id: string) {
    return post<{ id: string; password: string }>(`/users/${id}/reset-password`)
  },
}

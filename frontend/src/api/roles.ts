import { del, get, post, put } from './request'
import type { DataScope, PermissionGroup, RoleItem } from '@/types/domain'

export interface RolePayload {
  name: string
  code?: string
  description?: string
  dataScope?: DataScope
  permissions?: string[]
}

export interface RoleOption {
  id: string
  name: string
  code: string
}

export const roleApi = {
  list() {
    return get<RoleItem[]>('/roles')
  },
  options() {
    return get<RoleOption[]>('/roles/options')
  },
  create(data: RolePayload) {
    return post<RoleItem>('/roles', data)
  },
  update(id: string, data: Partial<RolePayload>) {
    return put<RoleItem>(`/roles/${id}`, data)
  },
  setPermissions(id: string, permissions: string[]) {
    return put<RoleItem>(`/roles/${id}/permissions`, { permissions })
  },
  remove(id: string) {
    return del<{ id: string }>(`/roles/${id}`)
  },
  permissionGroups() {
    return get<PermissionGroup[]>('/permissions')
  },
  permissionOptions() {
    return get<PermissionGroup[]>('/permissions/options')
  },
}

import { get, put } from './request'

export interface OwnProfile {
  id: string
  username: string
  realName: string
  phone: string
  email: string
  department: string
  roleNames: string[]
  roleCodes: string[]
  lastLogin: string
  createdAt: string
}

export interface ProfilePayload {
  realName?: string
  phone?: string
  email?: string
}

export interface PasswordPayload {
  oldPassword: string
  newPassword: string
}

export const profileApi = {
  get() {
    return get<OwnProfile>('/profile')
  },
  update(data: ProfilePayload) {
    return put<OwnProfile>('/profile', data)
  },
  changePassword(data: PasswordPayload) {
    return put<{ id: string }>('/profile/password', data)
  },
}

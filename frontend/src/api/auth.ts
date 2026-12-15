import { get, post } from './request'

export interface LoginPayload {
  username: string
  password: string
}

export interface CurrentUser {
  id: string
  username: string
  realName?: string
  department?: string
  departmentName?: string
  roles: string[]
  roleNames?: string[]
  permissions: string[]
  dataScope?: string
}

export interface LoginResult {
  token: string
  user: CurrentUser
}

export function login(data: LoginPayload) {
  return post<LoginResult>('/auth/login', data)
}

export function logout() {
  return post<void>('/auth/logout')
}

export function fetchCurrentUser() {
  return get<CurrentUser>('/auth/me')
}

import { get } from './request'
import type { Project } from '@/types/domain'

export interface CoordinationProject extends Project {
  remainDays?: number | null
}

export const coordinationApi = {
  development(params: { keyword?: string; ownerId?: string; delayedOnly?: boolean } = {}) {
    return get<CoordinationProject[]>('/coordination/development', params)
  },
  maintenance(params: { keyword?: string; ownerId?: string } = {}) {
    return get<CoordinationProject[]>('/coordination/maintenance', params)
  },
}

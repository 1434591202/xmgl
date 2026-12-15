import { get } from './request'
import type { DashboardData } from '@/types/domain'

export const dashboardApi = {
  get() {
    return get<DashboardData>('/dashboard')
  },
}

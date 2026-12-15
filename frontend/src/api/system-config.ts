import { get, put } from './request'
import type { SystemConfig } from '@/types/domain'

export const systemConfigApi = {
  get() {
    return get<SystemConfig>('/system-config')
  },
  save(data: SystemConfig) {
    return put<SystemConfig>('/system-config', data)
  },
}

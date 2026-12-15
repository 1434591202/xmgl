import { get } from './request'
import type { OperationLog, PageResult } from '@/types/domain'

export interface OperationLogQuery {
  keyword?: string
  module?: string
  result?: string
  page?: number
  pageSize?: number
}

export interface McpCallLogQuery {
  keyword?: string
  result?: string
  tokenPrefix?: string
  page?: number
  pageSize?: number
}

export const logApi = {
  operation(params: OperationLogQuery = {}) {
    return get<PageResult<OperationLog>>('/operation-logs', params)
  },
  mcpCall(params: McpCallLogQuery = {}) {
    return get<PageResult<OperationLog>>('/mcp-call-logs', params)
  },
}

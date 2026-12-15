import { del, get, post } from './request'
import type { McpTokenItem } from '@/types/domain'

export interface TokenPayload {
  name: string
  expiresInDays?: number
  scopes?: string[]
  scopeType?: 'all' | 'owned' | 'specified'
  projectIds?: string[]
}

export interface CreatedToken {
  token: string
  item: McpTokenItem
}

export const tokenApi = {
  list() {
    return get<McpTokenItem[]>('/mcp-tokens')
  },
  create(data: TokenPayload) {
    return post<CreatedToken>('/mcp-tokens', data)
  },
  revoke(id: string) {
    return del<{ id: string }>(`/mcp-tokens/${id}`)
  },
}

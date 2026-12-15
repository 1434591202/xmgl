import type { Request } from 'express'

export interface PageQuery {
  page: number
  pageSize: number
  skip: number
}

const MAX_PAGE_SIZE = 200

/** 解析分页参数，非法值回退默认值 */
export function parsePage(req: Request, defaultSize = 20): PageQuery {
  const rawPage = Number(req.query.page)
  const rawSize = Number(req.query.pageSize)

  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1
  const pageSize =
    Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), MAX_PAGE_SIZE) : defaultSize

  return { page, pageSize, skip: (page - 1) * pageSize }
}

/** 统一列表响应结构 */
export function pageResult<T>(list: T[], total: number, query: PageQuery) {
  return { list, total, page: query.page, pageSize: query.pageSize }
}

/** 读取查询字符串参数，空字符串视为未传 */
export function queryString(req: Request, key: string): string | undefined {
  const value = req.query[key]
  if (typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/** 解析可空日期查询参数（YYYY-MM-DD），非法值返回 null */
export function parseDateInput(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }
  const date = new Date(`${value.trim()}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

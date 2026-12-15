const pad = (value: number) => String(value).padStart(2, '0')

/** 输出本地日期 YYYY-MM-DD */
export function formatDate(value: Date | null | undefined): string {
  if (!value) {
    return ''
  }
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

/** 输出本地时间 YYYY-MM-DD HH:mm */
export function formatDateTime(value: Date | null | undefined): string {
  if (!value) {
    return ''
  }
  return `${formatDate(value)} ${pad(value.getHours())}:${pad(value.getMinutes())}`
}

/** 输出本地时间 YYYY-MM-DD HH:mm:ss */
export function formatFullDateTime(value: Date | null | undefined): string {
  if (!value) {
    return ''
  }
  return `${formatDateTime(value)}:${pad(value.getSeconds())}`
}

/** 日期字符串或 Date 转 Date（仅保留日期部分），空值返回 null */
export function toDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }
  const text = value.trim()
  // 纯日期按 UTC 零点解析，与 MySQL DATE 列（Prisma 按 UTC 写入）保持一致，避免日期少一天
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00.000Z`) : new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

/** 距离目标日期剩余天数，已过期为负数 */
export function daysUntil(value: Date | null | undefined): number | null {
  if (!value) {
    return null
  }
  const target = new Date(value)
  target.setHours(0, 0, 0, 0)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - now.getTime()) / 86400000)
}

/** 在基准日上加一年 */
export function addYears(value: Date, years = 1): Date {
  const next = new Date(value)
  next.setFullYear(next.getFullYear() + years)
  return next
}

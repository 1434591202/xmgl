import type { Prisma } from '@prisma/client'
import { getSystemConfig } from '../modules/system-config/service'

type TxClient = Prisma.TransactionClient

function buildBase(prefix: string, year: string, separator: string): string {
  return year && year !== 'none' ? `${prefix}${year}${separator}` : `${prefix}${separator}`
}

function maxSerial(values: string[], base: string): number {
  let max = 0
  for (const value of values) {
    const rest = value.slice(base.length)
    const serial = Number.parseInt(rest, 10)
    if (Number.isFinite(serial)) {
      max = Math.max(max, serial)
    }
  }
  return max
}

/** 生成项目编号：前缀 + 年份 + 分隔符 + 流水号 */
export async function generateProjectNo(tx: TxClient): Promise<string> {
  const config = await getSystemConfig()
  const base = buildBase(config.codePrefix, config.codeYear, config.codeSeparator)
  const rows = await tx.project.findMany({
    where: { projectNo: { startsWith: base } },
    select: { projectNo: true },
  })
  const serial = maxSerial(rows.map((row) => row.projectNo), base) + 1
  return `${base}${String(serial).padStart(config.serialLength, '0')}`
}

/** 生成跟进编号：固定 F 前缀，年份/分隔符/位数沿用系统配置 */
export async function generateFollowupNo(tx: TxClient): Promise<string> {
  const config = await getSystemConfig()
  const base = buildBase('F', config.codeYear, config.codeSeparator)
  const rows = await tx.projectFollowup.findMany({
    where: { followupNo: { startsWith: base } },
    select: { followupNo: true },
  })
  const serial = maxSerial(rows.map((row) => row.followupNo), base) + 1
  return `${base}${String(serial).padStart(config.serialLength, '0')}`
}

/** 解析 BigInt ID，非法时返回 null */
export function parseId(value: unknown): bigint | null {
  if (typeof value === 'bigint') {
    return value
  }
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return BigInt(value)
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    try {
      return BigInt(value.trim())
    } catch {
      return null
    }
  }
  return null
}

import type { Prisma } from '@prisma/client'
import { prisma } from '../config/prisma'

export interface AuditInput {
  userId?: string | bigint | null
  module: string
  action: string
  targetType?: string | null
  targetId?: string | bigint | null
  result?: 'success' | 'failed'
  detail?: Prisma.InputJsonValue | null
  ip?: string | null
}

function toBigInt(value: string | bigint | null | undefined): bigint | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  if (typeof value === 'bigint') {
    return value
  }
  try {
    return BigInt(value)
  } catch {
    return null
  }
}

/** 写业务审计日志；失败不影响主流程 */
export async function writeAuditLog(input: AuditInput): Promise<void> {
  try {
    await prisma.operationLog.create({
      data: {
        userId: toBigInt(input.userId),
        module: input.module,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: toBigInt(input.targetId),
        result: input.result ?? 'success',
        detail: input.detail === undefined || input.detail === null ? undefined : input.detail,
        ip: input.ip ?? null,
      },
    })
  } catch (error) {
    console.error('[audit-log]', error)
  }
}

/** 从请求上下文提取操作人信息 */
export function auditActor(req: { auth?: { userId: string }; ip?: string }) {
  return {
    userId: req.auth?.userId ?? null,
    ip: req.ip ?? null,
  }
}

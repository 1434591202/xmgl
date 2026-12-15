import { prisma } from '../../config/prisma'
import { NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId } from '../../utils/code'
import { parsePage, pageResult, queryString } from '../../utils/query'
import { notificationToDto } from '../../utils/mapping'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'
import type { Request } from 'express'

/** 我的通知列表 */
export async function listNotifications(auth: AuthUser, req: Request) {
  const query = parsePage(req, 20)
  const read = queryString(req, 'read')
  const type = queryString(req, 'type')

  const where: Prisma.UserNotificationWhereInput = {
    userId: BigInt(auth.userId),
    ...(read === 'unread' ? { readAt: null } : {}),
    ...(read === 'read' ? { readAt: { not: null } } : {}),
    ...(type ? { type } : {}),
  }

  const [rows, total, unreadCount] = await Promise.all([
    prisma.userNotification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: query.skip,
      take: query.pageSize,
    }),
    prisma.userNotification.count({ where }),
    prisma.userNotification.count({ where: { userId: BigInt(auth.userId), readAt: null } }),
  ])

  return { ...pageResult(rows.map(notificationToDto), total, query), unreadCount }
}

export async function markRead(auth: AuthUser, id: string) {
  const notificationId = parseId(id)
  if (!notificationId) {
    throw new ValidationError('通知 ID 不合法')
  }

  const result = await prisma.userNotification.updateMany({
    where: { id: notificationId, userId: BigInt(auth.userId), readAt: null },
    data: { readAt: new Date() },
  })

  if (result.count === 0) {
    const exists = await prisma.userNotification.findFirst({
      where: { id: notificationId, userId: BigInt(auth.userId) },
    })
    if (!exists) {
      throw new NotFoundError('通知不存在')
    }
  }

  return { id: id, read: true }
}

export async function markAllRead(auth: AuthUser) {
  const result = await prisma.userNotification.updateMany({
    where: { userId: BigInt(auth.userId), readAt: null },
    data: { readAt: new Date() },
  })
  return { updated: result.count }
}

export async function deleteNotification(auth: AuthUser, id: string) {
  const notificationId = parseId(id)
  if (!notificationId) {
    throw new ValidationError('通知 ID 不合法')
  }

  const result = await prisma.userNotification.deleteMany({
    where: { id: notificationId, userId: BigInt(auth.userId) },
  })

  if (result.count === 0) {
    throw new NotFoundError('通知不存在')
  }

  return { id }
}

/* ------------------------------------------------------------------ */
/* 通知规则                                                             */
/* ------------------------------------------------------------------ */

function normalizeChannels(input: string[] | string | undefined): string {
  if (!input) {
    return 'in_app'
  }
  if (Array.isArray(input)) {
    return input
      .map((item) => (item === 'inApp' ? 'in_app' : item))
      .join(',')
  }
  return input
}

function normalizeRemindDays(input: number[] | string | undefined): string {
  if (!input) {
    return '30,15,7,3,1,0'
  }
  if (Array.isArray(input)) {
    return input.join(',')
  }
  return input
}

export async function listRules() {
  const rows = await prisma.notificationRule.findMany({
    include: { resourceType: { select: { code: true, name: true } } },
    orderBy: { id: 'asc' },
  })

  return rows.map((row) => ({
    id: row.id.toString(),
    name: row.name,
    resourceTypeId: row.resourceTypeId ? row.resourceTypeId.toString() : '',
    resourceTypeName: row.resourceType?.name ?? '全部资源',
    remindDays: row.remindDays
      .split(',')
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isFinite(item)),
    channels: row.channels.split(',').map((item) => (item.trim() === 'in_app' ? 'inApp' : item.trim())),
    enabled: row.enabled,
    description: row.description ?? '',
  }))
}

export async function createRule(input: {
  name: string
  resourceTypeId?: string
  remindDays?: number[]
  channels?: string[]
  enabled?: boolean
  description?: string
}) {
  const created = await prisma.notificationRule.create({
    data: {
      name: input.name,
      resourceTypeId: input.resourceTypeId && parseId(input.resourceTypeId) ? parseId(input.resourceTypeId) : null,
      remindDays: normalizeRemindDays(input.remindDays),
      channels: normalizeChannels(input.channels),
      enabled: input.enabled ?? true,
      description: input.description || null,
    },
  })
  return { id: created.id.toString() }
}

export async function updateRule(
  id: string,
  input: {
    name?: string
    resourceTypeId?: string
    remindDays?: number[]
    channels?: string[]
    enabled?: boolean
    description?: string
  },
) {
  const ruleId = parseId(id)
  if (!ruleId) {
    throw new ValidationError('规则 ID 不合法')
  }
  const exists = await prisma.notificationRule.findUnique({ where: { id: ruleId } })
  if (!exists) {
    throw new NotFoundError('通知规则不存在')
  }

  await prisma.notificationRule.update({
    where: { id: ruleId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.resourceTypeId !== undefined
        ? { resourceTypeId: input.resourceTypeId && parseId(input.resourceTypeId) ? parseId(input.resourceTypeId) : null }
        : {}),
      ...(input.remindDays ? { remindDays: normalizeRemindDays(input.remindDays) } : {}),
      ...(input.channels ? { channels: normalizeChannels(input.channels) } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
    },
  })

  return { id }
}

export async function deleteRule(id: string) {
  const ruleId = parseId(id)
  if (!ruleId) {
    throw new ValidationError('规则 ID 不合法')
  }
  await prisma.notificationRule.deleteMany({ where: { id: ruleId } })
  return { id }
}

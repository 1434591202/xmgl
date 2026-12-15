import { prisma } from '../../config/prisma'
import { NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { parsePage, pageResult, queryString } from '../../utils/query'
import { toDate, daysUntil } from '../../utils/date'
import { resourceInclude, resourceToDto, nextRenewalDate, toRenewalLabel } from '../../utils/mapping'
import { resourceScopeWhere } from '../../utils/scope'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'
import type { Request } from 'express'

export interface ResourceInput {
  name: string
  type?: string
  typeId?: string
  projectId: string
  vendor?: string
  purchaseDate?: string | null
  expireDate: string
  price?: number
  owner?: string
  ownerId?: string
  renewalStatus?: string
  remark?: string
}

const RENEWAL_VALUES = ['pending', 'renewed', 'stopped']

async function resolveOwner(name?: string, id?: string, fallbackId?: bigint) {
  const userId = id ? parseId(id) : null
  if (userId) {
    const user = await prisma.sysUser.findUnique({ where: { id: userId } })
    if (!user) {
      throw new ValidationError('负责人不存在')
    }
    return user.id
  }
  if (name) {
    const user = await prisma.sysUser.findFirst({ where: { realName: name } })
    if (!user) {
      throw new ValidationError(`负责人不存在：${name}`)
    }
    return user.id
  }
  if (fallbackId) {
    return fallbackId
  }
  throw new ValidationError('请选择负责人')
}

async function resolveType(type?: string, typeId?: string) {
  const parsedId = typeId ? parseId(typeId) : null
  if (parsedId) {
    const row = await prisma.resourceType.findUnique({ where: { id: parsedId } })
    if (!row) {
      throw new ValidationError('资源类型不存在')
    }
    return row.id
  }
  if (type) {
    const row = await prisma.resourceType.findFirst({
      where: { OR: [{ code: type }, { name: type }] },
    })
    if (!row) {
      throw new ValidationError('资源类型不存在')
    }
    return row.id
  }
  throw new ValidationError('请选择资源类型')
}

async function resolveProject(projectId: string) {
  const parsed = parseId(projectId)
  if (!parsed) {
    throw new ValidationError('请选择所属项目')
  }
  const project = await prisma.project.findFirst({ where: { id: parsed, deletedAt: null } })
  if (!project) {
    throw new ValidationError('所属项目不存在')
  }
  return project.id
}

export async function listResources(auth: AuthUser, req: Request) {
  const query = parsePage(req, 20)
  const keyword = queryString(req, 'keyword')
  const type = queryString(req, 'type')
  const typeId = queryString(req, 'typeId')
  const renewalStatus = queryString(req, 'renewalStatus')
  const expiry = queryString(req, 'expiry')
  const ownerId = queryString(req, 'ownerId')
  const projectId = queryString(req, 'projectId')

  const where: Prisma.ProjectResourceWhereInput = {
    ...resourceScopeWhere(auth),
    ...(renewalStatus && RENEWAL_VALUES.includes(renewalStatus) ? { renewalStatus: toRenewalLabel(renewalStatus) } : {}),
    ...(ownerId && parseId(ownerId) ? { ownerId: parseId(ownerId)! } : {}),
    ...(projectId && parseId(projectId) ? { projectId: parseId(projectId)! } : {}),
    ...(keyword
      ? {
          OR: [
            { resourceName: { contains: keyword } },
            { provider: { contains: keyword } },
            { owner: { realName: { contains: keyword } } },
            { project: { name: { contains: keyword } } },
          ],
        }
      : {}),
  }

  if (typeId && parseId(typeId)) {
    where.resourceTypeId = parseId(typeId)!
  } else if (type) {
    const typeRow = await prisma.resourceType.findFirst({ where: { OR: [{ code: type }, { name: type }] } })
    if (typeRow) {
      where.resourceTypeId = typeRow.id
    }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (expiry === 'expired') {
    where.expireAt = { lt: today }
  } else if (expiry === 'soon') {
    const limit = new Date(today)
    limit.setDate(limit.getDate() + 30)
    where.expireAt = { gte: today, lte: limit }
  }

  const [rows, total] = await Promise.all([
    prisma.projectResource.findMany({
      where,
      include: resourceInclude,
      orderBy: [{ expireAt: 'asc' }, { id: 'desc' }],
      skip: query.skip,
      take: query.pageSize,
    }),
    prisma.projectResource.count({ where }),
  ])

  return pageResult(rows.map(resourceToDto), total, query)
}

export async function listExpiringResources(auth: AuthUser, req: Request) {
  const withinDays = Number(queryString(req, 'days') ?? 30)
  const limitDate = new Date()
  limitDate.setHours(0, 0, 0, 0)
  limitDate.setDate(limitDate.getDate() + (Number.isFinite(withinDays) ? withinDays : 30))

  const rows = await prisma.projectResource.findMany({
    where: {
      ...resourceScopeWhere(auth),
      renewalStatus: { not: '不再续费' },
      expireAt: { lte: limitDate },
    },
    include: resourceInclude,
    orderBy: { expireAt: 'asc' },
  })

  return rows.map((row) => ({
    ...resourceToDto(row),
    remainDays: daysUntil(row.expireAt),
  }))
}

export async function listResourceTypes() {
  const rows = await prisma.resourceType.findMany({ where: { status: 'active' }, orderBy: { sort: 'asc' } })
  return rows.map((row) => ({ id: row.id.toString(), code: row.code, name: row.name }))
}

async function buildData(input: ResourceInput, actorId: string) {
  const expireAt = toDate(input.expireDate)
  if (!expireAt) {
    throw new ValidationError('请选择到期日期')
  }

  const typeId = await resolveType(input.type, input.typeId)
  const ownerId = await resolveOwner(input.owner, input.ownerId, BigInt(actorId))
  const projectId = await resolveProject(input.projectId)

  const renewalStatus =
    input.renewalStatus && RENEWAL_VALUES.includes(input.renewalStatus)
      ? toRenewalLabel(input.renewalStatus)
      : '待续费'

  return {
    resourceName: input.name,
    resourceTypeId: typeId,
    projectId,
    provider: input.vendor || null,
    purchasedAt: toDate(input.purchaseDate),
    expireAt,
    renewalPrice: input.price === undefined ? null : input.price,
    ownerId,
    renewalStatus,
    description: input.remark || null,
  }
}

export async function createResource(auth: AuthUser, input: ResourceInput) {
  const data = await buildData(input, auth.userId)
  const created = await prisma.projectResource.create({ data, include: resourceInclude })

  await writeAuditLog({
    userId: auth.userId,
    module: 'resource',
    action: '新增资源',
    targetType: created.resourceName,
    targetId: created.id,
    detail: { message: `到期日：${created.expireAt.toISOString().slice(0, 10)}` },
  })

  return resourceToDto(created)
}

async function findAccessibleResource(auth: AuthUser, id: string) {
  const resourceId = parseId(id)
  if (!resourceId) {
    throw new ValidationError('资源 ID 不合法')
  }

  const row = await prisma.projectResource.findFirst({
    where: { id: resourceId, ...resourceScopeWhere(auth) },
    include: resourceInclude,
  })

  if (!row) {
    throw new NotFoundError('资源不存在')
  }

  return row
}

export async function updateResource(auth: AuthUser, id: string, input: ResourceInput) {
  const existing = await findAccessibleResource(auth, id)
  const data = await buildData(input, auth.userId)

  const updated = await prisma.projectResource.update({
    where: { id: existing.id },
    data,
    include: resourceInclude,
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'resource',
    action: '修改资源',
    targetType: updated.resourceName,
    targetId: updated.id,
  })

  return resourceToDto(updated)
}

export async function deleteResource(auth: AuthUser, id: string) {
  const resource = await findAccessibleResource(auth, id)
  await prisma.projectResource.delete({ where: { id: resource.id } })

  await writeAuditLog({
    userId: auth.userId,
    module: 'resource',
    action: '删除资源',
    targetType: resource.resourceName,
    targetId: resource.id,
  })

  return { id: resource.id.toString() }
}

export async function renewResource(auth: AuthUser, id: string) {
  const resource = await findAccessibleResource(auth, id)

  if (resource.renewalStatus === '不再续费') {
    throw new ValidationError('该资源已标记为不再续费，无法续费')
  }

  const nextExpire = nextRenewalDate(resource.expireAt)

  const updated = await prisma.projectResource.update({
    where: { id: resource.id },
    data: { expireAt: nextExpire, renewalStatus: '已续费' },
    include: resourceInclude,
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'resource',
    action: '续费资源',
    targetType: updated.resourceName,
    targetId: updated.id,
    detail: { message: `到期日顺延至 ${nextExpire.toISOString().slice(0, 10)}` },
  })

  return resourceToDto(updated)
}

export async function getResource(auth: AuthUser, id: string) {
  const resource = await findAccessibleResource(auth, id)
  return resourceToDto(resource)
}

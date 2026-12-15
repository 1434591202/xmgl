import { prisma } from '../../config/prisma'
import { projectInclude, projectToDto } from '../../utils/mapping'
import { projectScopeWhere } from '../../utils/scope'
import { daysUntil } from '../../utils/date'
import { parseId } from '../../utils/code'
import { queryString } from '../../utils/query'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'
import type { Request } from 'express'

function buildWhere(auth: AuthUser, req: Request, statuses: string[]): Prisma.ProjectWhereInput {
  const keyword = queryString(req, 'keyword')
  const ownerId = queryString(req, 'ownerId')

  return {
    deletedAt: null,
    status: { in: statuses },
    ...projectScopeWhere(auth),
    ...(ownerId && parseId(ownerId) ? { ownerId: parseId(ownerId)! } : {}),
    ...(keyword
      ? {
          OR: [
            { projectNo: { contains: keyword } },
            { name: { contains: keyword } },
            { customerName: { contains: keyword } },
          ],
        }
      : {}),
  }
}

/** 开发中 / 测试中项目，按预计交付升序 */
export async function listDevelopment(auth: AuthUser, req: Request) {
  const delayedOnly = queryString(req, 'delayedOnly') === 'true'
  const where = buildWhere(auth, req, ['开发中', '测试中'])

  const rows = await prisma.project.findMany({
    where,
    include: projectInclude,
    orderBy: [{ expectedDeliveryAt: 'asc' }, { id: 'asc' }],
  })

  return rows
    .map(projectToDto)
    .filter((item) => (delayedOnly ? item.delayed : true))
}

/** 维护中项目，附带剩余天数 */
export async function listMaintenance(auth: AuthUser, req: Request) {
  const where = buildWhere(auth, req, ['维护中'])

  const rows = await prisma.project.findMany({
    where,
    include: projectInclude,
    orderBy: [{ maintenanceEndAt: 'asc' }, { id: 'asc' }],
  })

  return rows.map((row) => ({
    ...projectToDto(row),
    remainDays: daysUntil(row.maintenanceEndAt),
  }))
}

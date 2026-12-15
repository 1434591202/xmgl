import { prisma } from '../../config/prisma'
import { NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId, generateProjectNo } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { parsePage, pageResult, queryString, type PageQuery } from '../../utils/query'
import { formatDate, toDate } from '../../utils/date'
import { projectInclude, projectToDto, toProjectLabel, toProjectStatus } from '../../utils/mapping'
import { projectScopeWhere, assertProjectAccess } from '../../utils/scope'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'

const PROJECT_STATUSES = ['development', 'testing', 'maintenance', 'delivered', 'paused']

export interface ProjectInput {
  name: string
  customer: string
  category?: string
  status?: string
  owner?: string
  ownerId?: string
  members?: string[]
  memberIds?: string[]
  startDate?: string | null
  expectedDate?: string | null
  actualDate?: string | null
  progress?: number
  zentaoUrl?: string
  remark?: string
  customerContact?: string
  customerPhone?: string
  customerAddress?: string
  maintenanceStart?: string | null
  maintenanceEnd?: string | null
  maintenanceNote?: string
}

async function findUserByRef(name?: string, id?: string) {
  const userId = id ? parseId(id) : null
  if (userId) {
    const user = await prisma.sysUser.findUnique({ where: { id: userId } })
    if (!user || user.status !== 'active') {
      throw new ValidationError('负责人不存在或已禁用')
    }
    return user
  }
  if (name) {
    const user = await prisma.sysUser.findFirst({ where: { realName: name, status: 'active' } })
    if (!user) {
      throw new ValidationError(`负责人不存在：${name}`)
    }
    return user
  }
  return null
}

/** 按名称或 ID 解析成员，负责人始终包含在成员中 */
async function resolveMemberIds(ownerId: bigint, names: string[] = [], ids: string[] = []) {
  const userIds = new Set<bigint>([ownerId])

  for (const id of ids) {
    const parsed = parseId(id)
    if (parsed) {
      userIds.add(parsed)
    }
  }

  for (const name of names) {
    if (!name) {
      continue
    }
    const user = await prisma.sysUser.findFirst({ where: { realName: name, status: 'active' } })
    if (!user) {
      throw new ValidationError(`成员不存在：${name}`)
    }
    userIds.add(user.id)
  }

  const existing = await prisma.sysUser.findMany({
    where: { id: { in: [...userIds] } },
    select: { id: true },
  })
  return existing.map((item) => item.id)
}

function buildStatusFilter(value: string) {
  const code = toProjectStatus(value)
  if (!PROJECT_STATUSES.includes(code)) {
    throw new ValidationError('项目状态不合法')
  }
  return toProjectLabel(code)
}

export async function listProjects(auth: AuthUser, req: Parameters<typeof parsePage>[0], extra: Record<string, unknown> = {}) {
  const query = parsePage(req, 20)
  const keyword = queryString(req, 'keyword')
  const status = queryString(req, 'status')
  const ownerId = queryString(req, 'ownerId')
  const projectType = queryString(req, 'projectType')

  const where: Prisma.ProjectWhereInput = {
    deletedAt: null,
    ...projectScopeWhere(auth),
    ...(status ? { status: buildStatusFilter(status) } : {}),
    ...(projectType ? { projectType } : {}),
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
    ...extra,
  }

  const [rows, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: projectInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: query.skip,
      take: query.pageSize,
    }),
    prisma.project.count({ where }),
  ])

  return pageResult(rows.map(projectToDto), total, query)
}

async function findAccessibleProject(auth: AuthUser, id: string) {
  const projectId = parseId(id)
  if (!projectId) {
    throw new ValidationError('项目 ID 不合法')
  }

  const row = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    include: { ...projectInclude, members: { select: { userId: true, user: { select: { id: true, realName: true, username: true } } } } },
  })

  if (!row) {
    throw new NotFoundError('项目不存在')
  }

  const allowed = await assertProjectAccess(auth, row)
  if (!allowed) {
    throw new NotFoundError('项目不存在')
  }

  return row
}

export async function getProject(auth: AuthUser, id: string) {
  const row = await findAccessibleProject(auth, id)
  const [resourceCount, sourceFollowup] = await Promise.all([
    prisma.projectResource.count({ where: { projectId: row.id } }),
    row.sourceFollowupId
      ? prisma.projectFollowup.findUnique({
          where: { id: row.sourceFollowupId },
          select: { id: true, followupNo: true, projectName: true },
        })
      : Promise.resolve(null),
  ])

  return {
    ...projectToDto(row),
    resourceCount,
    sourceFollowup: sourceFollowup
      ? { id: sourceFollowup.id.toString(), code: sourceFollowup.followupNo, name: sourceFollowup.projectName }
      : null,
  }
}

function buildProjectData(input: ProjectInput, ownerId: bigint) {
  const statusCode = input.status ? toProjectStatus(input.status) : 'development'
  if (!PROJECT_STATUSES.includes(statusCode)) {
    throw new ValidationError('项目状态不合法')
  }

  return {
    name: input.name,
    customerName: input.customer,
    projectType: input.category || null,
    status: toProjectLabel(statusCode),
    ownerId,
    startAt: toDate(input.startDate),
    expectedDeliveryAt: toDate(input.expectedDate),
    actualDeliveryAt: toDate(input.actualDate),
    progress: input.progress ?? 0,
    zentaoUrl: input.zentaoUrl || null,
    description: input.remark || null,
    customerContactName: input.customerContact || null,
    customerContactInfo: input.customerPhone || null,
    customerAddress: input.customerAddress || null,
    maintenanceStartAt: toDate(input.maintenanceStart),
    maintenanceEndAt: toDate(input.maintenanceEnd),
    maintenanceNote: input.maintenanceNote || null,
  }
}

export async function createProject(auth: AuthUser, input: ProjectInput) {
  const owner = (await findUserByRef(input.owner, input.ownerId)) ?? (await prisma.sysUser.findUnique({ where: { id: BigInt(auth.userId) } }))
  if (!owner) {
    throw new ValidationError('负责人不存在')
  }

  const memberIds = await resolveMemberIds(owner.id, input.members, input.memberIds)

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const projectNo = await generateProjectNo(tx)
        const project = await tx.project.create({
          data: { ...buildProjectData(input, owner.id), projectNo },
        })

        await tx.projectMember.createMany({
          data: memberIds.map((userId) => ({
            projectId: project.id,
            userId,
            roleName: userId === owner.id ? '项目负责人' : '项目成员',
          })),
          skipDuplicates: true,
        })

        await tx.projectProgressLog.create({
          data: {
            projectId: project.id,
            progress: project.progress,
            note: '创建项目',
            createdBy: BigInt(auth.userId),
            reportedAt: new Date(),
          },
        })

        return project
      })

      await writeAuditLog({
        userId: auth.userId,
        module: 'project',
        action: '新增项目',
        targetType: `${created.projectNo} ${created.name}`,
        targetId: created.id,
        ip: null,
        detail: { message: `负责人：${owner.realName ?? owner.username}` },
      })

      return getProject(auth, created.id.toString())
    } catch (error) {
      if (attempt === 2) {
        throw error
      }
      // 编号冲突时重试
      if ((error as { code?: string }).code !== 'P2002') {
        throw error
      }
    }
  }

  throw new ValidationError('项目编号生成失败，请重试')
}

export async function updateProject(auth: AuthUser, id: string, input: ProjectInput) {
  const existing = await findAccessibleProject(auth, id)
  const owner = (await findUserByRef(input.owner, input.ownerId)) ?? existing.owner
  const data = buildProjectData(input, owner.id)

  const updated = await prisma.$transaction(async (tx) => {
    if (data.progress !== existing.progress) {
      await tx.projectProgressLog.create({
        data: {
          projectId: existing.id,
          progress: data.progress,
          note: '更新项目进度',
          createdBy: BigInt(auth.userId),
          reportedAt: new Date(),
        },
      })
    }

    const row = await tx.project.update({ where: { id: existing.id }, data })

    if (input.members || input.memberIds) {
      const memberIds = await resolveMemberIds(owner.id, input.members, input.memberIds)
      await tx.projectMember.deleteMany({ where: { projectId: existing.id } })
      await tx.projectMember.createMany({
        data: memberIds.map((userId) => ({
          projectId: existing.id,
          userId,
          roleName: userId === owner.id ? '项目负责人' : '项目成员',
        })),
        skipDuplicates: true,
      })
    }

    return row
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '修改项目',
    targetType: `${updated.projectNo} ${updated.name}`,
    targetId: updated.id,
    ip: null,
    detail: { message: `状态：${updated.status}，进度：${updated.progress}%` },
  })

  return getProject(auth, updated.id.toString())
}

export async function deleteProject(auth: AuthUser, id: string) {
  const project = await findAccessibleProject(auth, id)

  await prisma.project.update({ where: { id: project.id }, data: { deletedAt: new Date() } })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '删除项目',
    targetType: `${project.projectNo} ${project.name}`,
    targetId: project.id,
    detail: { message: '软删除项目' },
  })

  return { id: project.id.toString() }
}

export async function updateCustomer(
  auth: AuthUser,
  id: string,
  input: { customerContact?: string; customerPhone?: string; customerAddress?: string; customer?: string },
) {
  const project = await findAccessibleProject(auth, id)

  const updated = await prisma.project.update({
    where: { id: project.id },
    data: {
      ...(input.customer ? { customerName: input.customer } : {}),
      customerContactName: input.customerContact ?? null,
      customerContactInfo: input.customerPhone ?? null,
      customerAddress: input.customerAddress ?? null,
    },
    include: projectInclude,
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '更新客户资料',
    targetType: `${project.projectNo} ${project.name}`,
    targetId: project.id,
    detail: { message: '客户联系人 / 联系方式 / 地址' },
  })

  return projectToDto(updated)
}

export async function listMembers(auth: AuthUser, id: string) {
  const project = await findAccessibleProject(auth, id)
  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    include: { user: { select: { id: true, realName: true, username: true, email: true, phone: true } } },
    orderBy: { id: 'asc' },
  })

  return members.map((item) => ({
    id: item.user.id.toString(),
    userId: item.user.id.toString(),
    realName: item.user.realName ?? item.user.username,
    username: item.user.username,
    roleName: item.roleName ?? '项目成员',
    email: item.user.email ?? '',
    phone: item.user.phone ?? '',
  }))
}

export async function setMembers(auth: AuthUser, id: string, names: string[], ids: string[]) {
  const project = await findAccessibleProject(auth, id)
  const memberIds = await resolveMemberIds(project.ownerId, names, ids)

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({ where: { projectId: project.id } })
    await tx.projectMember.createMany({
      data: memberIds.map((userId) => ({
        projectId: project.id,
        userId,
        roleName: userId === project.ownerId ? '项目负责人' : '项目成员',
      })),
      skipDuplicates: true,
    })
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '调整项目成员',
    targetType: `${project.projectNo} ${project.name}`,
    targetId: project.id,
    detail: { message: `成员数量：${memberIds.length}` },
  })

  return listMembers(auth, id)
}

export async function removeMember(auth: AuthUser, id: string, userId: string) {
  const project = await findAccessibleProject(auth, id)
  const memberId = parseId(userId)
  if (!memberId) {
    throw new ValidationError('成员 ID 不合法')
  }
  if (project.ownerId === memberId) {
    throw new ValidationError('不能移除项目负责人')
  }

  await prisma.projectMember.deleteMany({ where: { projectId: project.id, userId: memberId } })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '移除项目成员',
    targetType: `${project.projectNo} ${project.name}`,
    targetId: project.id,
  })

  return { id: memberId.toString() }
}

export async function listProgressLogs(auth: AuthUser, id: string) {
  const project = await findAccessibleProject(auth, id)
  const logs = await prisma.projectProgressLog.findMany({
    where: { projectId: project.id },
    include: { author: { select: { realName: true, username: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return logs.map((log) => ({
    id: log.id.toString(),
    time: formatDate(log.reportedAt ?? log.createdAt),
    progress: log.progress,
    person: log.author.realName ?? log.author.username,
    note: log.note ?? '',
  }))
}

export async function addProgressLog(
  auth: AuthUser,
  id: string,
  input: { progress: number; note?: string; reportedAt?: string },
) {
  const project = await findAccessibleProject(auth, id)

  const row = await prisma.$transaction(async (tx) => {
    const log = await tx.projectProgressLog.create({
      data: {
        projectId: project.id,
        progress: input.progress,
        note: input.note || null,
        createdBy: BigInt(auth.userId),
        reportedAt: toDate(input.reportedAt) ?? new Date(),
      },
    })
    await tx.project.update({ where: { id: project.id }, data: { progress: input.progress } })
    return log
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'project',
    action: '更新项目进度',
    targetType: `${project.projectNo} ${project.name}`,
    targetId: project.id,
    detail: { message: `进度由 ${project.progress}% 调整为 ${input.progress}%` },
  })

  return {
    id: row.id.toString(),
    time: formatDate(row.reportedAt ?? row.createdAt),
    progress: row.progress,
    person: auth.realName,
    note: row.note ?? '',
  }
}

export async function listProjectResources(auth: AuthUser, id: string) {
  const project = await findAccessibleProject(auth, id)
  const rows = await prisma.projectResource.findMany({
    where: { projectId: project.id },
    include: {
      owner: { select: { id: true, realName: true, username: true } },
      resourceType: { select: { id: true, code: true, name: true } },
      project: { select: { id: true, projectNo: true, name: true } },
    },
    orderBy: { expireAt: 'asc' },
  })

  return rows.map((row) => ({
    id: row.id.toString(),
    name: row.resourceName,
    type: row.resourceType.code,
    typeName: row.resourceType.name,
    projectId: project.id.toString(),
    projectName: project.name,
    vendor: row.provider ?? '',
    purchaseDate: formatDate(row.purchasedAt),
    expireDate: formatDate(row.expireAt),
    price: row.renewalPrice ? Number(row.renewalPrice) : 0,
    owner: row.owner.realName ?? row.owner.username,
    renewalStatus: row.renewalStatus,
    remark: row.description ?? '',
  }))
}

export async function getSourceFollowup(auth: AuthUser, id: string) {
  const project = await findAccessibleProject(auth, id)
  if (!project.sourceFollowupId) {
    return null
  }

  const followup = await prisma.projectFollowup.findUnique({
    where: { id: project.sourceFollowupId },
    include: {
      owner: { select: { id: true, realName: true, username: true } },
      records: {
        include: { follower: { select: { realName: true, username: true } } },
        orderBy: { followedAt: 'desc' },
      },
    },
  })

  if (!followup) {
    return null
  }

  return {
    id: followup.id.toString(),
    code: followup.followupNo,
    name: followup.projectName,
    customer: followup.customerName,
    owner: followup.owner.realName ?? followup.owner.username,
    records: followup.records.map((record) => ({
      id: record.id.toString(),
      time: formatDate(record.followedAt),
      person: record.follower.realName ?? record.follower.username,
      content: record.content,
      feedback: record.customerFeedback ?? '',
      nextTime: formatDate(record.nextFollowupAt),
      result: record.result ?? '',
    })),
  }
}

export async function listProjectOperationLogs(auth: AuthUser, id: string, page: PageQuery) {
  const project = await findAccessibleProject(auth, id)
  const target = `${project.projectNo} ${project.name}`

  const where: Prisma.OperationLogWhereInput = {
    module: 'project',
    OR: [{ targetId: project.id }, { targetType: target }],
  }

  const [rows, total] = await Promise.all([
    prisma.operationLog.findMany({
      where,
      include: { user: { select: { realName: true, username: true } } },
      orderBy: { createdAt: 'desc' },
      skip: page.skip,
      take: page.pageSize,
    }),
    prisma.operationLog.count({ where }),
  ])

  return pageResult(
    rows.map((row) => ({
      id: row.id.toString(),
      time: formatDate(row.createdAt),
      user: row.user ? (row.user.realName ?? row.user.username) : '系统',
      action: row.action,
      note:
        row.detail && typeof row.detail === 'object' && !Array.isArray(row.detail)
          ? String((row.detail as Record<string, unknown>).message ?? '')
          : row.detail
            ? String(row.detail)
            : '',
      result: row.result,
    })),
    total,
    page,
  )
}

export async function nextProjectCode() {
  const rows = await prisma.project.findMany({ select: { projectNo: true } })
  const max = rows.reduce((current, row) => {
    const serial = Number(row.projectNo.split('-')[1])
    return Number.isFinite(serial) ? Math.max(current, serial) : current
  }, 0)
  const year = new Date().getFullYear()
  return `P${year}-${String(max + 1).padStart(3, '0')}`
}

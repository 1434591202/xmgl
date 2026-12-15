import { prisma } from '../../config/prisma'
import { ConflictError, NotFoundError, ValidationError } from '../../utils/http-error'
import { generateFollowupNo, generateProjectNo, parseId } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { parsePage, pageResult, queryString } from '../../utils/query'
import { formatDate, toDate } from '../../utils/date'
import {
  followupInclude,
  followupToDto,
  toContractLabel,
  toFollowLabel,
  toProjectLabel,
  toProjectStatus,
} from '../../utils/mapping'
import { followupScopeWhere } from '../../utils/scope'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'

const CONTRACT_STATUSES = ['unsigned', 'signed', 'cancelled']
const FOLLOW_STATUSES = ['following', 'converted', 'cancelled']

export interface FollowupInput {
  name: string
  customer: string
  contact?: string
  contactPhone?: string
  customerAddress?: string
  owner?: string
  ownerId?: string
  devStartDate?: string | null
  expectedSignDate?: string | null
  progress?: number
  zentaoUrl?: string
  remark?: string
}

async function findOwner(name?: string, id?: string, fallbackId?: bigint) {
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
  if (fallbackId) {
    const user = await prisma.sysUser.findUnique({ where: { id: fallbackId } })
    if (user) {
      return user
    }
  }
  throw new ValidationError('请选择负责人')
}

export async function listFollowups(auth: AuthUser, req: Parameters<typeof parsePage>[0]) {
  const query = parsePage(req, 20)
  const keyword = queryString(req, 'keyword')
  const contractStatus = queryString(req, 'contractStatus')
  const status = queryString(req, 'status')
  const ownerId = queryString(req, 'ownerId')

  const where: Prisma.ProjectFollowupWhereInput = {
    ...followupScopeWhere(auth),
    ...(contractStatus && CONTRACT_STATUSES.includes(contractStatus)
      ? { contractStatus: toContractLabel(contractStatus) }
      : {}),
    ...(status && FOLLOW_STATUSES.includes(status) ? { status: toFollowLabel(status) } : {}),
    ...(ownerId && parseId(ownerId) ? { ownerId: parseId(ownerId)! } : {}),
    ...(keyword
      ? {
          OR: [
            { followupNo: { contains: keyword } },
            { projectName: { contains: keyword } },
            { customerName: { contains: keyword } },
            { contactName: { contains: keyword } },
          ],
        }
      : {}),
  }

  const [rows, total] = await Promise.all([
    prisma.projectFollowup.findMany({
      where,
      include: followupInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: query.skip,
      take: query.pageSize,
    }),
    prisma.projectFollowup.count({ where }),
  ])

  const projectRows = await prisma.project.findMany({
    where: { sourceFollowupId: { in: rows.map((row) => row.id) }, deletedAt: null },
    select: { id: true, sourceFollowupId: true, projectNo: true },
  })
  const projectMap = new Map(projectRows.map((row) => [row.sourceFollowupId!.toString(), row]))

  return pageResult(
    rows.map((row) => {
      const project = projectMap.get(row.id.toString())
      return {
        ...followupToDto(row),
        projectId: project ? project.id.toString() : undefined,
        projectCode: project?.projectNo,
      }
    }),
    total,
    query,
  )
}

async function findAccessibleFollowup(auth: AuthUser, id: string) {
  const followupId = parseId(id)
  if (!followupId) {
    throw new ValidationError('跟进项目 ID 不合法')
  }

  const row = await prisma.projectFollowup.findFirst({
    where: { id: followupId, ...followupScopeWhere(auth) },
    include: followupInclude,
  })

  if (!row) {
    throw new NotFoundError('跟进项目不存在')
  }

  return row
}

export async function getFollowup(auth: AuthUser, id: string) {
  const row = await findAccessibleFollowup(auth, id)
  const project = await prisma.project.findFirst({
    where: { sourceFollowupId: row.id, deletedAt: null },
    select: { id: true, projectNo: true, name: true },
  })

  return {
    ...followupToDto(row),
    projectId: project ? project.id.toString() : undefined,
    projectCode: project?.projectNo,
    recordCount: row.records.length,
  }
}

export async function createFollowup(auth: AuthUser, input: FollowupInput) {
  const owner = await findOwner(input.owner, input.ownerId, BigInt(auth.userId))

  const created = await prisma.$transaction(async (tx) => {
    const followupNo = await generateFollowupNo(tx)
    return tx.projectFollowup.create({
      data: {
        followupNo,
        projectName: input.name,
        customerName: input.customer,
        contactName: input.contact || null,
        contactInfo: input.contactPhone || null,
        customerAddress: input.customerAddress || null,
        ownerId: owner.id,
        developmentStartedAt: toDate(input.devStartDate),
        expectedContractAt: toDate(input.expectedSignDate),
        contractStatus: '未签订',
        status: '跟进中',
        progress: input.progress ?? 0,
        zentaoUrl: input.zentaoUrl || null,
        description: input.remark || null,
      },
    })
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'followup',
    action: '新增跟进项目',
    targetType: `${created.followupNo} ${created.projectName}`,
    targetId: created.id,
    detail: { message: `负责人：${owner.realName ?? owner.username}` },
  })

  return getFollowup(auth, created.id.toString())
}

export async function updateFollowup(auth: AuthUser, id: string, input: FollowupInput) {
  const existing = await findAccessibleFollowup(auth, id)
  const owner = await findOwner(input.owner, input.ownerId, existing.ownerId)

  const updated = await prisma.projectFollowup.update({
    where: { id: existing.id },
    data: {
      projectName: input.name,
      customerName: input.customer,
      contactName: input.contact || null,
      contactInfo: input.contactPhone || null,
      customerAddress: input.customerAddress || null,
      ownerId: owner.id,
      developmentStartedAt: toDate(input.devStartDate),
      expectedContractAt: toDate(input.expectedSignDate),
      progress: input.progress ?? existing.progress,
      zentaoUrl: input.zentaoUrl || null,
      description: input.remark || null,
    },
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'followup',
    action: '修改跟进项目',
    targetType: `${updated.followupNo} ${updated.projectName}`,
    targetId: updated.id,
  })

  return getFollowup(auth, updated.id.toString())
}

export async function deleteFollowup(auth: AuthUser, id: string) {
  const followup = await findAccessibleFollowup(auth, id)
  const project = await prisma.project.findFirst({ where: { sourceFollowupId: followup.id } })
  if (project) {
    throw new ConflictError('该跟进已转为正式项目，不能删除')
  }

  await prisma.projectFollowup.delete({ where: { id: followup.id } })

  await writeAuditLog({
    userId: auth.userId,
    module: 'followup',
    action: '删除跟进项目',
    targetType: `${followup.followupNo} ${followup.projectName}`,
    targetId: followup.id,
  })

  return { id: followup.id.toString() }
}

export async function updateCustomer(
  auth: AuthUser,
  id: string,
  input: { contact?: string; contactPhone?: string; customerAddress?: string; customer?: string },
) {
  const followup = await findAccessibleFollowup(auth, id)

  const updated = await prisma.projectFollowup.update({
    where: { id: followup.id },
    data: {
      ...(input.customer ? { customerName: input.customer } : {}),
      contactName: input.contact || null,
      contactInfo: input.contactPhone || null,
      customerAddress: input.customerAddress || null,
    },
    include: followupInclude,
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'followup',
    action: '更新客户资料',
    targetType: `${followup.followupNo} ${followup.projectName}`,
    targetId: followup.id,
  })

  return followupToDto(updated)
}

export async function listRecords(auth: AuthUser, id: string) {
  const followup = await findAccessibleFollowup(auth, id)
  const records = await prisma.projectFollowupRecord.findMany({
    where: { followupId: followup.id },
    include: { follower: { select: { realName: true, username: true } } },
    orderBy: { followedAt: 'desc' },
  })

  return records.map((record) => ({
    id: record.id.toString(),
    time: formatDate(record.followedAt),
    person: record.follower.realName ?? record.follower.username,
    content: record.content,
    feedback: record.customerFeedback ?? '',
    nextTime: formatDate(record.nextFollowupAt),
    result: record.result ?? '',
  }))
}

export async function addRecord(
  auth: AuthUser,
  id: string,
  input: { content: string; feedback?: string; nextTime?: string | null; result?: string; time?: string; progress?: number },
) {
  const followup = await findAccessibleFollowup(auth, id)

  const created = await prisma.$transaction(async (tx) => {
    const record = await tx.projectFollowupRecord.create({
      data: {
        followupId: followup.id,
        followedAt: toDate(input.time) ?? new Date(),
        followerId: BigInt(auth.userId),
        content: input.content,
        customerFeedback: input.feedback || null,
        nextFollowupAt: toDate(input.nextTime),
        result: input.result || null,
      },
    })

    if (typeof input.progress === 'number') {
      if (input.progress < 0 || input.progress > 100) {
        throw new ValidationError('进度必须在 0-100 之间')
      }
      await tx.projectFollowup.update({
        where: { id: followup.id },
        data: { progress: input.progress },
      })
    }

    return record
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'followup',
    action: '新增跟进记录',
    targetType: `${followup.followupNo} ${followup.projectName}`,
    targetId: followup.id,
    detail: { message: input.result || '记录跟进过程' },
  })

  return {
    id: created.id.toString(),
    time: formatDate(created.followedAt),
    person: auth.realName,
    content: created.content,
    feedback: created.customerFeedback ?? '',
    nextTime: formatDate(created.nextFollowupAt),
    result: created.result ?? '',
  }
}

/** 跟进转正式项目：单事务完成项目创建、成员、状态与记录 */
export async function convertFollowup(
  auth: AuthUser,
  id: string,
  input: { category?: string; owner?: string; ownerId?: string; startDate?: string; expectedDate?: string; name?: string; remark?: string },
) {
  const followup = await findAccessibleFollowup(auth, id)

  if (followup.status === '已取消') {
    throw new ConflictError('已取消的跟进不能转为正式项目')
  }
  if (followup.contractStatus === '已取消') {
    throw new ConflictError('合同已取消，不能转为正式项目')
  }

  const existing = await prisma.project.findFirst({ where: { sourceFollowupId: followup.id } })
  if (existing) {
    throw new ConflictError('该跟进已转为正式项目')
  }

  const owner = input.owner || input.ownerId
    ? await findOwner(input.owner, input.ownerId, followup.ownerId)
    : followup.owner

  const statusCode = toProjectStatus('development')

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const project = await prisma.$transaction(async (tx) => {
        const projectNo = await generateProjectNo(tx)
        const created = await tx.project.create({
          data: {
            projectNo,
            name: input.name || followup.projectName,
            customerName: followup.customerName,
            customerContactName: followup.contactName,
            customerContactInfo: followup.contactInfo,
            customerAddress: followup.customerAddress,
            projectType: input.category || null,
            status: toProjectLabel(statusCode),
            ownerId: owner.id,
            startAt: toDate(input.startDate) ?? new Date(),
            expectedDeliveryAt: toDate(input.expectedDate),
            progress: 0,
            description: input.remark || followup.description,
            sourceFollowupId: followup.id,
          },
        })

        await tx.projectMember.create({
          data: { projectId: created.id, userId: owner.id, roleName: '项目负责人' },
        })

        await tx.projectProgressLog.create({
          data: {
            projectId: created.id,
            progress: 0,
            note: `由跟进项目 ${followup.followupNo} 转化`,
            createdBy: BigInt(auth.userId),
            reportedAt: new Date(),
          },
        })

        await tx.projectFollowup.update({
          where: { id: followup.id },
          data: { status: '已转正式项目', contractStatus: '已签订' },
        })

        await tx.projectFollowupRecord.create({
          data: {
            followupId: followup.id,
            followedAt: new Date(),
            followerId: BigInt(auth.userId),
            content: `转为正式项目 ${created.projectNo}`,
            customerFeedback: '合同已签订，进入项目交付阶段。',
            result: '已转正式项目',
          },
        })

        return created
      })

      await writeAuditLog({
        userId: auth.userId,
        module: 'followup',
        action: '转正式项目',
        targetType: `${followup.followupNo} ${followup.projectName}`,
        targetId: followup.id,
        detail: { message: `生成项目 ${project.projectNo}` },
      })

      return {
        projectId: project.id.toString(),
        code: project.projectNo,
        name: project.name,
      }
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        if (attempt === 2) {
          throw new ConflictError('该跟进已转为正式项目')
        }
        continue
      }
      throw error
    }
  }

  throw new ConflictError('转化失败，请重试')
}

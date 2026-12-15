import { prisma } from '../../config/prisma'
import { projectInclude, projectToDto, followupInclude, followupToDto, notificationToDto } from '../../utils/mapping'
import { projectScopeWhere, followupScopeWhere } from '../../utils/scope'
import type { AuthUser } from '../../middleware/auth'

/** 工作台聚合数据：统计、我的项目、待处理跟进、最近通知 */
export async function getDashboard(auth: AuthUser) {
  const userId = BigInt(auth.userId)
  const scope = projectScopeWhere(auth)

  const [total, development, maintenance, following, expiring, expired, delayedRows, progressRows] =
    await Promise.all([
      prisma.project.count({ where: { deletedAt: null, ...scope } }),
      prisma.project.count({ where: { deletedAt: null, status: { in: ['开发中', '测试中'] }, ...scope } }),
      prisma.project.count({ where: { deletedAt: null, status: '维护中', ...scope } }),
      prisma.projectFollowup.count({ where: { status: '跟进中', ...followupScopeWhere(auth) } }),
      prisma.projectResource.count({ where: { renewalStatus: { not: '不再续费' }, expireAt: { gte: startOfToday(), lte: addDays(30) } } }),
      prisma.projectResource.count({ where: { renewalStatus: { not: '不再续费' }, expireAt: { lt: startOfToday() } } }),
      prisma.project.findMany({
        where: {
          deletedAt: null,
          status: { in: ['开发中', '测试中'] },
          expectedDeliveryAt: { lt: startOfToday() },
          actualDeliveryAt: null,
          ...scope,
        },
        select: { id: true },
      }),
      prisma.project.findMany({
        where: { deletedAt: null, status: { in: ['开发中', '测试中'] }, ...scope },
        select: { progress: true },
      }),
    ])

  const avgProgress =
    progressRows.length === 0
      ? 0
      : Math.round(progressRows.reduce((sum, row) => sum + row.progress, 0) / progressRows.length)

  const myProjects = await prisma.project.findMany({
    where: {
      deletedAt: null,
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    include: projectInclude,
    orderBy: [{ status: 'asc' }, { expectedDeliveryAt: 'asc' }],
    take: 5,
  })

  // 系统管理员等未被指派项目的账号，退化为查看最近项目
  const fallbackProjects =
    myProjects.length > 0
      ? []
      : await prisma.project.findMany({
          where: { deletedAt: null, ...scope },
          include: projectInclude,
          orderBy: [{ createdAt: 'desc' }],
          take: 5,
        })

  const pendingFollowups = await prisma.projectFollowup.findMany({
    where: { ownerId: userId, status: '跟进中' },
    include: followupInclude,
    orderBy: [{ expectedContractAt: 'asc' }],
    take: 4,
  })

  const [notifications, unreadCount] = await Promise.all([
    prisma.userNotification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.userNotification.count({ where: { userId, readAt: null } }),
  ])

  return {
    stats: {
      total,
      development,
      maintenance,
      following,
      expiring,
      expired,
      delayed: delayedRows.length,
    },
    avgProgress,
    myProjects: (myProjects.length > 0 ? myProjects : fallbackProjects).map(projectToDto),
    pendingFollowups: pendingFollowups.map(followupToDto),
    recentNotifications: notifications.map(notificationToDto),
    unreadCount,
  }
}

function startOfToday(): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

function addDays(days: number): Date {
  const date = startOfToday()
  date.setDate(date.getDate() + days)
  return date
}

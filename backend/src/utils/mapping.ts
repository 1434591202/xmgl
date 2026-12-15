import type { Prisma } from '@prisma/client'
import { addYears, daysUntil, formatDate, formatDateTime } from './date'

/* ------------------------------------------------------------------ */
/* 状态字典：数据库存业务中文字面值，接口使用英文编码                    */
/* ------------------------------------------------------------------ */

export type ProjectStatus = 'development' | 'testing' | 'maintenance' | 'delivered' | 'paused'
export type ContractStatus = 'unsigned' | 'signed' | 'cancelled'
export type FollowStatus = 'following' | 'converted' | 'cancelled'
export type RenewalStatus = 'pending' | 'renewed' | 'stopped'
export type UserStatus = 'active' | 'disabled'

const PROJECT_LABEL: Record<ProjectStatus, string> = {
  development: '开发中',
  testing: '测试中',
  maintenance: '维护中',
  delivered: '已交付',
  paused: '已暂停',
}

const CONTRACT_LABEL: Record<ContractStatus, string> = {
  unsigned: '未签订',
  signed: '已签订',
  cancelled: '已取消',
}

const FOLLOW_LABEL: Record<FollowStatus, string> = {
  following: '跟进中',
  converted: '已转正式项目',
  cancelled: '已取消',
}

const RENEWAL_LABEL: Record<RenewalStatus, string> = {
  pending: '待续费',
  renewed: '已续费',
  stopped: '不再续费',
}

function reverse<T extends string>(map: Record<T, string>): Record<string, T> {
  return Object.fromEntries(Object.entries(map).map(([code, label]) => [label, code])) as Record<string, T>
}

const PROJECT_CODE = reverse(PROJECT_LABEL)
const CONTRACT_CODE = reverse(CONTRACT_LABEL)
const FOLLOW_CODE = reverse(FOLLOW_LABEL)
const RENEWAL_CODE = reverse(RENEWAL_LABEL)

/** 入参可能是英文编码或中文标签，统一转英文编码；非法值原样返回 */
export function toProjectStatus(value: string): string {
  return PROJECT_CODE[value] ?? value
}

export function toProjectLabel(value: string): string {
  return PROJECT_LABEL[value as ProjectStatus] ?? value
}

export function toContractLabel(value: string): string {
  return CONTRACT_LABEL[value as ContractStatus] ?? value
}

export function toContractStatus(value: string): string {
  return CONTRACT_CODE[value] ?? value
}

export function toFollowLabel(value: string): string {
  return FOLLOW_LABEL[value as FollowStatus] ?? value
}

export function toFollowStatus(value: string): string {
  return FOLLOW_CODE[value] ?? value
}

export function toRenewalLabel(value: string): string {
  return RENEWAL_LABEL[value as RenewalStatus] ?? value
}

export function toRenewalStatus(value: string): string {
  return RENEWAL_CODE[value] ?? value
}

/* ------------------------------------------------------------------ */
/* 通用 Include 与行类型                                                */
/* ------------------------------------------------------------------ */

export const projectInclude = {
  owner: { select: { id: true, realName: true, username: true } },
  members: {
    select: { user: { select: { id: true, realName: true, username: true } } },
    orderBy: { id: 'asc' },
  },
  progressLogs: {
    select: {
      id: true,
      progress: true,
      note: true,
      reportedAt: true,
      createdAt: true,
      author: { select: { realName: true, username: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 30,
  },
} satisfies Prisma.ProjectInclude

export type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>

export const followupInclude = {
  owner: { select: { id: true, realName: true, username: true } },
  records: {
    select: {
      id: true,
      followedAt: true,
      content: true,
      customerFeedback: true,
      nextFollowupAt: true,
      result: true,
      follower: { select: { realName: true, username: true } },
    },
    orderBy: { followedAt: 'desc' },
  },
} satisfies Prisma.ProjectFollowupInclude

export type FollowupRow = Prisma.ProjectFollowupGetPayload<{ include: typeof followupInclude }>

export const resourceInclude = {
  owner: { select: { id: true, realName: true, username: true } },
  resourceType: { select: { id: true, code: true, name: true } },
  project: { select: { id: true, projectNo: true, name: true } },
} satisfies Prisma.ProjectResourceInclude

export type ResourceRow = Prisma.ProjectResourceGetPayload<{ include: typeof resourceInclude }>

const displayName = (user: { realName: string | null; username: string }) => user.realName || user.username

/* ------------------------------------------------------------------ */
/* DTO 序列化                                                           */
/* ------------------------------------------------------------------ */

export function projectToDto(row: ProjectRow) {
  return {
    id: row.id.toString(),
    code: row.projectNo,
    name: row.name,
    customer: row.customerName,
    customerContact: row.customerContactName ?? '',
    customerPhone: row.customerContactInfo ?? '',
    customerAddress: row.customerAddress ?? '',
    category: row.projectType ?? '',
    status: toProjectStatus(row.status),
    owner: displayName(row.owner),
    ownerId: row.owner.id.toString(),
    members: row.members.map((item) => displayName(item.user)),
    memberIds: row.members.map((item) => item.user.id.toString()),
    startDate: formatDate(row.startAt),
    expectedDate: formatDate(row.expectedDeliveryAt) || null,
    actualDate: formatDate(row.actualDeliveryAt) || null,
    progress: row.progress,
    zentaoUrl: row.zentaoUrl ?? '',
    remark: row.description ?? '',
    createdAt: formatDate(row.createdAt),
    sourceFollowupId: row.sourceFollowupId ? row.sourceFollowupId.toString() : undefined,
    maintenanceStart: formatDate(row.maintenanceStartAt) || undefined,
    maintenanceEnd: formatDate(row.maintenanceEndAt) || undefined,
    maintenanceNote: row.maintenanceNote ?? undefined,
    delayed: isProjectDelayed(row),
    progressHistory: row.progressLogs
      .slice()
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((log) => ({
        time: formatDate(log.reportedAt ?? log.createdAt),
        progress: log.progress,
        person: displayName(log.author),
        note: log.note ?? '',
      })),
  }
}

/** 延期：未交付、有预计交付日、已超期，且状态为开发中/测试中 */
export function isProjectDelayed(row: {
  status: string
  expectedDeliveryAt: Date | null
  actualDeliveryAt: Date | null
}): boolean {
  if (!row.expectedDeliveryAt || row.actualDeliveryAt) {
    return false
  }
  const status = toProjectStatus(row.status)
  if (status !== 'development' && status !== 'testing') {
    return false
  }
  const days = daysUntil(row.expectedDeliveryAt)
  return days !== null && days < 0
}

export function followupToDto(row: FollowupRow) {
  return {
    id: row.id.toString(),
    code: row.followupNo,
    name: row.projectName,
    customer: row.customerName,
    contact: row.contactName ?? '',
    contactPhone: row.contactInfo ?? '',
    customerAddress: row.customerAddress ?? '',
    owner: displayName(row.owner),
    ownerId: row.owner.id.toString(),
    devStartDate: formatDate(row.developmentStartedAt),
    expectedSignDate: formatDate(row.expectedContractAt),
    contractStatus: toContractStatus(row.contractStatus),
    followStatus: toFollowStatus(row.status),
    progress: row.progress,
    zentaoUrl: row.zentaoUrl ?? '',
    remark: row.description ?? '',
    records: row.records.map((record) => ({
      id: record.id.toString(),
      time: formatDate(record.followedAt),
      person: displayName(record.follower),
      content: record.content,
      feedback: record.customerFeedback ?? '',
      nextTime: formatDate(record.nextFollowupAt),
      result: record.result ?? '',
    })),
  }
}

export function resourceToDto(row: ResourceRow) {
  return {
    id: row.id.toString(),
    name: row.resourceName,
    type: row.resourceType.code,
    typeName: row.resourceType.name,
    typeId: row.resourceType.id.toString(),
    projectId: row.project ? row.project.id.toString() : '',
    projectName: row.project?.name ?? '',
    vendor: row.provider ?? '',
    purchaseDate: formatDate(row.purchasedAt),
    expireDate: formatDate(row.expireAt),
    price: row.renewalPrice ? Number(row.renewalPrice) : 0,
    owner: displayName(row.owner),
    ownerId: row.owner.id.toString(),
    renewalStatus: toRenewalStatus(row.renewalStatus),
    remark: row.description ?? '',
    remainDays: daysUntil(row.expireAt),
  }
}

export function notificationToDto(row: {
  id: bigint
  type: string
  title: string
  content: string | null
  relatedType: string | null
  relatedId: bigint | null
  readAt: Date | null
  createdAt: Date
}) {
  return {
    id: row.id.toString(),
    type: row.type,
    title: row.title,
    content: row.content ?? '',
    target: row.relatedType ?? '',
    relatedId: row.relatedId ? row.relatedId.toString() : '',
    createdAt: formatDateTime(row.createdAt),
    read: row.readAt !== null,
  }
}

export function userToDto(row: {
  id: bigint
  username: string
  realName: string | null
  email: string | null
  phone: string | null
  status: string
  lastLoginAt: Date | null
  department: { id: bigint; name: string } | null
  userRoles: { role: { id: bigint; name: string } }[]
}) {
  return {
    id: row.id.toString(),
    username: row.username,
    realName: row.realName ?? row.username,
    roleName: row.userRoles.map((item) => item.role.name).join('、'),
    roleNames: row.userRoles.map((item) => item.role.name),
    roleIds: row.userRoles.map((item) => item.role.id.toString()),
    department: row.department?.name ?? '',
    departmentId: row.department?.id.toString() ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    status: row.status as UserStatus,
    lastLogin: formatDateTime(row.lastLoginAt),
  }
}

export function roleToDto(row: {
  id: bigint
  code: string
  name: string
  description: string | null
  dataScope: string
  isBuiltin: boolean
  userRoles: { userId: bigint }[]
  rolePermissions: { permission: { code: string } }[]
}) {
  return {
    id: row.id.toString(),
    name: row.name,
    code: row.code,
    description: row.description ?? '',
    dataScope: row.dataScope,
    memberCount: row.userRoles.length,
    builtin: row.isBuiltin,
    permissions: row.rolePermissions.map((item) => item.permission.code).sort(),
  }
}

export function tokenToDto(row: {
  id: bigint
  tokenName: string
  tokenPrefix: string | null
  scopeType: string
  expiresAt: Date | null
  lastUsedAt: Date | null
  status: string
  createdAt: Date
  permissions: { permission: { code: string } }[]
  projectScopes: { project: { projectNo: string } }[]
}) {
  const now = new Date()
  const expired = row.expiresAt !== null && row.expiresAt.getTime() < now.getTime()
  const status = row.status === 'revoked' ? 'revoked' : expired ? 'expired' : 'active'

  let projectScope = '全部项目'
  if (row.scopeType === 'owned') {
    projectScope = '负责或参与的项目'
  } else if (row.scopeType === 'specified') {
    projectScope = `指定项目（${row.projectScopes.length} 个）`
  }

  return {
    id: row.id.toString(),
    name: row.tokenName,
    prefix: row.tokenPrefix ?? '',
    scopes: row.permissions.map((item) => item.permission.code),
    projectScope,
    scopeType: row.scopeType,
    createdAt: formatDate(row.createdAt),
    expireAt: formatDate(row.expiresAt),
    lastUsedAt: formatDateTime(row.lastUsedAt),
    status,
  }
}

export const OPERATION_MODULE_LABEL: Record<string, string> = {
  project: '项目管理',
  followup: '跟进统筹',
  resource: '资源管理',
  notification: '站内通知',
  user: '用户管理',
  role: '角色权限',
  token: 'MCP Token',
  config: '系统配置',
  auth: '登录认证',
}

export function operationLogToDto(row: {
  id: bigint
  module: string
  action: string
  targetType: string | null
  targetId: bigint | null
  detail: Prisma.JsonValue
  ip: string | null
  result: string
  createdAt: Date
  user: { realName: string | null; username: string } | null
}) {
  const detail = row.detail
  const detailText =
    detail && typeof detail === 'object' && !Array.isArray(detail)
      ? String((detail as Record<string, unknown>).message ?? JSON.stringify(detail))
      : detail
        ? String(detail)
        : ''

  return {
    id: row.id.toString(),
    category: 'business' as const,
    time: formatDateTime(row.createdAt),
    user: row.user ? displayName(row.user) : '系统',
    module: OPERATION_MODULE_LABEL[row.module] ?? row.module,
    action: row.action,
    target: [row.targetType, row.targetId ? row.targetId.toString() : ''].filter(Boolean).join(' '),
    result: row.result as 'success' | 'failed',
    ip: row.ip ?? '',
    detail: detailText,
  }
}

export function mcpCallLogToDto(row: {
  id: bigint
  toolName: string
  requestParams: Prisma.JsonValue
  resultStatus: string
  errorMessage: string | null
  durationMs: number | null
  createdAt: Date
  token: {
    tokenPrefix: string | null
    user: { realName: string | null; username: string } | null
  }
}) {
  const params = row.requestParams
  const detailText = row.errorMessage
    ? row.errorMessage
    : params && typeof params === 'object' && !Array.isArray(params)
      ? String((params as Record<string, unknown>).detail ?? JSON.stringify(params))
      : params
        ? String(params)
        : ''

  return {
    id: row.id.toString(),
    category: 'mcp' as const,
    time: formatDateTime(row.createdAt),
    user: row.token.user ? displayName(row.token.user) : '系统',
    module: 'MCP 调用',
    action: row.toolName,
    target: row.toolName,
    result: (row.resultStatus === 'success' ? 'success' : 'failed') as 'success' | 'failed',
    ip: 'MCP 服务',
    detail: detailText,
    tool: row.toolName,
    duration: row.durationMs ?? 0,
    tokenPrefix: row.token.tokenPrefix ?? '',
  }
}

/** 续费基准日：max(到期日, 今天)，顺延一年 */
export function nextRenewalDate(expireAt: Date): Date {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const base = expireAt.getTime() > today.getTime() ? expireAt : today
  return addYears(base, 1)
}

/* 与后端 DTO 对齐的领域类型与展示常量 */

export type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

export interface UserOption {
  id: string
  username: string
  realName: string
  department: string
}

/* ------------------------------------------------------------------ */
/* 通用日期工具                                                         */
/* ------------------------------------------------------------------ */

const pad = (value: number) => String(value).padStart(2, '0')

/** 相对今天偏移 days 天后的日期，格式 YYYY-MM-DD */
export function shiftDate(days: number): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayText(): string {
  return shiftDate(0)
}

/** 距离目标日期剩余天数，已过期为负数；日期为空返回 null */
export function daysUntil(date: string | null | undefined): number | null {
  if (!date) {
    return null
  }
  const target = new Date(`${date}T00:00:00`)
  if (Number.isNaN(target.getTime())) {
    return null
  }
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - now.getTime()) / 86400000)
}

export function formatMoney(value: number): string {
  return `¥ ${value.toLocaleString('zh-CN')}`
}

/* ------------------------------------------------------------------ */
/* 项目                                                                 */
/* ------------------------------------------------------------------ */

export type ProjectStatus = 'development' | 'testing' | 'maintenance' | 'delivered' | 'paused'

export interface ProgressRecord {
  time: string
  progress: number
  person: string
  note: string
}

export interface Project {
  id: string
  code: string
  name: string
  customer: string
  customerContact: string
  customerPhone: string
  customerAddress: string
  category: string
  status: ProjectStatus
  owner: string
  ownerId: string
  members: string[]
  memberIds: string[]
  startDate: string
  expectedDate: string | null
  actualDate: string | null
  progress: number
  zentaoUrl: string
  remark: string
  createdAt: string
  sourceFollowupId?: string
  maintenanceStart?: string
  maintenanceEnd?: string
  maintenanceNote?: string
  delayed: boolean
  progressHistory: ProgressRecord[]
  resourceCount?: number
  sourceFollowup?: { id: string; code: string; name: string } | null
}

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; tag: TagType }> = {
  development: { label: '开发中', tag: 'primary' },
  testing: { label: '测试中', tag: 'warning' },
  maintenance: { label: '维护中', tag: 'success' },
  delivered: { label: '已交付', tag: 'info' },
  paused: { label: '已暂停', tag: 'danger' },
}

export const PROJECT_CATEGORIES = ['平台建设', '系统集成', '数据中台', '运维服务', '移动应用']

/* ------------------------------------------------------------------ */
/* 跟进项目                                                             */
/* ------------------------------------------------------------------ */

export type ContractStatus = 'unsigned' | 'signed' | 'cancelled'
export type FollowStatus = 'following' | 'converted' | 'cancelled'

export interface FollowupRecord {
  id: string
  time: string
  person: string
  content: string
  feedback: string
  nextTime: string
  result: string
}

export interface Followup {
  id: string
  code: string
  name: string
  customer: string
  contact: string
  contactPhone: string
  customerAddress: string
  owner: string
  ownerId: string
  devStartDate: string
  expectedSignDate: string
  contractStatus: ContractStatus
  followStatus: FollowStatus
  progress: number
  zentaoUrl: string
  remark: string
  records: FollowupRecord[]
  projectId?: string
  projectCode?: string
  recordCount?: number
}

export const CONTRACT_STATUS_META: Record<ContractStatus, { label: string; tag: TagType }> = {
  unsigned: { label: '未签订', tag: 'warning' },
  signed: { label: '已签订', tag: 'success' },
  cancelled: { label: '已取消', tag: 'info' },
}

export const FOLLOW_STATUS_META: Record<FollowStatus, { label: string; tag: TagType }> = {
  following: { label: '跟进中', tag: 'primary' },
  converted: { label: '已转正式项目', tag: 'success' },
  cancelled: { label: '已取消', tag: 'info' },
}

/* ------------------------------------------------------------------ */
/* 资源                                                                 */
/* ------------------------------------------------------------------ */

export type ResourceType = 'server' | 'domain' | 'database' | 'oss' | 'security' | 'ssl' | 'other'
export type RenewalStatus = 'pending' | 'renewed' | 'stopped'

export interface ResourceItem {
  id: string
  name: string
  type: string
  typeName: string
  typeId: string
  projectId: string
  projectName: string
  vendor: string
  purchaseDate: string
  expireDate: string
  price: number
  owner: string
  ownerId: string
  renewalStatus: RenewalStatus
  remark: string
  remainDays: number | null
}

export const RESOURCE_TYPE_META: Record<string, { label: string; tag: TagType }> = {
  server: { label: '服务器', tag: 'primary' },
  domain: { label: '域名', tag: 'info' },
  database: { label: '数据库', tag: 'success' },
  oss: { label: '对象存储', tag: 'warning' },
  security: { label: '安防服务', tag: 'danger' },
  ssl: { label: 'SSL 证书', tag: 'primary' },
  other: { label: '其他', tag: 'info' },
}

export const RENEWAL_STATUS_META: Record<RenewalStatus, { label: string; tag: TagType }> = {
  pending: { label: '待续费', tag: 'warning' },
  renewed: { label: '已续费', tag: 'success' },
  stopped: { label: '不再续费', tag: 'info' },
}

export interface ResourceTypeOption {
  id: string
  code: string
  name: string
}

/* ------------------------------------------------------------------ */
/* 站内通知                                                             */
/* ------------------------------------------------------------------ */

export type NotificationType = 'resource' | 'project' | 'followup' | 'system'

export interface NotificationItem {
  id: string
  type: NotificationType
  title: string
  content: string
  target: string
  relatedId: string
  createdAt: string
  read: boolean
}

export const NOTIFICATION_TYPE_META: Record<NotificationType, { label: string; tag: TagType }> = {
  resource: { label: '资源提醒', tag: 'warning' },
  project: { label: '项目动态', tag: 'primary' },
  followup: { label: '跟进提醒', tag: 'success' },
  system: { label: '系统消息', tag: 'info' },
}

/* ------------------------------------------------------------------ */
/* 用户与角色                                                           */
/* ------------------------------------------------------------------ */

export type UserStatus = 'active' | 'disabled'

export interface UserItem {
  id: string
  username: string
  realName: string
  roleName: string
  roleNames: string[]
  roleIds: string[]
  department: string
  departmentId: string
  phone: string
  email: string
  status: UserStatus
  lastLogin: string
}

export interface DepartmentItem {
  id: string
  name: string
  code: string
}

export type DataScope = 'all' | 'department' | 'self' | 'assigned'

export const DATA_SCOPE_META: Record<DataScope, string> = {
  all: '全部数据',
  department: '本部门数据',
  self: '本人负责或参与的数据',
  assigned: '指定项目数据',
}

export interface RoleItem {
  id: string
  name: string
  code: string
  description: string
  dataScope: DataScope
  memberCount: number
  builtin: boolean
  permissions: string[]
}

export interface PermissionItem {
  value: string
  label: string
}

export interface PermissionGroup {
  key: string
  label: string
  items: PermissionItem[]
}

/* ------------------------------------------------------------------ */
/* MCP Token 与日志                                                     */
/* ------------------------------------------------------------------ */

export type TokenStatus = 'active' | 'expired' | 'revoked'

export interface McpTokenItem {
  id: string
  name: string
  prefix: string
  scopes: string[]
  projectScope: string
  scopeType: string
  createdAt: string
  expireAt: string
  lastUsedAt: string
  status: TokenStatus
}

export const TOKEN_STATUS_META: Record<TokenStatus, { label: string; tag: TagType }> = {
  active: { label: '有效', tag: 'success' },
  expired: { label: '已过期', tag: 'info' },
  revoked: { label: '已撤销', tag: 'danger' },
}

export type LogCategory = 'business' | 'mcp'
export type LogResult = 'success' | 'failed'

export interface OperationLog {
  id: string
  category: LogCategory
  time: string
  user: string
  module: string
  action: string
  target: string
  result: LogResult
  ip: string
  detail: string
  tool?: string
  duration?: number
  tokenPrefix?: string
}

export interface SystemConfig {
  codePrefix: string
  codeSeparator: string
  codeYear: string
  serialLength: number
  reminderDays: number[]
  scanTime: string
  channels: string[]
  extraReceivers: string[]
}

export interface DashboardStats {
  total: number
  development: number
  maintenance: number
  following: number
  expiring: number
  expired: number
  delayed: number
}

export interface DashboardData {
  stats: DashboardStats
  avgProgress: number
  myProjects: Project[]
  pendingFollowups: Followup[]
  recentNotifications: NotificationItem[]
  unreadCount: number
}

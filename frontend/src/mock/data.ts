import { reactive } from 'vue'

/* ------------------------------------------------------------------ */
/* 通用类型与日期工具                                                    */
/* ------------------------------------------------------------------ */

export type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

const pad = (value: number) => String(value).padStart(2, '0')

/** 相对今天偏移 days 天后的日期，格式 YYYY-MM-DD */
export function shiftDate(days: number): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 相对当前时间偏移 hoursAgo 小时的时间，格式 YYYY-MM-DD HH:mm */
export function shiftDateTime(hoursAgo: number): string {
  const date = new Date()
  date.setHours(date.getHours() - hoursAgo)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function todayText(): string {
  return shiftDate(0)
}

/** 距离目标日期还有多少天，已过期为负数；日期为空返回 null */
export function daysUntil(date: string | null): number | null {
  if (!date) {
    return null
  }
  const target = new Date(`${date}T00:00:00`)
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

export interface Project {
  id: number
  code: string
  name: string
  customer: string
  customerContact: string
  customerPhone: string
  customerAddress: string
  category: string
  status: ProjectStatus
  owner: string
  members: string[]
  startDate: string
  expectedDate: string | null
  actualDate: string | null
  progress: number
  zentaoUrl: string
  remark: string
  createdAt: string
  sourceFollowupId?: number
  maintenanceStart?: string
  maintenanceEnd?: string
  maintenanceNote?: string
  progressHistory?: ProgressRecord[]
}

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; tag: TagType }> = {
  development: { label: '开发中', tag: 'primary' },
  testing: { label: '测试中', tag: 'warning' },
  maintenance: { label: '维护中', tag: 'success' },
  delivered: { label: '已交付', tag: 'info' },
  paused: { label: '已暂停', tag: 'danger' },
}

export const PROJECT_CATEGORIES = ['平台建设', '系统集成', '数据中台', '运维服务', '移动应用']

export const PROJECT_OWNERS = ['陈默', '林晓', '周凯', '苏芮']

export const TEAM_MEMBERS = ['陈默', '林晓', '周凯', '苏芮', '何静', '孙浩', '李娜', '赵磊']

const zentao = (id: number) => `https://zentao.example.com/project-view-${id}.html`

export const projects = reactive<Project[]>([
  {
    id: 1,
    code: 'P2026-001',
    name: '智慧园区综合管理平台',
    customer: '华东智谷集团',
    customerContact: '张伟',
    customerPhone: '13800138001',
    customerAddress: '上海市浦东新区智谷路 88 号',
    category: '平台建设',
    status: 'development',
    owner: '陈默',
    members: ['陈默', '林晓', '周凯'],
    startDate: shiftDate(-120),
    expectedDate: shiftDate(18),
    actualDate: null,
    progress: 68,
    zentaoUrl: zentao(101),
    remark: '一期包含门禁、能耗、访客三个子系统，二期接入停车与消防。',
    createdAt: shiftDate(-126),
  },
  {
    id: 2,
    code: 'P2026-002',
    name: '医院随访管理系统',
    customer: '市第三人民医院',
    customerContact: '李静',
    customerPhone: '13900227312',
    customerAddress: '本市和平区健康路 12 号',
    category: '系统集成',
    status: 'testing',
    owner: '林晓',
    members: ['林晓', '何静'],
    startDate: shiftDate(-98),
    expectedDate: shiftDate(-6),
    actualDate: null,
    progress: 92,
    zentaoUrl: zentao(102),
    remark: '等待院方信息科完成等保测评后进入验收。',
    createdAt: shiftDate(-100),
  },
  {
    id: 3,
    code: 'P2026-003',
    name: '零售会员中台',
    customer: '星野零售',
    customerContact: '王倩',
    customerPhone: '13788912045',
    customerAddress: '杭州市滨江区星光大道 66 号',
    category: '数据中台',
    status: 'development',
    owner: '周凯',
    members: ['周凯', '孙浩'],
    startDate: shiftDate(-66),
    expectedDate: shiftDate(45),
    actualDate: null,
    progress: 41,
    zentaoUrl: zentao(103),
    remark: '由跟进项目 F2026-003 转化，保留原始跟进记录。',
    createdAt: shiftDate(-66),
    sourceFollowupId: 3,
  },
  {
    id: 4,
    code: 'P2026-004',
    name: '城投资产数字化平台',
    customer: '滨江城投',
    customerContact: '刘洋',
    customerPhone: '13655027788',
    customerAddress: '南京市建邺区滨江大道 200 号',
    category: '平台建设',
    status: 'development',
    owner: '陈默',
    members: ['陈默', '苏芮', '何静'],
    startDate: shiftDate(-156),
    expectedDate: shiftDate(-12),
    actualDate: null,
    progress: 77,
    zentaoUrl: zentao(104),
    remark: '客户新增资产盘点点位，预计交付时间需要重新确认。',
    createdAt: shiftDate(-160),
  },
  {
    id: 5,
    code: 'P2026-005',
    name: '政务一网通办门户',
    customer: '区行政审批局',
    customerContact: '赵敏',
    customerPhone: '02166881200',
    customerAddress: '本市政务服务中心 3 号楼',
    category: '运维服务',
    status: 'maintenance',
    owner: '苏芮',
    members: ['苏芮', '周凯'],
    startDate: shiftDate(-420),
    expectedDate: shiftDate(-300),
    actualDate: shiftDate(-302),
    progress: 100,
    zentaoUrl: zentao(105),
    remark: '已进入维保期，按季度巡检并处理工单。',
    createdAt: shiftDate(-430),
    maintenanceStart: shiftDate(-300),
    maintenanceEnd: shiftDate(65),
    maintenanceNote: '季度巡检、证书续期与安全加固，工作日 2 小时响应。',
  },
  {
    id: 6,
    code: 'P2026-006',
    name: '制造执行 MES 看板',
    customer: '恒远制造',
    customerContact: '孙建国',
    customerPhone: '13509213344',
    customerAddress: '苏州市吴中区恒远工业园',
    category: '系统集成',
    status: 'maintenance',
    owner: '周凯',
    members: ['周凯', '孙浩'],
    startDate: shiftDate(-380),
    expectedDate: shiftDate(-190),
    actualDate: shiftDate(-185),
    progress: 100,
    zentaoUrl: zentao(106),
    remark: '产线新增两条，看板配置同步调整。',
    createdAt: shiftDate(-390),
    maintenanceStart: shiftDate(-185),
    maintenanceEnd: shiftDate(180),
    maintenanceNote: '每月一次现场巡检，产线换型时支持远程配置。',
  },
  {
    id: 7,
    code: 'P2026-007',
    name: '校园一卡通升级',
    customer: '育才中学',
    customerContact: '周敏',
    customerPhone: '05126766889',
    customerAddress: '苏州市姑苏区育才路 18 号',
    category: '系统集成',
    status: 'delivered',
    owner: '林晓',
    members: ['林晓', '孙浩'],
    startDate: shiftDate(-140),
    expectedDate: shiftDate(-25),
    actualDate: shiftDate(-20),
    progress: 100,
    zentaoUrl: zentao(107),
    remark: '已完成验收并移交运维，合同尾款已确认。',
    createdAt: shiftDate(-145),
  },
  {
    id: 8,
    code: 'P2026-008',
    name: '供应链协同平台',
    customer: '海拓供应链',
    customerContact: '吴磊',
    customerPhone: '18821005566',
    customerAddress: '宁波市北仑区海拓大厦 9 层',
    category: '平台建设',
    status: 'development',
    owner: '苏芮',
    members: ['苏芮', '何静', '李娜'],
    startDate: shiftDate(-40),
    expectedDate: shiftDate(70),
    actualDate: null,
    progress: 33,
    zentaoUrl: zentao(108),
    remark: '对接客户现有 ERP，接口联调排期在两周后。',
    createdAt: shiftDate(-42),
  },
  {
    id: 9,
    code: 'P2026-009',
    name: '能源能耗监测系统',
    customer: '绿源能源',
    customerContact: '郑涛',
    customerPhone: '18677129080',
    customerAddress: '合肥市高新区绿源产业园',
    category: '数据中台',
    status: 'testing',
    owner: '陈默',
    members: ['陈默', '何静'],
    startDate: shiftDate(-110),
    expectedDate: shiftDate(9),
    actualDate: null,
    progress: 88,
    zentaoUrl: zentao(109),
    remark: '试点厂区数据已接入，正在压测采集网关。',
    createdAt: shiftDate(-112),
  },
  {
    id: 10,
    code: 'P2026-010',
    name: '企业知识库问答',
    customer: '集团内部',
    customerContact: '林晓',
    customerPhone: '13800001010',
    customerAddress: '集团总部 6 层信息中心',
    category: '移动应用',
    status: 'development',
    owner: '林晓',
    members: ['林晓', '周凯', '李娜'],
    startDate: shiftDate(-35),
    expectedDate: shiftDate(30),
    actualDate: null,
    progress: 55,
    zentaoUrl: zentao(110),
    remark: '内部试点，先接入制度库与项目文档两类知识。',
    createdAt: shiftDate(-36),
  },
  {
    id: 11,
    code: 'P2026-011',
    name: '药店连锁收银中台',
    customer: '康泽医药',
    customerContact: '陈雪',
    customerPhone: '13911886622',
    customerAddress: '广州市天河区康泽大厦 12 层',
    category: '系统集成',
    status: 'maintenance',
    owner: '周凯',
    members: ['周凯', '苏芮'],
    startDate: shiftDate(-500),
    expectedDate: shiftDate(-270),
    actualDate: shiftDate(-268),
    progress: 100,
    zentaoUrl: zentao(111),
    remark: '门店数量持续增加，按门店批量下发配置。',
    createdAt: shiftDate(-510),
    maintenanceStart: shiftDate(-268),
    maintenanceEnd: shiftDate(90),
    maintenanceNote: '门店新增配置、支付通道巡检与对账异常处理。',
  },
  {
    id: 12,
    code: 'P2026-012',
    name: '文旅票务小程序',
    customer: '山水文旅',
    customerContact: '何文',
    customerPhone: '13755663300',
    customerAddress: '成都市武侯区山水文旅中心',
    category: '移动应用',
    status: 'paused',
    owner: '苏芮',
    members: ['苏芮', '李娜'],
    startDate: shiftDate(-80),
    expectedDate: shiftDate(120),
    actualDate: null,
    progress: 24,
    zentaoUrl: zentao(112),
    remark: '客户预算审批未完成，暂停开发等待确认。',
    createdAt: shiftDate(-82),
  },
])

/** 判断项目是否延期：开发中/测试中、有预计交付日期、尚未交付且已超期 */
export function isDelayed(project: Project): boolean {
  if (!project.expectedDate || project.actualDate) {
    return false
  }
  if (project.status !== 'development' && project.status !== 'testing') {
    return false
  }
  const days = daysUntil(project.expectedDate)
  return days !== null && days < 0
}

export interface ProgressRecord {
  time: string
  progress: number
  person: string
  note: string
}

export function projectProgressHistory(project: Project): ProgressRecord[] {
  if (project.progressHistory?.length) {
    return project.progressHistory
  }
  const notes = ['完成需求评审与原型确认', '核心模块开发完成', '联调与内部验收', '当前最新进度']
  const ratios = [0.22, 0.52, 0.8, 1]
  const span = Math.max(20, Math.round((project.progress / 100) * 90))
  return ratios.map((ratio, index) => ({
    time: shiftDate(-span + Math.round((span / 3) * index)),
    progress: Math.max(1, Math.round(project.progress * ratio)),
    person: project.owner,
    note: notes[index],
  }))
}

export interface ProjectLog {
  time: string
  user: string
  action: string
  note: string
}

export function projectLogs(project: Project): ProjectLog[] {
  const history = projectProgressHistory(project)
  return history
    .slice()
    .reverse()
    .map((record, index) => ({
      time: `${record.time} 10:${pad(12 + index * 7)}`,
      user: record.person,
      action: index === 0 ? '更新项目进度' : '维护项目资料',
      note: index === 0 ? `进度调整为 ${record.progress}%` : record.note,
    }))
}

export function nextProjectCode(): string {
  const year = new Date().getFullYear()
  const max = projects.reduce((current, project) => {
    const serial = Number(project.code.split('-')[1])
    return Number.isFinite(serial) ? Math.max(current, serial) : current
  }, 0)
  return `P${year}-${String(max + 1).padStart(3, '0')}`
}

/* ------------------------------------------------------------------ */
/* 跟进项目                                                             */
/* ------------------------------------------------------------------ */

export type ContractStatus = 'unsigned' | 'signed' | 'cancelled'
export type FollowStatus = 'following' | 'converted' | 'cancelled'

export interface FollowupRecord {
  id: number
  time: string
  person: string
  content: string
  feedback: string
  nextTime: string
  result: string
}

export interface Followup {
  id: number
  code: string
  name: string
  customer: string
  contact: string
  contactPhone: string
  customerAddress: string
  owner: string
  devStartDate: string
  expectedSignDate: string
  contractStatus: ContractStatus
  followStatus: FollowStatus
  progress: number
  zentaoUrl: string
  remark: string
  records: FollowupRecord[]
  projectId?: number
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

export const followups = reactive<Followup[]>([
  {
    id: 1,
    code: 'F2026-001',
    name: '智慧水务调度平台',
    customer: '江南水务',
    contact: '张工',
    contactPhone: '138****2046',
    customerAddress: '杭州市西湖区江南水务大厦 8 层',
    owner: '林晓',
    devStartDate: shiftDate(-40),
    expectedSignDate: shiftDate(15),
    contractStatus: 'unsigned',
    followStatus: 'following',
    progress: 46,
    zentaoUrl: zentao(201),
    remark: '客户已完成内部立项，合同条款在法务审核。',
    records: [
      {
        id: 1,
        time: shiftDate(-38),
        person: '林晓',
        content: '确认一期调度与告警范围，同步开发排期。',
        feedback: '客户认可排期，要求先出大屏原型。',
        nextTime: shiftDate(-30),
        result: '待客户内部评审',
      },
      {
        id: 2,
        time: shiftDate(-21),
        person: '林晓',
        content: '提交大屏原型与报价明细。',
        feedback: '报价无异议，合同流转至法务。',
        nextTime: shiftDate(2),
        result: '进入合同流程',
      },
      {
        id: 3,
        time: shiftDate(-4),
        person: '李娜',
        content: '确认合同盖章时间与开票信息。',
        feedback: '预计两周内完成签署。',
        nextTime: shiftDate(7),
        result: '持续跟进',
      },
    ],
  },
  {
    id: 2,
    code: 'F2026-002',
    name: '智慧社区门禁改造',
    customer: '和顺物业',
    contact: '李经理',
    contactPhone: '139****8812',
    customerAddress: '本市和顺路 66 号和顺物业服务中心',
    owner: '苏芮',
    devStartDate: shiftDate(-26),
    expectedSignDate: shiftDate(5),
    contractStatus: 'unsigned',
    followStatus: 'following',
    progress: 30,
    zentaoUrl: zentao(202),
    remark: '现场设备型号待确认，先按标准门禁方案推进。',
    records: [
      {
        id: 1,
        time: shiftDate(-24),
        person: '苏芮',
        content: '现场勘查三个小区门禁点位。',
        feedback: '希望保留现有闸机，仅更换控制器。',
        nextTime: shiftDate(-10),
        result: '待设备清单确认',
      },
      {
        id: 2,
        time: shiftDate(-9),
        person: '苏芮',
        content: '提交控制器兼容清单与分阶段实施计划。',
        feedback: '客户正在比价，预计本周反馈。',
        nextTime: shiftDate(3),
        result: '待商务确认',
      },
    ],
  },
  {
    id: 3,
    code: 'F2026-003',
    name: '零售会员中台',
    customer: '星野零售',
    contact: '周女士',
    contactPhone: '137****6630',
    customerAddress: '杭州市滨江区星光大道 66 号',
    owner: '周凯',
    devStartDate: shiftDate(-72),
    expectedSignDate: shiftDate(-20),
    contractStatus: 'signed',
    followStatus: 'converted',
    progress: 41,
    zentaoUrl: zentao(203),
    remark: '已转为正式项目 P2026-003，原跟进记录全部保留。',
    projectId: 3,
    records: [
      {
        id: 1,
        time: shiftDate(-70),
        person: '周凯',
        content: '梳理会员等级、积分与权益规则。',
        feedback: '客户补充了跨店积分需求。',
        nextTime: shiftDate(-55),
        result: '范围确认',
      },
      {
        id: 2,
        time: shiftDate(-46),
        person: '周凯',
        content: '完成技术方案与接口清单评审。',
        feedback: '通过评审，进入合同签署。',
        nextTime: shiftDate(-24),
        result: '方案通过',
      },
      {
        id: 3,
        time: shiftDate(-22),
        person: '李娜',
        content: '合同签署完成，发起转正式项目。',
        feedback: '客户确认项目负责人为周凯。',
        nextTime: shiftDate(-18),
        result: '已转正式项目',
      },
    ],
  },
  {
    id: 4,
    code: 'F2026-004',
    name: '物流车队调度系统',
    customer: '顺捷物流',
    contact: '王队长',
    contactPhone: '136****4471',
    customerAddress: '宁波市鄞州区顺捷物流园 3 号库',
    owner: '赵磊',
    devStartDate: shiftDate(-60),
    expectedSignDate: shiftDate(-8),
    contractStatus: 'cancelled',
    followStatus: 'cancelled',
    progress: 12,
    zentaoUrl: zentao(204),
    remark: '客户选择外部标准化 SaaS，暂停合作。',
    records: [
      {
        id: 1,
        time: shiftDate(-58),
        person: '赵磊',
        content: '首次需求沟通，确认车辆定位与排班需求。',
        feedback: '客户希望先试用两周。',
        nextTime: shiftDate(-44),
        result: '进入试用',
      },
      {
        id: 2,
        time: shiftDate(-12),
        person: '赵磊',
        content: '跟进试用反馈与采购决策。',
        feedback: '客户已采购外部标准产品，项目取消。',
        nextTime: '',
        result: '已取消',
      },
    ],
  },
  {
    id: 5,
    code: 'F2026-005',
    name: '养老机构健康档案',
    customer: '颐和养老',
    contact: '刘主任',
    contactPhone: '135****9903',
    customerAddress: '本市颐和路 18 号颐和养老院',
    owner: '林晓',
    devStartDate: shiftDate(-48),
    expectedSignDate: shiftDate(21),
    contractStatus: 'unsigned',
    followStatus: 'following',
    progress: 62,
    zentaoUrl: zentao(205),
    remark: '一期先做档案与用药提醒，硬件对接二期。',
    records: [
      {
        id: 1,
        time: shiftDate(-46),
        person: '林晓',
        content: '调研护理记录与用药提醒流程。',
        feedback: '需要适配移动端查房。',
        nextTime: shiftDate(-28),
        result: '需求确认',
      },
      {
        id: 2,
        time: shiftDate(-27),
        person: '林晓',
        content: '演示健康档案原型与移动端查房页面。',
        feedback: '整体满意，要求增加家属端只读入口。',
        nextTime: shiftDate(-6),
        result: '待补充范围',
      },
      {
        id: 3,
        time: shiftDate(-5),
        person: '李娜',
        content: '更新报价，补充家属端工作量。',
        feedback: '客户内部走采购流程。',
        nextTime: shiftDate(9),
        result: '待采购审批',
      },
    ],
  },
  {
    id: 6,
    code: 'F2026-006',
    name: '农业物联网监测',
    customer: '沃野农业',
    contact: '陈场长',
    contactPhone: '133****1178',
    customerAddress: '潍坊市寒亭区沃野农业示范园',
    owner: '苏芮',
    devStartDate: shiftDate(-15),
    expectedSignDate: shiftDate(-4),
    contractStatus: 'unsigned',
    followStatus: 'following',
    progress: 18,
    zentaoUrl: zentao(206),
    remark: '预计签约时间已过，等待客户确认传感器采购。',
    records: [
      {
        id: 1,
        time: shiftDate(-14),
        person: '苏芮',
        content: '确认大棚温湿度与土壤墒情采集点位。',
        feedback: '客户希望先接入两个示范棚。',
        nextTime: shiftDate(-3),
        result: '待试点确认',
      },
      {
        id: 2,
        time: shiftDate(-2),
        person: '苏芮',
        content: '跟进传感器采购进度与合同时间。',
        feedback: '采购流程延后，预计下月确认。',
        nextTime: shiftDate(6),
        result: '预计签约延期',
      },
    ],
  },
])

export function nextFollowupCode(): string {
  const year = new Date().getFullYear()
  const max = followups.reduce((current, item) => {
    const serial = Number(item.code.split('-')[1])
    return Number.isFinite(serial) ? Math.max(current, serial) : current
  }, 0)
  return `F${year}-${String(max + 1).padStart(3, '0')}`
}

/* ------------------------------------------------------------------ */
/* 资源                                                                 */
/* ------------------------------------------------------------------ */

export type ResourceType = 'server' | 'domain' | 'database' | 'oss' | 'security' | 'ssl' | 'other'
export type RenewalStatus = 'pending' | 'renewed' | 'stopped'

export interface ResourceItem {
  id: number
  name: string
  type: ResourceType
  projectName: string
  vendor: string
  purchaseDate: string
  expireDate: string
  price: number
  owner: string
  renewalStatus: RenewalStatus
  remark: string
}

export const RESOURCE_TYPE_META: Record<ResourceType, { label: string; tag: TagType }> = {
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

export const resources = reactive<ResourceItem[]>([
  {
    id: 1,
    name: '园区生产服务器 A',
    type: 'server',
    projectName: '智慧园区综合管理平台',
    vendor: '阿里云',
    purchaseDate: shiftDate(-700),
    expireDate: shiftDate(-12),
    price: 12800,
    owner: '陈默',
    renewalStatus: 'pending',
    remark: '8C16G 生产节点，已过期，需尽快续费。',
  },
  {
    id: 2,
    name: '智慧园区域名',
    type: 'domain',
    projectName: '智慧园区综合管理平台',
    vendor: '阿里云',
    purchaseDate: shiftDate(-730),
    expireDate: shiftDate(-3),
    price: 120,
    owner: '陈默',
    renewalStatus: 'pending',
    remark: '主域名，已过期 3 天。',
  },
  {
    id: 3,
    name: '医院随访数据库',
    type: 'database',
    projectName: '医院随访管理系统',
    vendor: '腾讯云',
    purchaseDate: shiftDate(-365),
    expireDate: shiftDate(1),
    price: 9600,
    owner: '林晓',
    renewalStatus: 'pending',
    remark: 'MySQL 高可用实例，明天到期。',
  },
  {
    id: 4,
    name: '零售会员 OSS',
    type: 'oss',
    projectName: '零售会员中台',
    vendor: '阿里云',
    purchaseDate: shiftDate(-300),
    expireDate: shiftDate(3),
    price: 2400,
    owner: '周凯',
    renewalStatus: 'pending',
    remark: '存储会员头像与营销素材。',
  },
  {
    id: 5,
    name: '城投平台 SSL 证书',
    type: 'ssl',
    projectName: '城投资产数字化平台',
    vendor: 'DigiCert',
    purchaseDate: shiftDate(-360),
    expireDate: shiftDate(7),
    price: 1800,
    owner: '陈默',
    renewalStatus: 'pending',
    remark: '通配符证书，覆盖主域与接口域。',
  },
  {
    id: 6,
    name: '政务门户安防服务',
    type: 'security',
    projectName: '政务一网通办门户',
    vendor: '奇安信',
    purchaseDate: shiftDate(-200),
    expireDate: shiftDate(15),
    price: 6800,
    owner: '苏芮',
    renewalStatus: 'renewed',
    remark: 'WAF 与堡垒机套餐，已完成续费。',
  },
  {
    id: 7,
    name: '制造看板数据库',
    type: 'database',
    projectName: '制造执行 MES 看板',
    vendor: '华为云',
    purchaseDate: shiftDate(-330),
    expireDate: shiftDate(29),
    price: 7200,
    owner: '周凯',
    renewalStatus: 'pending',
    remark: '产线看板读写库。',
  },
  {
    id: 8,
    name: '校园一卡通域名',
    type: 'domain',
    projectName: '校园一卡通升级',
    vendor: '腾讯云',
    purchaseDate: shiftDate(-900),
    expireDate: shiftDate(40),
    price: 90,
    owner: '林晓',
    renewalStatus: 'renewed',
    remark: '已续费三年。',
  },
  {
    id: 9,
    name: '供应链服务器',
    type: 'server',
    projectName: '供应链协同平台',
    vendor: '腾讯云',
    purchaseDate: shiftDate(-120),
    expireDate: shiftDate(60),
    price: 15600,
    owner: '苏芮',
    renewalStatus: 'pending',
    remark: '4C8G 测试与预发共用。',
  },
  {
    id: 10,
    name: '能源监测 OSS',
    type: 'oss',
    projectName: '能源能耗监测系统',
    vendor: '华为云',
    purchaseDate: shiftDate(-240),
    expireDate: shiftDate(120),
    price: 3200,
    owner: '陈默',
    renewalStatus: 'renewed',
    remark: '采集数据归档桶。',
  },
  {
    id: 11,
    name: '知识库服务器',
    type: 'server',
    projectName: '企业知识库问答',
    vendor: '阿里云',
    purchaseDate: shiftDate(-90),
    expireDate: shiftDate(200),
    price: 9800,
    owner: '林晓',
    renewalStatus: 'renewed',
    remark: '向量检索与模型服务共用。',
  },
  {
    id: 12,
    name: '药店收银 SSL 证书',
    type: 'ssl',
    projectName: '药店连锁收银中台',
    vendor: '亚洲诚信',
    purchaseDate: shiftDate(-410),
    expireDate: shiftDate(-45),
    price: 1600,
    owner: '周凯',
    renewalStatus: 'stopped',
    remark: '门店已切换统一网关，不再单独续费。',
  },
  {
    id: 13,
    name: '文旅票务域名',
    type: 'domain',
    projectName: '文旅票务小程序',
    vendor: '阿里云',
    purchaseDate: shiftDate(-350),
    expireDate: shiftDate(9),
    price: 110,
    owner: '苏芮',
    renewalStatus: 'pending',
    remark: '项目暂停中，域名仍需保留。',
  },
  {
    id: 14,
    name: '海拓供应链数据库',
    type: 'database',
    projectName: '供应链协同平台',
    vendor: '腾讯云',
    purchaseDate: shiftDate(-30),
    expireDate: shiftDate(365),
    price: 8400,
    owner: '苏芮',
    renewalStatus: 'renewed',
    remark: 'PostgreSQL 主从实例。',
  },
])

/* ------------------------------------------------------------------ */
/* 站内通知                                                             */
/* ------------------------------------------------------------------ */

export type NotificationType = 'resource' | 'project' | 'followup' | 'system'

export interface NotificationItem {
  id: number
  type: NotificationType
  title: string
  content: string
  target: string
  createdAt: string
  read: boolean
}

export const NOTIFICATION_TYPE_META: Record<NotificationType, { label: string; tag: TagType }> = {
  resource: { label: '资源提醒', tag: 'warning' },
  project: { label: '项目动态', tag: 'primary' },
  followup: { label: '跟进提醒', tag: 'success' },
  system: { label: '系统消息', tag: 'info' },
}

export const notifications = reactive<NotificationItem[]>([
  {
    id: 1,
    type: 'resource',
    title: '资源已过期：园区生产服务器 A',
    content: '所属项目「智慧园区综合管理平台」的生产服务器已过期 12 天，请立即处理，避免影响线上服务。',
    target: '智慧园区综合管理平台',
    createdAt: shiftDateTime(1),
    read: false,
  },
  {
    id: 2,
    type: 'resource',
    title: 'SSL 证书 7 天内到期',
    content: '城投平台 SSL 证书将于 7 天后到期，资源负责人：陈默。',
    target: '城投资产数字化平台',
    createdAt: shiftDateTime(3),
    read: false,
  },
  {
    id: 3,
    type: 'project',
    title: '项目延期提醒：城投资产数字化平台',
    content: '项目已超过预计交付日期 12 天且尚未交付，请确认最新交付计划。',
    target: 'P2026-004',
    createdAt: shiftDateTime(5),
    read: false,
  },
  {
    id: 4,
    type: 'followup',
    title: '跟进项目即将到预计签约时间',
    content: '「智慧水务调度平台」预计 15 天后签约，当前合同状态：未签订。',
    target: 'F2026-001',
    createdAt: shiftDateTime(8),
    read: false,
  },
  {
    id: 5,
    type: 'system',
    title: '角色权限已更新',
    content: '「项目管理员」角色新增了资源管理权限，涉及 4 名成员。',
    target: '角色与权限',
    createdAt: shiftDateTime(20),
    read: true,
  },
  {
    id: 6,
    type: 'project',
    title: '项目进度更新：智慧园区综合管理平台',
    content: '陈默将项目进度从 62% 调整为 68%，备注：访客子系统联调完成。',
    target: 'P2026-001',
    createdAt: shiftDateTime(26),
    read: true,
  },
  {
    id: 7,
    type: 'resource',
    title: '资源 30 天内到期提醒',
    content: '制造看板数据库将于 29 天后到期，续费状态：待续费。',
    target: '制造执行 MES 看板',
    createdAt: shiftDateTime(30),
    read: false,
  },
  {
    id: 8,
    type: 'system',
    title: '异地登录提醒',
    content: '账号 manager 于 10:42 从新设备登录，如非本人操作请及时修改密码。',
    target: '登录安全',
    createdAt: shiftDateTime(50),
    read: true,
  },
  {
    id: 9,
    type: 'project',
    title: '项目已交付：校园一卡通升级',
    content: '项目已完成验收并标记为已交付，实际交付日期为 20 天前。',
    target: 'P2026-007',
    createdAt: shiftDateTime(72),
    read: true,
  },
  {
    id: 10,
    type: 'resource',
    title: '资源已续费：制造看板数据库',
    content: '政务门户安防服务已完成续费，新的到期日期已更新。',
    target: '政务一网通办门户',
    createdAt: shiftDateTime(96),
    read: true,
  },
])

/* ------------------------------------------------------------------ */
/* 用户、角色与权限                                                      */
/* ------------------------------------------------------------------ */

export type UserStatus = 'active' | 'disabled'

export interface UserItem {
  id: number
  username: string
  realName: string
  roleName: string
  department: string
  phone: string
  email: string
  status: UserStatus
  lastLogin: string
}

export const users = reactive<UserItem[]>([
  {
    id: 1,
    username: 'admin',
    realName: '系统管理员',
    roleName: '超级管理员',
    department: '系统管理部',
    phone: '138****0001',
    email: 'admin@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(1),
  },
  {
    id: 2,
    username: 'manager',
    realName: '王经理',
    roleName: '项目管理员',
    department: '项目管理部',
    phone: '138****0002',
    email: 'manager@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(2),
  },
  {
    id: 3,
    username: 'chenmo',
    realName: '陈默',
    roleName: '项目经理',
    department: '交付一部',
    phone: '138****0003',
    email: 'chenmo@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(4),
  },
  {
    id: 4,
    username: 'linxiao',
    realName: '林晓',
    roleName: '项目经理',
    department: '交付二部',
    phone: '138****0004',
    email: 'linxiao@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(6),
  },
  {
    id: 5,
    username: 'zhoukai',
    realName: '周凯',
    roleName: '开发工程师',
    department: '研发中心',
    phone: '138****0005',
    email: 'zhoukai@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(9),
  },
  {
    id: 6,
    username: 'surui',
    realName: '苏芮',
    roleName: '运维人员',
    department: '运维中心',
    phone: '138****0006',
    email: 'surui@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(12),
  },
  {
    id: 7,
    username: 'lina',
    realName: '李娜',
    roleName: '普通员工',
    department: '商务部',
    phone: '138****0007',
    email: 'lina@projectos.local',
    status: 'active',
    lastLogin: shiftDateTime(28),
  },
  {
    id: 8,
    username: 'zhaolei',
    realName: '赵磊',
    roleName: '跟进人员',
    department: '商务部',
    phone: '138****0008',
    email: 'zhaolei@projectos.local',
    status: 'disabled',
    lastLogin: shiftDateTime(240),
  },
])

export interface PermissionItem {
  value: string
  label: string
}

export interface PermissionGroup {
  key: string
  label: string
  items: PermissionItem[]
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    key: 'project',
    label: '项目管理',
    items: [
      { value: 'project:read', label: '查看项目' },
      { value: 'project:create', label: '新增项目' },
      { value: 'project:update', label: '修改项目' },
      { value: 'project:delete', label: '删除项目' },
      { value: 'project:coordinate', label: '项目统筹' },
    ],
  },
  {
    key: 'followup',
    label: '跟进统筹',
    items: [
      { value: 'followup:read', label: '查看跟进' },
      { value: 'followup:create', label: '新增跟进' },
      { value: 'followup:update', label: '修改跟进' },
      { value: 'followup:convert', label: '转正式项目' },
    ],
  },
  {
    key: 'resource',
    label: '资源管理',
    items: [
      { value: 'resource:read', label: '查看资源' },
      { value: 'resource:create', label: '新增资源' },
      { value: 'resource:update', label: '修改资源' },
      { value: 'resource:delete', label: '删除资源' },
    ],
  },
  {
    key: 'notification',
    label: '站内通知',
    items: [
      { value: 'notification:read', label: '查看通知' },
      { value: 'notification:manage', label: '通知规则管理' },
    ],
  },
  {
    key: 'system',
    label: '系统管理',
    items: [
      { value: 'system:user', label: '用户管理' },
      { value: 'system:role', label: '角色管理' },
      { value: 'system:token', label: 'MCP Token' },
      { value: 'system:log', label: '操作日志' },
      { value: 'system:config', label: '系统配置' },
    ],
  },
]

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.items.map((item) => item.value))

export type DataScope = 'all' | 'department' | 'self' | 'assigned'

export const DATA_SCOPE_META: Record<DataScope, string> = {
  all: '全部数据',
  department: '本部门数据',
  self: '本人负责或参与的数据',
  assigned: '指定项目数据',
}

export interface RoleItem {
  id: number
  name: string
  code: string
  description: string
  dataScope: DataScope
  memberCount: number
  builtin: boolean
  permissions: string[]
}

export const roles = reactive<RoleItem[]>([
  {
    id: 1,
    name: '超级管理员',
    code: 'admin',
    description: '拥有全部菜单、功能与数据权限，负责系统初始化与权限分配。',
    dataScope: 'all',
    memberCount: 1,
    builtin: true,
    permissions: [...ALL_PERMISSIONS],
  },
  {
    id: 2,
    name: '项目管理员',
    code: 'project_admin',
    description: '统筹项目、跟进与资源，可管理用户但不能调整超级管理员。',
    dataScope: 'all',
    memberCount: 1,
    builtin: true,
    permissions: [
      'project:read',
      'project:create',
      'project:update',
      'project:delete',
      'project:coordinate',
      'followup:read',
      'followup:create',
      'followup:update',
      'followup:convert',
      'resource:read',
      'resource:create',
      'resource:update',
      'notification:read',
      'notification:manage',
      'system:user',
      'system:log',
    ],
  },
  {
    id: 3,
    name: '项目经理',
    code: 'project_manager',
    description: '负责本人项目全生命周期维护、进度更新与资源查看。',
    dataScope: 'self',
    memberCount: 2,
    builtin: true,
    permissions: [
      'project:read',
      'project:create',
      'project:update',
      'project:coordinate',
      'followup:read',
      'followup:update',
      'resource:read',
      'resource:update',
      'notification:read',
    ],
  },
  {
    id: 4,
    name: '跟进人员',
    code: 'followup_staff',
    description: '维护未签合同项目、记录跟进过程并提交转正式项目申请。',
    dataScope: 'self',
    memberCount: 1,
    builtin: true,
    permissions: [
      'project:read',
      'followup:read',
      'followup:create',
      'followup:update',
      'followup:convert',
      'resource:read',
      'notification:read',
    ],
  },
  {
    id: 5,
    name: '普通员工',
    code: 'employee',
    description: '只读访问项目、跟进与资源信息，接收站内通知。',
    dataScope: 'self',
    memberCount: 1,
    builtin: true,
    permissions: ['project:read', 'followup:read', 'resource:read', 'notification:read'],
  },
  {
    id: 6,
    name: '运维人员',
    code: 'ops',
    description: '维护资源台账与续费状态，处理到期提醒与操作日志排查。',
    dataScope: 'department',
    memberCount: 1,
    builtin: true,
    permissions: [
      'project:read',
      'resource:read',
      'resource:create',
      'resource:update',
      'resource:delete',
      'notification:read',
      'notification:manage',
      'system:log',
    ],
  },
  {
    id: 7,
    name: '开发工程师',
    code: 'developer',
    description: '查看参与项目与资源信息，更新本人负责的进度记录。',
    dataScope: 'self',
    memberCount: 1,
    builtin: false,
    permissions: ['project:read', 'project:update', 'resource:read', 'notification:read'],
  },
])

/* ------------------------------------------------------------------ */
/* MCP Token                                                            */
/* ------------------------------------------------------------------ */

export type TokenStatus = 'active' | 'expired' | 'revoked'

export interface McpToken {
  id: number
  name: string
  prefix: string
  scopes: string[]
  projectScope: string
  createdAt: string
  expireAt: string
  lastUsedAt: string
  status: TokenStatus
}

export const MCP_SCOPES: PermissionItem[] = [
  { value: 'project:read', label: '查询项目' },
  { value: 'project:create', label: '创建项目' },
  { value: 'project:update', label: '修改项目' },
  { value: 'project:delete', label: '删除项目' },
  { value: 'project:coordinate', label: '项目统筹' },
  { value: 'followup:read', label: '查询跟进' },
  { value: 'followup:update', label: '更新跟进' },
  { value: 'followup:convert', label: '转正式项目' },
  { value: 'resource:read', label: '查询资源' },
  { value: 'notification:read', label: '查询通知' },
]

export const TOKEN_STATUS_META: Record<TokenStatus, { label: string; tag: TagType }> = {
  active: { label: '有效', tag: 'success' },
  expired: { label: '已过期', tag: 'info' },
  revoked: { label: '已撤销', tag: 'danger' },
}

export const tokens = reactive<McpToken[]>([
  {
    id: 1,
    name: 'Claude Desktop',
    prefix: 'pos_sk_9f2c…a1',
    scopes: ['project:read', 'project:coordinate', 'followup:read', 'resource:read', 'notification:read'],
    projectScope: '全部项目',
    createdAt: shiftDate(-90),
    expireAt: shiftDate(275),
    lastUsedAt: shiftDateTime(2),
    status: 'active',
  },
  {
    id: 2,
    name: 'Cursor 工作区',
    prefix: 'pos_sk_4b7e…c8',
    scopes: ['project:read', 'project:create', 'project:update', 'followup:read'],
    projectScope: '负责或参与的项目',
    createdAt: shiftDate(-30),
    expireAt: shiftDate(60),
    lastUsedAt: shiftDateTime(26),
    status: 'active',
  },
  {
    id: 3,
    name: 'Trae 助手',
    prefix: 'pos_sk_71ad…5f',
    scopes: ['project:read', 'resource:read', 'notification:read'],
    projectScope: '指定项目（3 个）',
    createdAt: shiftDate(-180),
    expireAt: shiftDate(-15),
    lastUsedAt: shiftDateTime(400),
    status: 'expired',
  },
  {
    id: 4,
    name: '旧版自动化脚本',
    prefix: 'pos_sk_22c1…9b',
    scopes: ['project:read', 'project:update'],
    projectScope: '全部项目',
    createdAt: shiftDate(-260),
    expireAt: shiftDate(100),
    lastUsedAt: shiftDateTime(720),
    status: 'revoked',
  },
])

/* ------------------------------------------------------------------ */
/* 操作日志                                                             */
/* ------------------------------------------------------------------ */

export type LogCategory = 'business' | 'mcp'
export type LogResult = 'success' | 'failed'

export interface OperationLog {
  id: number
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

export const operationLogs = reactive<OperationLog[]>([
  {
    id: 1,
    category: 'business',
    time: shiftDateTime(1),
    user: '陈默',
    module: '项目管理',
    action: '更新项目进度',
    target: 'P2026-001 智慧园区综合管理平台',
    result: 'success',
    ip: '10.12.8.21',
    detail: '进度由 62% 调整为 68%，备注：访客子系统联调完成。',
  },
  {
    id: 2,
    category: 'business',
    time: shiftDateTime(3),
    user: '苏芮',
    module: '资源管理',
    action: '续费资源',
    target: '政务门户安防服务',
    result: 'success',
    ip: '10.12.8.34',
    detail: '续费一年，到期日期更新为明年同期。',
  },
  {
    id: 3,
    category: 'business',
    time: shiftDateTime(5),
    user: '周凯',
    module: '项目管理',
    action: '新增项目',
    target: 'P2026-013 园区访客预约',
    result: 'failed',
    ip: '10.12.8.27',
    detail: '项目编号生成冲突，系统已阻止写入。',
  },
  {
    id: 4,
    category: 'business',
    time: shiftDateTime(8),
    user: '王经理',
    module: '跟进统筹',
    action: '转正式项目',
    target: 'F2026-003 零售会员中台 → P2026-003',
    result: 'success',
    ip: '10.12.8.12',
    detail: '事务内创建正式项目并关联来源跟进，原跟进记录全部保留。',
  },
  {
    id: 5,
    category: 'business',
    time: shiftDateTime(20),
    user: '系统管理员',
    module: '系统管理',
    action: '更新角色权限',
    target: '项目管理员',
    result: 'success',
    ip: '10.12.8.2',
    detail: '新增 resource:read、resource:update 权限。',
  },
  {
    id: 6,
    category: 'business',
    time: shiftDateTime(26),
    user: '林晓',
    module: '跟进统筹',
    action: '新增跟进记录',
    target: 'F2026-001 智慧水务调度平台',
    result: 'success',
    ip: '10.12.8.19',
    detail: '记录合同盖章时间与开票信息，下次跟进 7 天后。',
  },
  {
    id: 7,
    category: 'business',
    time: shiftDateTime(30),
    user: '系统管理员',
    module: '系统管理',
    action: '禁用账号',
    target: 'zhaolei 赵磊',
    result: 'success',
    ip: '10.12.8.2',
    detail: '账号已禁用，关联的 2 个 MCP Token 同步失效。',
  },
  {
    id: 8,
    category: 'business',
    time: shiftDateTime(50),
    user: '王经理',
    module: '资源管理',
    action: '新增资源',
    target: '海拓供应链数据库',
    result: 'success',
    ip: '10.12.8.12',
    detail: '资源类型：数据库，服务商：腾讯云。',
  },
  {
    id: 9,
    category: 'mcp',
    time: shiftDateTime(2),
    user: '陈默',
    module: 'MCP 调用',
    action: 'get_project_list',
    target: '查询项目列表',
    result: 'success',
    ip: 'MCP 服务',
    detail: '返回 8 条项目数据，数据范围：本人负责或参与。',
    tool: 'get_project_list',
    duration: 86,
    tokenPrefix: 'pos_sk_9f2c…a1',
  },
  {
    id: 10,
    category: 'mcp',
    time: shiftDateTime(7),
    user: '林晓',
    module: 'MCP 调用',
    action: 'get_expiring_resources',
    target: '查询即将到期资源',
    result: 'success',
    ip: 'MCP 服务',
    detail: '返回 6 条 30 天内到期资源。',
    tool: 'get_expiring_resources',
    duration: 121,
    tokenPrefix: 'pos_sk_4b7e…c8',
  },
  {
    id: 11,
    category: 'mcp',
    time: shiftDateTime(24),
    user: '周凯',
    module: 'MCP 调用',
    action: 'update_project',
    target: 'P2026-008 供应链协同平台',
    result: 'failed',
    ip: 'MCP 服务',
    detail: 'Token 未授权 project:update，请求被拒绝。',
    tool: 'update_project',
    duration: 43,
    tokenPrefix: 'pos_sk_71ad…5f',
  },
  {
    id: 12,
    category: 'mcp',
    time: shiftDateTime(78),
    user: '陈默',
    module: 'MCP 调用',
    action: 'get_project_statistics',
    target: '查询项目统计',
    result: 'success',
    ip: 'MCP 服务',
    detail: '返回项目总数、开发中、维护中及资源到期统计。',
    tool: 'get_project_statistics',
    duration: 64,
    tokenPrefix: 'pos_sk_9f2c…a1',
  },
])

/* ------------------------------------------------------------------ */
/* 统计                                                                 */
/* ------------------------------------------------------------------ */

export function projectStats() {
  const total = projects.length
  const development = projects.filter((item) => item.status === 'development' || item.status === 'testing').length
  const maintenance = projects.filter((item) => item.status === 'maintenance').length
  const following = followups.filter((item) => item.followStatus === 'following').length
  const expiring = resources.filter((item) => {
    const days = daysUntil(item.expireDate)
    return days !== null && days >= 0 && days <= 30
  }).length
  const expired = resources.filter((item) => {
    const days = daysUntil(item.expireDate)
    return days !== null && days < 0
  }).length
  const delayed = projects.filter(isDelayed).length
  return { total, development, maintenance, following, expiring, expired, delayed }
}

/**
 * ProjectOS 初始化种子数据
 * 运行：npm run prisma:seed
 *
 * 说明：
 * - 权限 / 角色 / 用户 / 资源类型 / 系统配置为幂等 upsert。
 * - 项目、跟进、资源、通知、日志、Token 为演示数据，每次执行会重置。
 * - 新增演示账号初始密码为 123456，已有账号密码不会被覆盖。
 */
import crypto from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const DEMO_PASSWORD = '123456'

/** 相对今天偏移的天数，返回本地零点日期 */
function day(offset: number): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

/** 相对现在偏移的小时时间 */
function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 3600 * 1000)
}

/* ------------------------------------------------------------------ */
/* 权限与角色                                                           */
/* ------------------------------------------------------------------ */

const PERMISSION_GROUPS = [
  {
    key: 'project',
    label: '项目管理',
    items: [
      { code: 'project:read', name: '查看项目' },
      { code: 'project:create', name: '新增项目' },
      { code: 'project:update', name: '修改项目' },
      { code: 'project:delete', name: '删除项目' },
      { code: 'project:coordinate', name: '项目统筹' },
    ],
  },
  {
    key: 'followup',
    label: '跟进统筹',
    items: [
      { code: 'followup:read', name: '查看跟进' },
      { code: 'followup:create', name: '新增跟进' },
      { code: 'followup:update', name: '修改跟进' },
      { code: 'followup:convert', name: '转正式项目' },
    ],
  },
  {
    key: 'resource',
    label: '资源管理',
    items: [
      { code: 'resource:read', name: '查看资源' },
      { code: 'resource:create', name: '新增资源' },
      { code: 'resource:update', name: '修改资源' },
      { code: 'resource:delete', name: '删除资源' },
    ],
  },
  {
    key: 'notification',
    label: '站内通知',
    items: [
      { code: 'notification:read', name: '查看通知' },
      { code: 'notification:manage', name: '通知规则管理' },
    ],
  },
  {
    key: 'system',
    label: '系统管理',
    items: [
      { code: 'system:user', name: '用户管理' },
      { code: 'system:role', name: '角色管理' },
      { code: 'system:token', name: 'MCP Token' },
      { code: 'system:log', name: '操作日志' },
      { code: 'system:config', name: '系统配置' },
    ],
  },
]

const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.items.map((item) => item.code))

const ROLES = [
  {
    code: 'super_admin',
    name: '超级管理员',
    description: '拥有全部菜单、功能与数据权限，负责系统初始化与权限分配。',
    dataScope: 'all',
    permissions: ALL_PERMISSIONS,
  },
  {
    code: 'admin',
    name: '普通管理员',
    description: '统筹项目、跟进与资源，可管理用户但不能调整超级管理员。',
    dataScope: 'all',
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
    code: 'project_manager',
    name: '项目经理',
    description: '负责本人项目全生命周期维护、进度更新与资源查看。',
    dataScope: 'self',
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
    code: 'followup_staff',
    name: '跟进人员',
    description: '维护未签合同项目、记录跟进过程并提交转正式项目申请。',
    dataScope: 'self',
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
    code: 'employee',
    name: '普通员工',
    description: '只读访问项目、跟进与资源信息，接收站内通知。',
    dataScope: 'self',
    permissions: ['project:read', 'followup:read', 'resource:read', 'notification:read'],
  },
  {
    code: 'ops',
    name: '运维人员',
    description: '维护资源台账与续费状态，处理到期提醒与操作日志排查。',
    dataScope: 'department',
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
    code: 'developer',
    name: '开发工程师',
    description: '查看参与项目与资源信息，更新本人负责的进度记录。',
    dataScope: 'self',
    permissions: ['project:read', 'project:update', 'resource:read', 'notification:read'],
  },
]

/* ------------------------------------------------------------------ */
/* 部门与用户                                                           */
/* ------------------------------------------------------------------ */

const DEPARTMENTS = [
  { code: 'sys', name: '系统管理部' },
  { code: 'pm', name: '项目管理部' },
  { code: 'delivery1', name: '交付一部' },
  { code: 'delivery2', name: '交付二部' },
  { code: 'rd', name: '研发中心' },
  { code: 'ops', name: '运维中心' },
  { code: 'sales', name: '商务部' },
]

const USERS = [
  { username: 'admin', realName: '系统管理员', role: 'super_admin', department: 'sys', phone: '13800000001', email: 'admin@projectos.local', status: 'active', lastLoginAt: hoursAgo(1) },
  { username: 'manager', realName: '王经理', role: 'admin', department: 'pm', phone: '13800000002', email: 'manager@projectos.local', status: 'active', lastLoginAt: hoursAgo(2) },
  { username: 'chenmo', realName: '陈默', role: 'project_manager', department: 'delivery1', phone: '13800000003', email: 'chenmo@projectos.local', status: 'active', lastLoginAt: hoursAgo(4) },
  { username: 'linxiao', realName: '林晓', role: 'project_manager', department: 'delivery2', phone: '13800000004', email: 'linxiao@projectos.local', status: 'active', lastLoginAt: hoursAgo(6) },
  { username: 'zhoukai', realName: '周凯', role: 'developer', department: 'rd', phone: '13800000005', email: 'zhoukai@projectos.local', status: 'active', lastLoginAt: hoursAgo(9) },
  { username: 'surui', realName: '苏芮', role: 'ops', department: 'ops', phone: '13800000006', email: 'surui@projectos.local', status: 'active', lastLoginAt: hoursAgo(12) },
  { username: 'lina', realName: '李娜', role: 'employee', department: 'sales', phone: '13800000007', email: 'lina@projectos.local', status: 'active', lastLoginAt: hoursAgo(28) },
  { username: 'zhaolei', realName: '赵磊', role: 'followup_staff', department: 'sales', phone: '13800000008', email: 'zhaolei@projectos.local', status: 'disabled', lastLoginAt: hoursAgo(240) },
  { username: 'hejing', realName: '何静', role: 'developer', department: 'rd', phone: '13800000009', email: 'hejing@projectos.local', status: 'active', lastLoginAt: hoursAgo(36) },
  { username: 'sunhao', realName: '孙浩', role: 'developer', department: 'rd', phone: '13800000010', email: 'sunhao@projectos.local', status: 'active', lastLoginAt: hoursAgo(48) },
]

/* ------------------------------------------------------------------ */
/* 业务演示数据                                                         */
/* ------------------------------------------------------------------ */

type ProjectSeed = {
  code: string
  name: string
  customer: string
  contact: string
  phone: string
  address: string
  category: string
  status: string
  owner: string
  members: string[]
  start: number
  expected: number | null
  actual: number | null
  progress: number
  remark: string
  created: number
  maintenanceStart?: number
  maintenanceEnd?: number
  maintenanceNote?: string
  sourceFollowup?: string
}

const PROJECTS: ProjectSeed[] = [
  { code: 'P2026-001', name: '智慧园区综合管理平台', customer: '华东智谷集团', contact: '张伟', phone: '13800138001', address: '上海市浦东新区智谷路 88 号', category: '平台建设', status: '开发中', owner: '陈默', members: ['陈默', '林晓', '周凯'], start: -120, expected: 18, actual: null, progress: 68, remark: '一期包含门禁、能耗、访客三个子系统，二期接入停车与消防。', created: -126 },
  { code: 'P2026-002', name: '医院随访管理系统', customer: '市第三人民医院', contact: '李静', phone: '13900227312', address: '本市和平区健康路 12 号', category: '系统集成', status: '测试中', owner: '林晓', members: ['林晓', '何静'], start: -98, expected: -6, actual: null, progress: 92, remark: '等待院方信息科完成等保测评后进入验收。', created: -100 },
  { code: 'P2026-003', name: '零售会员中台', customer: '星野零售', contact: '王倩', phone: '13788912045', address: '杭州市滨江区星光大道 66 号', category: '数据中台', status: '开发中', owner: '周凯', members: ['周凯', '孙浩'], start: -66, expected: 45, actual: null, progress: 41, remark: '由跟进项目 F2026-003 转化，保留原始跟进记录。', created: -66, sourceFollowup: 'F2026-003' },
  { code: 'P2026-004', name: '城投资产数字化平台', customer: '滨江城投', contact: '刘洋', phone: '13655027788', address: '南京市建邺区滨江大道 200 号', category: '平台建设', status: '开发中', owner: '陈默', members: ['陈默', '苏芮', '何静'], start: -156, expected: -12, actual: null, progress: 77, remark: '客户新增资产盘点点位，预计交付时间需要重新确认。', created: -160 },
  { code: 'P2026-005', name: '政务一网通办门户', customer: '区行政审批局', contact: '赵敏', phone: '02166881200', address: '本市政务服务中心 3 号楼', category: '运维服务', status: '维护中', owner: '苏芮', members: ['苏芮', '周凯'], start: -420, expected: -300, actual: -302, progress: 100, remark: '已进入维保期，按季度巡检并处理工单。', created: -430, maintenanceStart: -300, maintenanceEnd: 65, maintenanceNote: '季度巡检、证书续期与安全加固，工作日 2 小时响应。' },
  { code: 'P2026-006', name: '制造执行 MES 看板', customer: '恒远制造', contact: '孙建国', phone: '13509213344', address: '苏州市吴中区恒远工业园', category: '系统集成', status: '维护中', owner: '周凯', members: ['周凯', '孙浩'], start: -380, expected: -190, actual: -185, progress: 100, remark: '产线新增两条，看板配置同步调整。', created: -390, maintenanceStart: -185, maintenanceEnd: 180, maintenanceNote: '每月一次现场巡检，产线换型时支持远程配置。' },
  { code: 'P2026-007', name: '校园一卡通升级', customer: '育才中学', contact: '周敏', phone: '05126766889', address: '苏州市姑苏区育才路 18 号', category: '系统集成', status: '已交付', owner: '林晓', members: ['林晓', '孙浩'], start: -140, expected: -25, actual: -20, progress: 100, remark: '已完成验收并移交运维，合同尾款已确认。', created: -145 },
  { code: 'P2026-008', name: '供应链协同平台', customer: '海拓供应链', contact: '吴磊', phone: '18821005566', address: '宁波市北仑区海拓大厦 9 层', category: '平台建设', status: '开发中', owner: '苏芮', members: ['苏芮', '何静', '李娜'], start: -40, expected: 70, actual: null, progress: 33, remark: '对接客户现有 ERP，接口联调排期在两周后。', created: -42 },
  { code: 'P2026-009', name: '能源能耗监测系统', customer: '绿源能源', contact: '郑涛', phone: '18677129080', address: '合肥市高新区绿源产业园', category: '数据中台', status: '测试中', owner: '陈默', members: ['陈默', '何静'], start: -110, expected: 9, actual: null, progress: 88, remark: '试点厂区数据已接入，正在压测采集网关。', created: -112 },
  { code: 'P2026-010', name: '企业知识库问答', customer: '集团内部', contact: '林晓', phone: '13800001010', address: '集团总部 6 层信息中心', category: '移动应用', status: '开发中', owner: '林晓', members: ['林晓', '周凯', '李娜'], start: -35, expected: 30, actual: null, progress: 55, remark: '内部试点，先接入制度库与项目文档两类知识。', created: -36 },
  { code: 'P2026-011', name: '药店连锁收银中台', customer: '康泽医药', contact: '陈雪', phone: '13911886622', address: '广州市天河区康泽大厦 12 层', category: '系统集成', status: '维护中', owner: '周凯', members: ['周凯', '苏芮'], start: -500, expected: -270, actual: -268, progress: 100, remark: '门店数量持续增加，按门店批量下发配置。', created: -510, maintenanceStart: -268, maintenanceEnd: 90, maintenanceNote: '门店新增配置、支付通道巡检与对账异常处理。' },
  { code: 'P2026-012', name: '文旅票务小程序', customer: '山水文旅', contact: '何文', phone: '13755663300', address: '成都市武侯区山水文旅中心', category: '移动应用', status: '已暂停', owner: '苏芮', members: ['苏芮', '李娜'], start: -80, expected: 120, actual: null, progress: 24, remark: '客户预算审批未完成，暂停开发等待确认。', created: -82 },
]

type FollowupSeed = {
  code: string
  name: string
  customer: string
  contact: string
  phone: string
  address: string
  owner: string
  devStart: number
  expected: number
  contractStatus: string
  status: string
  progress: number
  remark: string
  records: { offset: number; person: string; content: string; feedback: string; next: number | null; result: string }[]
}

const FOLLOWUPS: FollowupSeed[] = [
  {
    code: 'F2026-001', name: '智慧水务调度平台', customer: '江南水务', contact: '张工', phone: '13800002046', address: '杭州市西湖区江南水务大厦 8 层', owner: '林晓', devStart: -40, expected: 15, contractStatus: '未签订', status: '跟进中', progress: 46, remark: '客户已完成内部立项，合同条款在法务审核。',
    records: [
      { offset: -38, person: '林晓', content: '确认一期调度与告警范围，同步开发排期。', feedback: '客户认可排期，要求先出大屏原型。', next: -30, result: '待客户内部评审' },
      { offset: -21, person: '林晓', content: '提交大屏原型与报价明细。', feedback: '报价无异议，合同流转至法务。', next: 2, result: '进入合同流程' },
      { offset: -4, person: '李娜', content: '确认合同盖章时间与开票信息。', feedback: '预计两周内完成签署。', next: 7, result: '持续跟进' },
    ],
  },
  {
    code: 'F2026-002', name: '智慧社区门禁改造', customer: '和顺物业', contact: '李经理', phone: '13900008812', address: '本市和顺路 66 号和顺物业服务中心', owner: '苏芮', devStart: -26, expected: 5, contractStatus: '未签订', status: '跟进中', progress: 30, remark: '现场设备型号待确认，先按标准门禁方案推进。',
    records: [
      { offset: -24, person: '苏芮', content: '现场勘查三个小区门禁点位。', feedback: '希望保留现有闸机，仅更换控制器。', next: -10, result: '待设备清单确认' },
      { offset: -9, person: '苏芮', content: '提交控制器兼容清单与分阶段实施计划。', feedback: '客户正在比价，预计本周反馈。', next: 3, result: '待商务确认' },
    ],
  },
  {
    code: 'F2026-003', name: '零售会员中台', customer: '星野零售', contact: '周女士', phone: '13700006630', address: '杭州市滨江区星光大道 66 号', owner: '周凯', devStart: -72, expected: -20, contractStatus: '已签订', status: '已转正式项目', progress: 41, remark: '已转为正式项目 P2026-003，原跟进记录全部保留。',
    records: [
      { offset: -70, person: '周凯', content: '梳理会员等级、积分与权益规则。', feedback: '客户补充了跨店积分需求。', next: -55, result: '范围确认' },
      { offset: -46, person: '周凯', content: '完成技术方案与接口清单评审。', feedback: '通过评审，进入合同签署。', next: -24, result: '方案通过' },
      { offset: -22, person: '李娜', content: '合同签署完成，发起转正式项目。', feedback: '客户确认项目负责人为周凯。', next: -18, result: '已转正式项目' },
    ],
  },
  {
    code: 'F2026-004', name: '物流车队调度系统', customer: '顺捷物流', contact: '王队长', phone: '13600004471', address: '宁波市鄞州区顺捷物流园 3 号库', owner: '赵磊', devStart: -60, expected: -8, contractStatus: '已取消', status: '已取消', progress: 12, remark: '客户选择外部标准化 SaaS，暂停合作。',
    records: [
      { offset: -58, person: '赵磊', content: '首次需求沟通，确认车辆定位与排班需求。', feedback: '客户希望先试用两周。', next: -44, result: '进入试用' },
      { offset: -12, person: '赵磊', content: '跟进试用反馈与采购决策。', feedback: '客户已采购外部标准产品，项目取消。', next: null, result: '已取消' },
    ],
  },
  {
    code: 'F2026-005', name: '养老机构健康档案', customer: '颐和养老', contact: '刘主任', phone: '13500009903', address: '本市颐和路 18 号颐和养老院', owner: '林晓', devStart: -48, expected: 21, contractStatus: '未签订', status: '跟进中', progress: 62, remark: '一期先做档案与用药提醒，硬件对接二期。',
    records: [
      { offset: -46, person: '林晓', content: '调研护理记录与用药提醒流程。', feedback: '需要适配移动端查房。', next: -28, result: '需求确认' },
      { offset: -27, person: '林晓', content: '演示健康档案原型与移动端查房页面。', feedback: '整体满意，要求增加家属端只读入口。', next: -6, result: '待补充范围' },
      { offset: -5, person: '李娜', content: '更新报价，补充家属端工作量。', feedback: '客户内部走采购流程。', next: 9, result: '待采购审批' },
    ],
  },
  {
    code: 'F2026-006', name: '农业物联网监测', customer: '沃野农业', contact: '陈场长', phone: '13300001178', address: '潍坊市寒亭区沃野农业示范园', owner: '苏芮', devStart: -15, expected: -4, contractStatus: '未签订', status: '跟进中', progress: 18, remark: '预计签约时间已过，等待客户确认传感器采购。',
    records: [
      { offset: -14, person: '苏芮', content: '确认大棚温湿度与土壤墒情采集点位。', feedback: '客户希望先接入两个示范棚。', next: -3, result: '待试点确认' },
      { offset: -2, person: '苏芮', content: '跟进传感器采购进度与合同时间。', feedback: '采购流程延后，预计下月确认。', next: 6, result: '预计签约延期' },
    ],
  },
]

const RESOURCE_TYPES = [
  { code: 'server', name: '服务器', sort: 1 },
  { code: 'domain', name: '域名', sort: 2 },
  { code: 'database', name: '数据库', sort: 3 },
  { code: 'oss', name: '对象存储', sort: 4 },
  { code: 'security', name: '安防服务', sort: 5 },
  { code: 'ssl', name: 'SSL 证书', sort: 6 },
  { code: 'other', name: '其他', sort: 7 },
]

const RESOURCES = [
  { name: '园区生产服务器 A', type: 'server', project: '智慧园区综合管理平台', vendor: '阿里云', purchase: -700, expire: -12, price: 12800, owner: '陈默', renewal: '待续费', remark: '8C16G 生产节点，已过期，需尽快续费。' },
  { name: '智慧园区域名', type: 'domain', project: '智慧园区综合管理平台', vendor: '阿里云', purchase: -730, expire: -3, price: 120, owner: '陈默', renewal: '待续费', remark: '主域名，已过期 3 天。' },
  { name: '医院随访数据库', type: 'database', project: '医院随访管理系统', vendor: '腾讯云', purchase: -365, expire: 1, price: 9600, owner: '林晓', renewal: '待续费', remark: 'MySQL 高可用实例，明天到期。' },
  { name: '零售会员 OSS', type: 'oss', project: '零售会员中台', vendor: '阿里云', purchase: -300, expire: 3, price: 2400, owner: '周凯', renewal: '待续费', remark: '存储会员头像与营销素材。' },
  { name: '城投平台 SSL 证书', type: 'ssl', project: '城投资产数字化平台', vendor: 'DigiCert', purchase: -360, expire: 7, price: 1800, owner: '陈默', renewal: '待续费', remark: '通配符证书，覆盖主域与接口域。' },
  { name: '政务门户安防服务', type: 'security', project: '政务一网通办门户', vendor: '奇安信', purchase: -200, expire: 15, price: 6800, owner: '苏芮', renewal: '已续费', remark: 'WAF 与堡垒机套餐，已完成续费。' },
  { name: '制造看板数据库', type: 'database', project: '制造执行 MES 看板', vendor: '华为云', purchase: -330, expire: 29, price: 7200, owner: '周凯', renewal: '待续费', remark: '产线看板读写库。' },
  { name: '校园一卡通域名', type: 'domain', project: '校园一卡通升级', vendor: '腾讯云', purchase: -900, expire: 40, price: 90, owner: '林晓', renewal: '已续费', remark: '已续费三年。' },
  { name: '供应链服务器', type: 'server', project: '供应链协同平台', vendor: '腾讯云', purchase: -120, expire: 60, price: 15600, owner: '苏芮', renewal: '待续费', remark: '4C8G 测试与预发共用。' },
  { name: '能源监测 OSS', type: 'oss', project: '能源能耗监测系统', vendor: '华为云', purchase: -240, expire: 120, price: 3200, owner: '陈默', renewal: '已续费', remark: '采集数据归档桶。' },
  { name: '知识库服务器', type: 'server', project: '企业知识库问答', vendor: '阿里云', purchase: -90, expire: 200, price: 9800, owner: '林晓', renewal: '已续费', remark: '向量检索与模型服务共用。' },
  { name: '药店收银 SSL 证书', type: 'ssl', project: '药店连锁收银中台', vendor: '亚洲诚信', purchase: -410, expire: -45, price: 1600, owner: '周凯', renewal: '不再续费', remark: '门店已切换统一网关，不再单独续费。' },
  { name: '文旅票务域名', type: 'domain', project: '文旅票务小程序', vendor: '阿里云', purchase: -350, expire: 9, price: 110, owner: '苏芮', renewal: '待续费', remark: '项目暂停中，域名仍需保留。' },
  { name: '海拓供应链数据库', type: 'database', project: '供应链协同平台', vendor: '腾讯云', purchase: -30, expire: 365, price: 8400, owner: '苏芮', renewal: '已续费', remark: 'PostgreSQL 主从实例。' },
]

const NOTIFICATIONS = [
  { type: 'resource', title: '资源已过期：园区生产服务器 A', content: '所属项目「智慧园区综合管理平台」的生产服务器已过期 12 天，请立即处理，避免影响线上服务。', target: '智慧园区综合管理平台', hours: 1, read: false },
  { type: 'resource', title: 'SSL 证书 7 天内到期', content: '城投平台 SSL 证书将于 7 天后到期，资源负责人：陈默。', target: '城投资产数字化平台', hours: 3, read: false },
  { type: 'project', title: '项目延期提醒：城投资产数字化平台', content: '项目已超过预计交付日期 12 天且尚未交付，请确认最新交付计划。', target: 'P2026-004', hours: 5, read: false },
  { type: 'followup', title: '跟进项目即将到预计签约时间', content: '「智慧水务调度平台」预计 15 天后签约，当前合同状态：未签订。', target: 'F2026-001', hours: 8, read: false },
  { type: 'system', title: '角色权限已更新', content: '「普通管理员」角色新增了资源管理权限，涉及 4 名成员。', target: '角色与权限', hours: 20, read: true },
  { type: 'project', title: '项目进度更新：智慧园区综合管理平台', content: '陈默将项目进度从 62% 调整为 68%，备注：访客子系统联调完成。', target: 'P2026-001', hours: 26, read: true },
  { type: 'resource', title: '资源 30 天内到期提醒', content: '制造看板数据库将于 29 天后到期，续费状态：待续费。', target: '制造执行 MES 看板', hours: 30, read: false },
  { type: 'system', title: '异地登录提醒', content: '账号 manager 于 10:42 从新设备登录，如非本人操作请及时修改密码。', target: '登录安全', hours: 50, read: true },
  { type: 'project', title: '项目已交付：校园一卡通升级', content: '项目已完成验收并标记为已交付，实际交付日期为 20 天前。', target: 'P2026-007', hours: 72, read: true },
  { type: 'resource', title: '资源已续费：政务门户安防服务', content: '政务门户安防服务已完成续费，新的到期日期已更新。', target: '政务一网通办门户', hours: 96, read: true },
]

const OPERATION_LOGS = [
  { user: '陈默', module: 'project', action: '更新项目进度', targetType: 'P2026-001 智慧园区综合管理平台', detail: '进度由 62% 调整为 68%，备注：访客子系统联调完成。', result: 'success', ip: '10.12.8.21', hours: 1 },
  { user: '苏芮', module: 'resource', action: '续费资源', targetType: '政务门户安防服务', detail: '续费一年，到期日期更新为明年同期。', result: 'success', ip: '10.12.8.34', hours: 3 },
  { user: '周凯', module: 'project', action: '新增项目', targetType: 'P2026-012 文旅票务小程序', detail: '项目编号生成冲突，系统已阻止写入。', result: 'failed', ip: '10.12.8.27', hours: 5 },
  { user: '王经理', module: 'followup', action: '转正式项目', targetType: 'F2026-003 零售会员中台', detail: '事务内创建正式项目并关联来源跟进，原跟进记录全部保留。', result: 'success', ip: '10.12.8.12', hours: 8 },
  { user: '系统管理员', module: 'role', action: '更新角色权限', targetType: '普通管理员', detail: '新增 resource:read、resource:update 权限。', result: 'success', ip: '10.12.8.2', hours: 20 },
  { user: '林晓', module: 'followup', action: '新增跟进记录', targetType: 'F2026-001 智慧水务调度平台', detail: '记录合同盖章时间与开票信息，下次跟进 7 天后。', result: 'success', ip: '10.12.8.19', hours: 26 },
  { user: '系统管理员', module: 'user', action: '禁用账号', targetType: 'zhaolei 赵磊', detail: '账号已禁用，关联的 MCP Token 同步失效。', result: 'success', ip: '10.12.8.2', hours: 30 },
  { user: '王经理', module: 'resource', action: '新增资源', targetType: '海拓供应链数据库', detail: '资源类型：数据库，服务商：腾讯云。', result: 'success', ip: '10.12.8.12', hours: 50 },
  { user: '陈默', module: 'project', action: '新增项目成员', targetType: 'P2026-009 能源能耗监测系统', detail: '新增成员：何静。', result: 'success', ip: '10.12.8.21', hours: 60 },
  { user: '林晓', module: 'project', action: '更新客户资料', targetType: 'P2026-010 企业知识库问答', detail: '补充客户联系人林晓、联系方式与办公地址。', result: 'success', ip: '10.12.8.19', hours: 80 },
]

async function main() {
  console.log('[seed] 开始写入权限与角色…')

  const groupIdMap = new Map<string, bigint>()
  for (const [index, group] of PERMISSION_GROUPS.entries()) {
    const row = await prisma.sysPermission.upsert({
      where: { code: `group:${group.key}` },
      create: { code: `group:${group.key}`, name: group.label, type: 'menu', sort: index + 1 },
      update: { name: group.label, type: 'menu', sort: index + 1 },
    })
    groupIdMap.set(group.key, row.id)
  }

  const permissionIdMap = new Map<string, bigint>()
  for (const group of PERMISSION_GROUPS) {
    for (const [index, item] of group.items.entries()) {
      const row = await prisma.sysPermission.upsert({
        where: { code: item.code },
        create: {
          code: item.code,
          name: item.name,
          type: 'function',
          parentId: groupIdMap.get(group.key) ?? null,
          sort: index + 1,
        },
        update: { name: item.name, type: 'function', parentId: groupIdMap.get(group.key) ?? null, sort: index + 1 },
      })
      permissionIdMap.set(item.code, row.id)
    }
  }

  const roleIdMap = new Map<string, bigint>()
  for (const role of ROLES) {
    const row = await prisma.sysRole.upsert({
      where: { code: role.code },
      create: {
        code: role.code,
        name: role.name,
        description: role.description,
        dataScope: role.dataScope,
        isBuiltin: true,
      },
      update: {
        name: role.name,
        description: role.description,
        dataScope: role.dataScope,
        isBuiltin: true,
      },
    })
    roleIdMap.set(role.code, row.id)

    await prisma.sysRolePermission.deleteMany({ where: { roleId: row.id } })
    await prisma.sysRolePermission.createMany({
      data: role.permissions
        .map((code) => permissionIdMap.get(code))
        .filter((id): id is bigint => Boolean(id))
        .map((permissionId) => ({ roleId: row.id, permissionId })),
      skipDuplicates: true,
    })
  }

  console.log('[seed] 写入部门与用户…')

  const departmentIdMap = new Map<string, bigint>()
  for (const department of DEPARTMENTS) {
    const row = await prisma.sysDepartment.upsert({
      where: { code: department.code },
      create: { code: department.code, name: department.name },
      update: { name: department.name },
    })
    departmentIdMap.set(department.code, row.id)
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const userIdMap = new Map<string, bigint>()

  for (const user of USERS) {
    const departmentId = departmentIdMap.get(user.department) ?? null
    const row = await prisma.sysUser.upsert({
      where: { username: user.username },
      create: {
        username: user.username,
        passwordHash,
        realName: user.realName,
        email: user.email,
        phone: user.phone,
        departmentId,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
      },
      update: {
        realName: user.realName,
        email: user.email,
        phone: user.phone,
        departmentId,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
      },
    })
    userIdMap.set(user.realName, row.id)

    const roleId = roleIdMap.get(user.role)
    if (roleId) {
      await prisma.sysUserRole.deleteMany({ where: { userId: row.id } })
      await prisma.sysUserRole.create({ data: { userId: row.id, roleId } })
    }
  }

  console.log('[seed] 重置业务演示数据…')

  await prisma.mcpCallLog.deleteMany()
  await prisma.mcpTokenPermission.deleteMany()
  await prisma.mcpTokenProjectScope.deleteMany()
  await prisma.mcpToken.deleteMany()
  await prisma.notificationLog.deleteMany()
  await prisma.notificationRule.deleteMany()
  await prisma.userNotification.deleteMany()
  await prisma.operationLog.deleteMany()
  await prisma.projectResource.deleteMany()
  await prisma.projectProgressLog.deleteMany()
  await prisma.projectMember.deleteMany()
  await prisma.project.deleteMany()
  await prisma.projectFollowupRecord.deleteMany()
  await prisma.projectFollowup.deleteMany()

  console.log('[seed] 写入跟进项目…')

  const followupIdMap = new Map<string, bigint>()
  const followupUserId = (name: string) => userIdMap.get(name) ?? userIdMap.get('系统管理员')!

  for (const item of FOLLOWUPS) {
    const row = await prisma.projectFollowup.create({
      data: {
        followupNo: item.code,
        projectName: item.name,
        customerName: item.customer,
        contactName: item.contact,
        contactInfo: item.phone,
        customerAddress: item.address,
        ownerId: followupUserId(item.owner),
        developmentStartedAt: day(item.devStart),
        expectedContractAt: day(item.expected),
        contractStatus: item.contractStatus,
        status: item.status,
        progress: item.progress,
        zentaoUrl: `https://zentao.example.com/project-view-${200 + followupIdMap.size + 1}.html`,
        description: item.remark,
      },
    })
    followupIdMap.set(item.code, row.id)

    await prisma.projectFollowupRecord.createMany({
      data: item.records.map((record) => ({
        followupId: row.id,
        followedAt: day(record.offset),
        followerId: followupUserId(record.person),
        content: record.content,
        customerFeedback: record.feedback,
        nextFollowupAt: record.next === null ? null : day(record.next),
        result: record.result,
      })),
    })
  }

  console.log('[seed] 写入项目…')

  const projectIdMap = new Map<string, bigint>()
  const projectIdByName = new Map<string, bigint>()
  const notes = ['完成需求评审与原型确认', '核心模块开发完成', '联调与内部验收', '当前最新进度']
  const ratios = [0.22, 0.52, 0.8, 1]

  for (const [index, item] of PROJECTS.entries()) {
    const ownerId = userIdMap.get(item.owner) ?? userIdMap.get('系统管理员')!
    const row = await prisma.project.create({
      data: {
        projectNo: item.code,
        name: item.name,
        customerName: item.customer,
        customerContactName: item.contact,
        customerContactInfo: item.phone,
        customerAddress: item.address,
        projectType: item.category,
        status: item.status,
        ownerId,
        startAt: day(item.start),
        expectedDeliveryAt: item.expected === null ? null : day(item.expected),
        actualDeliveryAt: item.actual === null ? null : day(item.actual),
        progress: item.progress,
        zentaoUrl: `https://zentao.example.com/project-view-${100 + index + 1}.html`,
        maintenanceStartAt: item.maintenanceStart === undefined ? null : day(item.maintenanceStart),
        maintenanceEndAt: item.maintenanceEnd === undefined ? null : day(item.maintenanceEnd),
        maintenanceNote: item.maintenanceNote ?? null,
        description: item.remark,
        sourceFollowupId: item.sourceFollowup ? (followupIdMap.get(item.sourceFollowup) ?? null) : null,
        createdAt: day(item.created),
      },
    })
    projectIdMap.set(item.code, row.id)
    projectIdByName.set(item.name, row.id)

    const memberNames = [...new Set([item.owner, ...item.members])]
    await prisma.projectMember.createMany({
      data: memberNames.map((name) => ({
        projectId: row.id,
        userId: userIdMap.get(name) ?? ownerId,
        roleName: name === item.owner ? '项目负责人' : '项目成员',
      })),
      skipDuplicates: true,
    })

    const span = Math.max(20, Math.round((item.progress / 100) * 90))
    await prisma.projectProgressLog.createMany({
      data: ratios.map((ratio, logIndex) => {
        const offset = -span + Math.round((span / 3) * logIndex)
        const reportedAt = day(offset)
        const createdAt = new Date(reportedAt)
        createdAt.setHours(10, 12 + logIndex * 7, 0, 0)
        return {
          projectId: row.id,
          progress: Math.max(1, Math.round(item.progress * ratio)),
          note: notes[logIndex],
          createdBy: ownerId,
          reportedAt,
          createdAt,
        }
      }),
    })
  }

  console.log('[seed] 写入资源…')

  const typeIdMap = new Map<string, bigint>()
  for (const type of RESOURCE_TYPES) {
    const row = await prisma.resourceType.upsert({
      where: { code: type.code },
      create: { code: type.code, name: type.name, sort: type.sort },
      update: { name: type.name, sort: type.sort },
    })
    typeIdMap.set(type.code, row.id)
  }

  for (const item of RESOURCES) {
    await prisma.projectResource.create({
      data: {
        projectId: projectIdByName.get(item.project) ?? null,
        resourceTypeId: typeIdMap.get(item.type)!,
        resourceName: item.name,
        provider: item.vendor,
        purchasedAt: day(item.purchase),
        expireAt: day(item.expire),
        renewalPrice: item.price,
        ownerId: userIdMap.get(item.owner) ?? userIdMap.get('系统管理员')!,
        renewalStatus: item.renewal,
        description: item.remark,
      },
    })
  }

  const rule = await prisma.notificationRule.create({
    data: {
      name: '资源到期默认提醒',
      remindDays: '30,15,7,3,1,0',
      channels: 'in_app,desktop',
      enabled: true,
      description: '所有资源类型在到期前后按节点提醒资源负责人。',
    },
  })
  console.log(`[seed] 默认通知规则：${rule.name}`)

  console.log('[seed] 写入站内通知…')

  const adminId = userIdMap.get('系统管理员')!
  const managerId = userIdMap.get('王经理')!

  for (const item of NOTIFICATIONS) {
    const base = {
      type: item.type,
      title: item.title,
      content: item.content,
      relatedType: item.target,
      createdAt: hoursAgo(item.hours),
      readAt: item.read ? hoursAgo(Math.max(item.hours - 1, 0)) : null,
    }
    await prisma.userNotification.createMany({
      data: [
        { ...base, userId: adminId },
        { ...base, userId: managerId },
      ],
    })
  }

  console.log('[seed] 写入操作日志…')

  for (const item of OPERATION_LOGS) {
    await prisma.operationLog.create({
      data: {
        userId: userIdMap.get(item.user) ?? adminId,
        module: item.module,
        action: item.action,
        targetType: item.targetType,
        result: item.result,
        detail: { message: item.detail },
        ip: item.ip,
        createdAt: hoursAgo(item.hours),
      },
    })
  }

  console.log('[seed] 写入 MCP Token 与调用日志…')

  const tokenSeeds = [
    {
      name: 'Claude Desktop',
      prefix: 'pos_sk_9f2c…a1',
      scopes: ['project:read', 'project:coordinate', 'followup:read', 'resource:read', 'notification:read'],
      scopeType: 'all',
      projects: [] as string[],
      createdAt: -90,
      expire: 275,
      lastUsed: 2,
      status: 'active',
    },
    {
      name: 'Cursor 工作区',
      prefix: 'pos_sk_4b7e…c8',
      scopes: ['project:read', 'project:create', 'project:update', 'followup:read'],
      scopeType: 'owned',
      projects: [],
      createdAt: -30,
      expire: 60,
      lastUsed: 26,
      status: 'active',
    },
    {
      name: 'Trae 助手',
      prefix: 'pos_sk_71ad…5f',
      scopes: ['project:read', 'resource:read', 'notification:read'],
      scopeType: 'specified',
      projects: ['P2026-001', 'P2026-002', 'P2026-003'],
      createdAt: -180,
      expire: -15,
      lastUsed: 400,
      status: 'active',
    },
    {
      name: '旧版自动化脚本',
      prefix: 'pos_sk_22c1…9b',
      scopes: ['project:read', 'project:update'],
      scopeType: 'all',
      projects: [],
      createdAt: -260,
      expire: 100,
      lastUsed: 720,
      status: 'revoked',
    },
  ]

  const tokenIdMap: bigint[] = []
  for (const item of tokenSeeds) {
    const row = await prisma.mcpToken.create({
      data: {
        userId: adminId,
        tokenName: item.name,
        tokenHash: crypto.createHash('sha256').update(`${item.name}-${crypto.randomUUID()}`).digest('hex'),
        tokenPrefix: item.prefix,
        scopeType: item.scopeType,
        expiresAt: day(item.expire),
        lastUsedAt: hoursAgo(item.lastUsed),
        status: item.status,
        createdAt: day(item.createdAt),
        revokedAt: item.status === 'revoked' ? day(-10) : null,
        permissions: {
          create: item.scopes
            .map((code) => permissionIdMap.get(code))
            .filter((id): id is bigint => Boolean(id))
            .map((permissionId) => ({ permissionId })),
        },
        projectScopes: {
          create: item.projects
            .map((code) => projectIdMap.get(code))
            .filter((id): id is bigint => Boolean(id))
            .map((projectId) => ({ projectId })),
        },
      },
    })
    tokenIdMap.push(row.id)
  }

  const mcpCalls = [
    { tokenIndex: 0, tool: 'get_project_list', status: 'success', detail: '返回 8 条项目数据，数据范围：本人负责或参与。', duration: 86, hours: 2 },
    { tokenIndex: 1, tool: 'get_expiring_resources', status: 'success', detail: '返回 6 条 30 天内到期资源。', duration: 121, hours: 7 },
    { tokenIndex: 2, tool: 'update_project', status: 'failed', detail: 'Token 未授权 project:update，请求被拒绝。', duration: 43, hours: 24 },
    { tokenIndex: 0, tool: 'get_project_statistics', status: 'success', detail: '返回项目总数、开发中、维护中及资源到期统计。', duration: 64, hours: 78 },
  ]

  for (const call of mcpCalls) {
    await prisma.mcpCallLog.create({
      data: {
        tokenId: tokenIdMap[call.tokenIndex],
        toolName: call.tool,
        requestParams: { detail: call.detail },
        resultStatus: call.status,
        errorMessage: call.status === 'failed' ? call.detail : null,
        durationMs: call.duration,
        createdAt: hoursAgo(call.hours),
      },
    })
  }

  await prisma.sysConfig.upsert({
    where: { configKey: 'system' },
    create: {
      configKey: 'system',
      value: {
        codePrefix: 'P',
        codeSeparator: '-',
        codeYear: String(new Date().getFullYear()),
        serialLength: 3,
        reminderDays: [30, 15, 7, 3, 1, 0],
        scanTime: '09:00',
        channels: ['inApp', 'desktop'],
        extraReceivers: [],
      },
    },
    update: {},
  })

  console.log('[seed] 完成')
}

main()
  .catch((error) => {
    console.error('[seed] 失败', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

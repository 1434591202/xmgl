#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { apiRequest, toText } from './client.js'

const server = new McpServer({
  name: 'projectos',
  version: '1.1.0',
})

const page = z.coerce.number().int().min(1).optional()
const pageSize = z.coerce.number().int().min(1).max(200).optional()
const id = z.string().min(1)

const projectStatus = z
  .enum(['development', 'testing', 'maintenance', 'delivered', 'paused'])
  .optional()
const followStatus = z.enum(['following', 'converted', 'cancelled']).optional()
const contractStatus = z.enum(['unsigned', 'signed', 'cancelled']).optional()

async function getProject(id: string, tool: string) {
  return apiRequest<Record<string, unknown>>('GET', `/projects/${id}`, { tool })
}

async function getFollowup(id: string, tool: string) {
  return apiRequest<Record<string, unknown>>('GET', `/followups/${id}`, { tool })
}

/* ------------------------------- 项目 ------------------------------- */

server.registerTool(
  'get_project_list',
  {
    title: '查询项目列表',
    description: '分页查询 ProjectOS 项目，可按关键字（编号/名称/客户）、状态、负责人筛选。',
    inputSchema: {
      keyword: z.string().optional().describe('项目编号、名称或客户名称关键字'),
      status: projectStatus,
      ownerId: z.string().optional().describe('负责人的用户 ID'),
      page,
      pageSize,
    },
  },
  async (args) => toText(await apiRequest('GET', '/projects', { tool: 'get_project_list', query: args })),
)

server.registerTool(
  'get_project_detail',
  {
    title: '查询项目详情',
    description: '查询单个项目的完整资料，包含成员、进度、客户资料与禅道地址。',
    inputSchema: { id },
  },
  async (args) => toText(await getProject(args.id, 'get_project_detail')),
)

server.registerTool(
  'create_project',
  {
    title: '创建项目',
    description: '创建正式项目。项目编号由系统自动生成。',
    inputSchema: {
      name: z.string().min(1).describe('项目名称'),
      customer: z.string().min(1).describe('客户名称'),
      category: z.string().optional().describe('项目分类'),
      status: projectStatus,
      ownerId: z.string().optional().describe('负责人用户 ID'),
      startDate: z.string().optional().describe('开始日期 YYYY-MM-DD'),
      expectedDate: z.string().optional().describe('预计交付日期 YYYY-MM-DD'),
      progress: z.coerce.number().int().min(0).max(100).optional(),
      zentaoUrl: z.string().optional().describe('禅道地址'),
      customerContact: z.string().optional().describe('客户联系人'),
      customerPhone: z.string().optional().describe('客户联系方式'),
      customerAddress: z.string().optional().describe('客户地址'),
      remark: z.string().optional().describe('项目备注'),
    },
  },
  async (args) =>
    toText(await apiRequest('POST', '/projects', { tool: 'create_project', body: args })),
)

server.registerTool(
  'update_project',
  {
    title: '修改项目',
    description: '修改项目资料，只需传入要变更的字段（名称与客户信息会自动沿用原值）。',
    inputSchema: {
      id,
      name: z.string().optional(),
      customer: z.string().optional(),
      category: z.string().optional(),
      status: projectStatus,
      ownerId: z.string().optional(),
      startDate: z.string().nullable().optional(),
      expectedDate: z.string().nullable().optional(),
      actualDate: z.string().nullable().optional(),
      progress: z.coerce.number().int().min(0).max(100).optional(),
      zentaoUrl: z.string().optional(),
      customerContact: z.string().optional(),
      customerPhone: z.string().optional(),
      customerAddress: z.string().optional(),
      maintenanceStart: z.string().nullable().optional(),
      maintenanceEnd: z.string().nullable().optional(),
      maintenanceNote: z.string().optional(),
      remark: z.string().optional(),
    },
  },
  async (args) => {
    const tool = 'update_project'
    const current = await getProject(args.id, tool)
    const body: Record<string, unknown> = {
      name: args.name ?? current.name,
      customer: args.customer ?? current.customer,
    }
    for (const key of [
      'category',
      'status',
      'ownerId',
      'startDate',
      'expectedDate',
      'actualDate',
      'progress',
      'zentaoUrl',
      'customerContact',
      'customerPhone',
      'customerAddress',
      'maintenanceStart',
      'maintenanceEnd',
      'maintenanceNote',
      'remark',
    ] as const) {
      if (args[key] !== undefined) {
        body[key] = args[key]
      }
    }
    return toText(await apiRequest('PUT', `/projects/${args.id}`, { tool, body }))
  },
)

server.registerTool(
  'delete_project',
  {
    title: '删除项目',
    description: '软删除项目（保留数据可追溯），删除后项目列表不再展示。',
    inputSchema: { id },
  },
  async (args) => toText(await apiRequest('DELETE', `/projects/${args.id}`, { tool: 'delete_project' })),
)

server.registerTool(
  'get_development_projects',
  {
    title: '查询开发中项目',
    description: '项目统筹视图：开发中/测试中项目，含延期标记。',
    inputSchema: { keyword: z.string().optional() },
  },
  async (args) =>
    toText(
      await apiRequest('GET', '/coordination/development', {
        tool: 'get_development_projects',
        query: args,
      }),
    ),
)

server.registerTool(
  'get_maintenance_projects',
  {
    title: '查询维护中项目',
    description: '项目统筹视图：维护中项目，含维护起止时间与说明。',
    inputSchema: { keyword: z.string().optional() },
  },
  async (args) =>
    toText(
      await apiRequest('GET', '/coordination/maintenance', {
        tool: 'get_maintenance_projects',
        query: args,
      }),
    ),
)

server.registerTool(
  'get_project_statistics',
  {
    title: '项目统计',
    description: '工作台统计数据：项目总数、开发中/维护中、待处理跟进、资源到期与最近通知。',
    inputSchema: {},
  },
  async () => toText(await apiRequest('GET', '/dashboard', { tool: 'get_project_statistics' })),
)

/* ------------------------------- 跟进 ------------------------------- */

server.registerTool(
  'get_followup_list',
  {
    title: '查询跟进项目',
    description: '分页查询客户跟进项目，可按关键字、跟进状态、合同状态、负责人筛选。',
    inputSchema: {
      keyword: z.string().optional(),
      status: followStatus,
      contractStatus,
      ownerId: z.string().optional(),
      page,
      pageSize,
    },
  },
  async (args) => toText(await apiRequest('GET', '/followups', { tool: 'get_followup_list', query: args })),
)

server.registerTool(
  'get_followup_detail',
  {
    title: '查询跟进详情',
    description: '查询单个跟进项目及其客户资料、进度与记录数量。',
    inputSchema: { id },
  },
  async (args) => toText(await getFollowup(args.id, 'get_followup_detail')),
)

server.registerTool(
  'create_followup_record',
  {
    title: '新增跟进记录',
    description: '为跟进项目追加一条跟进记录，可同步更新进度。',
    inputSchema: {
      id,
      content: z.string().min(1).describe('跟进内容'),
      feedback: z.string().optional().describe('客户反馈'),
      result: z.string().optional().describe('跟进结果'),
      time: z.string().optional().describe('跟进时间 YYYY-MM-DD'),
      nextTime: z.string().optional().describe('下次跟进时间 YYYY-MM-DD'),
      progress: z.coerce.number().int().min(0).max(100).optional(),
    },
  },
  async (args) => {
    const { id, ...body } = args
    return toText(
      await apiRequest('POST', `/followups/${id}/records`, {
        tool: 'create_followup_record',
        body,
      }),
    )
  },
)

server.registerTool(
  'update_followup',
  {
    title: '修改跟进项目',
    description: '修改跟进项目资料，只需传入要变更的字段。',
    inputSchema: {
      id,
      name: z.string().optional(),
      customer: z.string().optional(),
      contact: z.string().optional(),
      contactPhone: z.string().optional(),
      customerAddress: z.string().optional(),
      ownerId: z.string().optional(),
      devStartDate: z.string().nullable().optional(),
      expectedSignDate: z.string().nullable().optional(),
      progress: z.coerce.number().int().min(0).max(100).optional(),
      zentaoUrl: z.string().optional(),
      remark: z.string().optional(),
    },
  },
  async (args) => {
    const tool = 'update_followup'
    const current = await getFollowup(args.id, tool)
    const body: Record<string, unknown> = {
      name: args.name ?? current.name,
      customer: args.customer ?? current.customer,
    }
    for (const key of [
      'contact',
      'contactPhone',
      'customerAddress',
      'ownerId',
      'devStartDate',
      'expectedSignDate',
      'progress',
      'zentaoUrl',
      'remark',
    ] as const) {
      if (args[key] !== undefined) {
        body[key] = args[key]
      }
    }
    return toText(await apiRequest('PUT', `/followups/${args.id}`, { tool, body }))
  },
)

server.registerTool(
  'convert_followup_project',
  {
    title: '跟进转正式项目',
    description: '将跟进项目转为正式项目（事务处理，保留全部跟进记录），返回新项目编号与 ID。',
    inputSchema: {
      id,
      name: z.string().optional().describe('正式项目名称，默认沿用跟进项目名称'),
      category: z.string().optional(),
      ownerId: z.string().optional(),
      startDate: z.string().optional(),
      expectedDate: z.string().optional(),
      remark: z.string().optional(),
    },
  },
  async (args) => {
    const { id, ...body } = args
    return toText(
      await apiRequest('POST', `/followups/${id}/convert`, {
        tool: 'convert_followup_project',
        body,
      }),
    )
  },
)

/* ------------------------------- 资源与通知 ------------------------------- */

interface ResourceItem {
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
  renewalStatus: string
  remark: string
  remainDays: number | null
}

interface ResourcePage {
  list: ResourceItem[]
  total: number
  page: number
  pageSize: number
}

const resourceRenewalStatus = z
  .enum(['pending', 'renewed', 'stopped'])
  .optional()
  .describe('续费状态：pending 待续费 / renewed 已续费 / stopped 不再续费')

async function fetchResourcePage(tool: string, query: Record<string, unknown>) {
  return apiRequest<ResourcePage>('GET', '/resources', { tool, query })
}

/** 按 ID 查找资源：对列表接口分页扫描（后端未提供单条 GET 接口） */
async function findResource(tool: string, id: string) {
  for (let current = 1; current <= 1000; current += 1) {
    const res = await fetchResourcePage(tool, { page: current, pageSize: 200 })
    const found = (res.list ?? []).find((item) => String(item.id) === id)
    if (found) {
      return found
    }
    if ((res.list ?? []).length < 200 || current * 200 >= (res.total ?? 0)) {
      break
    }
  }
  throw new Error(`资源不存在或无权访问：${id}`)
}

/** 导出用：按筛选条件取全量资源 */
async function listAllResources(tool: string, query: Record<string, unknown>) {
  const all: ResourceItem[] = []
  for (let current = 1; current <= 1000; current += 1) {
    const res = await fetchResourcePage(tool, { ...query, page: current, pageSize: 200 })
    const rows = res.list ?? []
    all.push(...rows)
    if (rows.length < 200 || all.length >= (res.total ?? 0)) {
      break
    }
  }
  return all
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const renewalLabel: Record<string, string> = {
  pending: '待续费',
  renewed: '已续费',
  stopped: '不再续费',
}

function resourcesToCsv(list: ResourceItem[]) {
  const header = [
    '资源ID',
    '资源名称',
    '类型编码',
    '类型名称',
    '关联项目名称',
    '关联项目ID',
    '供应商',
    '购买日期',
    '到期日期',
    '续费价格',
    '负责人',
    '续费状态',
    '剩余天数',
    '备注',
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const row of list) {
    lines.push(
      [
        row.id,
        row.name,
        row.type,
        row.typeName,
        row.projectName,
        row.projectId,
        row.vendor,
        row.purchaseDate,
        row.expireDate,
        row.price,
        row.owner,
        renewalLabel[row.renewalStatus] ?? row.renewalStatus,
        row.remainDays,
        row.remark,
      ]
        .map(csvCell)
        .join(','),
    )
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

server.registerTool(
  'get_resource_list',
  {
    title: '查询资源台账',
    description: '分页查询服务器、域名、数据库等资源，可按关键字、类型、项目、续费状态、到期情况、负责人筛选。',
    inputSchema: {
      keyword: z.string().optional().describe('资源名称、供应商、负责人或关联项目关键字'),
      type: z.string().optional().describe('资源类型编码或名称，如 server/domain/database'),
      typeId: z.string().optional().describe('资源类型 ID（来自 get_resource_types）'),
      projectId: z.string().optional().describe('关联项目 ID'),
      ownerId: z.string().optional().describe('负责人用户 ID'),
      renewalStatus: z.string().optional().describe('pending/renewed/stopped'),
      expiry: z.enum(['expired', 'soon']).optional().describe('expired 已到期 / soon 30 天内到期'),
      page,
      pageSize,
    },
  },
  async (args) => toText(await apiRequest('GET', '/resources', { tool: 'get_resource_list', query: args })),
)

server.registerTool(
  'get_expiring_resources',
  {
    title: '查询即将到期资源',
    description: '查询指定天数内即将到期或已到期的资源。',
    inputSchema: { days: z.coerce.number().int().min(1).max(365).optional().describe('默认 30 天') },
  },
  async (args) =>
    toText(
      await apiRequest('GET', '/resources/expiring', {
        tool: 'get_expiring_resources',
        query: args,
      }),
    ),
)

server.registerTool(
  'get_resource_types',
  {
    title: '查询资源类型',
    description: '查询启用中的资源类型（服务器、域名、数据库等），返回 id、code、name。',
    inputSchema: {},
  },
  async () => toText(await apiRequest('GET', '/resources/types', { tool: 'get_resource_types' })),
)

server.registerTool(
  'get_resource_detail',
  {
    title: '查询资源详情',
    description: '按资源 ID 查询单条资源的完整资料。',
    inputSchema: { id },
  },
  async (args) => toText(await findResource('get_resource_detail', args.id)),
)

server.registerTool(
  'create_resource',
  {
    title: '新增资源',
    description: '新增一条资源台账记录（服务器、域名、数据库等），需要资源名称、类型和到期日期。',
    inputSchema: {
      name: z.string().min(1).describe('资源名称'),
      type: z.string().optional().describe('资源类型编码或名称，如 server/domain/database'),
      typeId: z.string().optional().describe('资源类型 ID（来自 get_resource_types）'),
      projectId: z.string().nullable().optional().describe('关联项目 ID，可不传或传 null'),
      vendor: z.string().optional().describe('供应商'),
      purchaseDate: z.string().nullable().optional().describe('购买日期 YYYY-MM-DD'),
      expireDate: z.string().min(1).describe('到期日期 YYYY-MM-DD'),
      price: z.coerce.number().min(0).optional().describe('续费价格'),
      owner: z.string().optional().describe('负责人姓名'),
      ownerId: z.string().optional().describe('负责人用户 ID'),
      renewalStatus: resourceRenewalStatus,
      remark: z.string().max(1000).optional().describe('备注（切勿写入明文密码）'),
    },
  },
  async (args) => toText(await apiRequest('POST', '/resources', { tool: 'create_resource', body: args })),
)

server.registerTool(
  'update_resource',
  {
    title: '修改资源',
    description: '修改资源资料，只需传入要变更的字段（未传字段沿用原值）。',
    inputSchema: {
      id,
      name: z.string().min(1).optional(),
      type: z.string().optional().describe('资源类型编码或名称'),
      typeId: z.string().optional().describe('资源类型 ID'),
      projectId: z.string().nullable().optional().describe('关联项目 ID，传 null 可清空'),
      vendor: z.string().optional(),
      purchaseDate: z.string().nullable().optional().describe('购买日期 YYYY-MM-DD，传 null 可清空'),
      expireDate: z.string().optional().describe('到期日期 YYYY-MM-DD'),
      price: z.coerce.number().min(0).optional(),
      owner: z.string().optional().describe('负责人姓名'),
      ownerId: z.string().optional().describe('负责人用户 ID'),
      renewalStatus: resourceRenewalStatus,
      remark: z.string().max(1000).optional(),
    },
  },
  async (args) => {
    const tool = 'update_resource'
    const current = await findResource(tool, args.id)
    const body: Record<string, unknown> = {
      name: args.name ?? current.name,
      expireDate: args.expireDate ?? current.expireDate,
      vendor: args.vendor ?? current.vendor,
      purchaseDate: args.purchaseDate !== undefined ? args.purchaseDate : current.purchaseDate || null,
      price: args.price !== undefined ? args.price : current.price,
      owner: args.owner ?? current.owner,
      projectId: args.projectId !== undefined ? args.projectId : current.projectId || null,
      renewalStatus: args.renewalStatus ?? current.renewalStatus,
      remark: args.remark ?? current.remark,
    }
    if (args.typeId !== undefined) {
      body.typeId = args.typeId
    } else if (args.type !== undefined) {
      body.type = args.type
    } else {
      body.type = current.type
    }
    if (args.ownerId !== undefined) {
      body.ownerId = args.ownerId
    } else if (args.owner === undefined) {
      body.ownerId = current.ownerId
    }
    return toText(await apiRequest('PUT', `/resources/${args.id}`, { tool, body }))
  },
)

server.registerTool(
  'delete_resource',
  {
    title: '删除资源',
    description: '按资源 ID 删除资源台账记录。',
    inputSchema: { id },
  },
  async (args) => toText(await apiRequest('DELETE', `/resources/${args.id}`, { tool: 'delete_resource' })),
)

server.registerTool(
  'renew_resource',
  {
    title: '续费资源',
    description: '将资源到期日顺延一个续费周期，并把续费状态标记为已续费。',
    inputSchema: { id },
  },
  async (args) =>
    toText(await apiRequest('POST', `/resources/${args.id}/renew`, { tool: 'renew_resource' })),
)

server.registerTool(
  'export_resources',
  {
    title: '导出资源',
    description:
      '按筛选条件导出资源台账（默认 CSV，带 BOM 可直接用 Excel 打开；也可导出 JSON）。传 outputPath 时保存到本地文件，否则直接返回内容。',
    inputSchema: {
      keyword: z.string().optional(),
      type: z.string().optional().describe('资源类型编码或名称'),
      projectId: z.string().optional(),
      renewalStatus: z.string().optional().describe('pending/renewed/stopped'),
      expiry: z.enum(['expired', 'soon']).optional(),
      format: z.enum(['csv', 'json']).optional().describe('默认 csv'),
      outputPath: z.string().optional().describe('保存到本地文件的绝对路径（如 D:/导出/资源台账.csv），不传则返回文本内容'),
    },
  },
  async (args) => {
    const { format = 'csv', outputPath, ...filters } = args
    const list = await listAllResources('export_resources', filters)
    const content = format === 'json' ? JSON.stringify(list, null, 2) : resourcesToCsv(list)
    if (outputPath) {
      await mkdir(dirname(outputPath), { recursive: true })
      await writeFile(outputPath, content, 'utf8')
      return toText({ total: list.length, format, filePath: outputPath })
    }
    return toText({ total: list.length, format, content })
  },
)

server.registerTool(
  'get_notification_list',
  {
    title: '查询通知',
    description: '查询当前 Token 所属用户的通知列表。read 传 read/unread 过滤，type 传 resource/project/followup/system。',
    inputSchema: {
      read: z.enum(['read', 'unread']).optional(),
      type: z.string().optional(),
      page,
      pageSize,
    },
  },
  async (args) =>
    toText(
      await apiRequest('GET', '/notifications', {
        tool: 'get_notification_list',
        query: args,
      }),
    ),
)

const transport = new StdioServerTransport()
await server.connect(transport)
console.error('[projectos-mcp] 已启动，等待 MCP 客户端调用')

#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { apiRequest, toText } from './client.js'

const server = new McpServer({
  name: 'projectos',
  version: '1.0.0',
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

server.registerTool(
  'get_resource_list',
  {
    title: '查询资源台账',
    description: '分页查询服务器、域名、数据库等资源，可按关键字、类型、项目、续费状态筛选。',
    inputSchema: {
      keyword: z.string().optional(),
      type: z.string().optional().describe('资源类型编码，如 server/domain/database'),
      projectId: z.string().optional(),
      renewalStatus: z.string().optional().describe('pending/renewed/stopped'),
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

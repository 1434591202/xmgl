import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { parsePage } from '../../utils/query'
import {
  addProgressLog,
  createProject,
  deleteProject,
  getProject,
  getSourceFollowup,
  listMembers,
  listProjectOperationLogs,
  listProjectResources,
  listProjects,
  listProgressLogs,
  nextProjectCode,
  removeMember,
  setMembers,
  updateCustomer,
  updateProject,
} from './service'

export const projectsRouter = Router()

const projectBodySchema = z.object({
  name: z.string().trim().min(1, '请输入项目名称').max(200),
  customer: z.string().trim().min(1, '请输入客户名称').max(200),
  category: z.string().trim().max(50).optional(),
  status: z.string().trim().max(30).optional(),
  owner: z.string().trim().max(64).optional(),
  ownerId: z.string().trim().optional(),
  members: z.array(z.string()).optional(),
  memberIds: z.array(z.string()).optional(),
  startDate: z.string().nullable().optional(),
  expectedDate: z.string().nullable().optional(),
  actualDate: z.string().nullable().optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  zentaoUrl: z.string().max(500).optional(),
  remark: z.string().max(2000).optional(),
  customerContact: z.string().max(64).optional(),
  customerPhone: z.string().max(128).optional(),
  customerAddress: z.string().max(500).optional(),
  maintenanceStart: z.string().nullable().optional(),
  maintenanceEnd: z.string().nullable().optional(),
  maintenanceNote: z.string().max(500).optional(),
})

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

projectsRouter.get('/next-code', requirePermission('project:create'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: { code: await nextProjectCode() } })
})

projectsRouter.get('/', requirePermission('project:read'), async (req, res) => {
  const result = await listProjects(req.auth!, req)
  res.json({ code: 'OK', message: 'ok', data: result })
})

projectsRouter.post('/', requirePermission('project:create'), async (req, res) => {
  const input = parseBody(projectBodySchema, req.body)
  const project = await createProject(req.auth!, input)
  res.status(201).json({ code: 'OK', message: 'ok', data: project })
})

projectsRouter.get('/:id', requirePermission('project:read'), async (req, res) => {
  const project = await getProject(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: project })
})

projectsRouter.put('/:id', requirePermission('project:update'), async (req, res) => {
  const input = parseBody(projectBodySchema, req.body)
  const project = await updateProject(req.auth!, req.params.id, input)
  res.json({ code: 'OK', message: 'ok', data: project })
})

projectsRouter.delete('/:id', requirePermission('project:delete'), async (req, res) => {
  const result = await deleteProject(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: result })
})

projectsRouter.put('/:id/customer', requirePermission('project:update'), async (req, res) => {
  const input = parseBody(
    z.object({
      customer: z.string().trim().max(200).optional(),
      customerContact: z.string().max(64).optional(),
      customerPhone: z.string().max(128).optional(),
      customerAddress: z.string().max(500).optional(),
    }),
    req.body,
  )
  const project = await updateCustomer(req.auth!, req.params.id, input)
  res.json({ code: 'OK', message: 'ok', data: project })
})

projectsRouter.get('/:id/members', requirePermission('project:read'), async (req, res) => {
  const members = await listMembers(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: members })
})

projectsRouter.post('/:id/members', requirePermission('project:update'), async (req, res) => {
  const input = parseBody(
    z.object({
      members: z.array(z.string()).optional(),
      memberIds: z.array(z.string()).optional(),
    }),
    req.body,
  )
  const members = await setMembers(req.auth!, req.params.id, input.members ?? [], input.memberIds ?? [])
  res.json({ code: 'OK', message: 'ok', data: members })
})

projectsRouter.delete('/:id/members/:userId', requirePermission('project:update'), async (req, res) => {
  const result = await removeMember(req.auth!, req.params.id, req.params.userId)
  res.json({ code: 'OK', message: 'ok', data: result })
})

projectsRouter.get('/:id/progress-logs', requirePermission('project:read'), async (req, res) => {
  const logs = await listProgressLogs(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: logs })
})

projectsRouter.post('/:id/progress-logs', requirePermission('project:update'), async (req, res) => {
  const input = parseBody(
    z.object({
      progress: z.coerce.number().int().min(0, '进度不能小于 0').max(100, '进度不能大于 100'),
      note: z.string().max(500).optional(),
      reportedAt: z.string().optional(),
    }),
    req.body,
  )
  const log = await addProgressLog(req.auth!, req.params.id, input)
  res.status(201).json({ code: 'OK', message: 'ok', data: log })
})

projectsRouter.get('/:id/resources', requirePermission('resource:read'), async (req, res) => {
  const resources = await listProjectResources(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: resources })
})

projectsRouter.get('/:id/source-followup', requirePermission('project:read'), async (req, res) => {
  const followup = await getSourceFollowup(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: followup })
})

projectsRouter.get('/:id/operation-logs', requirePermission('project:read'), async (req, res) => {
  const logs = await listProjectOperationLogs(req.auth!, req.params.id, parsePage(req, 20))
  res.json({ code: 'OK', message: 'ok', data: logs })
})

import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import {
  createResource,
  deleteResource,
  listExpiringResources,
  listResources,
  listResourceTypes,
  renewResource,
  updateResource,
} from './service'

export const resourcesRouter = Router()

const resourceBodySchema = z.object({
  name: z.string().trim().min(1, '请输入资源名称').max(200),
  type: z.string().trim().optional(),
  typeId: z.string().optional(),
  projectId: z.string({ error: '请选择所属项目' }).trim().min(1, '请选择所属项目'),
  vendor: z.string().max(100).optional(),
  purchaseDate: z.string().nullable().optional(),
  expireDate: z.string().min(1, '请选择到期日期'),
  price: z.coerce.number().min(0).optional(),
  owner: z.string().max(64).optional(),
  ownerId: z.string().optional(),
  renewalStatus: z.string().optional(),
  remark: z.string().max(1000).optional(),
})

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

resourcesRouter.get('/types', requirePermission('resource:read'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listResourceTypes() })
})

resourcesRouter.get('/expiring', requirePermission('resource:read'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listExpiringResources(req.auth!, req) })
})

resourcesRouter.get('/', requirePermission('resource:read'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listResources(req.auth!, req) })
})

resourcesRouter.post('/', requirePermission('resource:create'), async (req, res) => {
  const input = parseBody(resourceBodySchema, req.body)
  res.status(201).json({ code: 'OK', message: 'ok', data: await createResource(req.auth!, input) })
})

resourcesRouter.put('/:id', requirePermission('resource:update'), async (req, res) => {
  const input = parseBody(resourceBodySchema, req.body)
  res.json({ code: 'OK', message: 'ok', data: await updateResource(req.auth!, req.params.id, input) })
})

resourcesRouter.delete('/:id', requirePermission('resource:delete'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await deleteResource(req.auth!, req.params.id) })
})

resourcesRouter.post('/:id/renew', requirePermission('resource:update'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await renewResource(req.auth!, req.params.id) })
})

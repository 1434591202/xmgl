import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import {
  createRule,
  deleteNotification,
  deleteRule,
  listNotifications,
  listRules,
  markAllRead,
  markRead,
  updateRule,
} from './service'

export const notificationsRouter = Router()
export const notificationRulesRouter = Router()

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

notificationsRouter.get('/', requirePermission('notification:read'), async (req, res) => {
  const result = await listNotifications(req.auth!, req)
  res.json({ code: 'OK', message: 'ok', data: result })
})

notificationsRouter.post('/read-all', requirePermission('notification:read'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await markAllRead(req.auth!) })
})

notificationsRouter.post('/:id/read', requirePermission('notification:read'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await markRead(req.auth!, req.params.id) })
})

notificationsRouter.delete('/:id', requirePermission('notification:read'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await deleteNotification(req.auth!, req.params.id) })
})

const ruleBodySchema = z.object({
  name: z.string().trim().min(1, '请输入规则名称').max(100),
  resourceTypeId: z.string().optional(),
  remindDays: z.array(z.coerce.number().int().min(0)).optional(),
  channels: z.array(z.string()).optional(),
  enabled: z.boolean().optional(),
  description: z.string().max(255).optional(),
})

notificationRulesRouter.get('/', requirePermission('notification:manage'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listRules() })
})

notificationRulesRouter.post('/', requirePermission('notification:manage'), async (req, res) => {
  const input = parseBody(ruleBodySchema, req.body)
  res.status(201).json({ code: 'OK', message: 'ok', data: await createRule(input) })
})

notificationRulesRouter.put('/:id', requirePermission('notification:manage'), async (req, res) => {
  const input = parseBody(ruleBodySchema.partial(), req.body)
  res.json({ code: 'OK', message: 'ok', data: await updateRule(req.params.id, input) })
})

notificationRulesRouter.delete('/:id', requirePermission('notification:manage'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await deleteRule(req.params.id) })
})

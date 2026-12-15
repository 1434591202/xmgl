import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import {
  addRecord,
  convertFollowup,
  createFollowup,
  deleteFollowup,
  getFollowup,
  listFollowups,
  listRecords,
  updateCustomer,
  updateFollowup,
} from './service'

export const followupsRouter = Router()

const followupBodySchema = z.object({
  name: z.string().trim().min(1, '请输入项目名称').max(200),
  customer: z.string().trim().min(1, '请输入客户名称').max(200),
  contact: z.string().max(64).optional(),
  contactPhone: z.string().max(128).optional(),
  customerAddress: z.string().max(500).optional(),
  owner: z.string().max(64).optional(),
  ownerId: z.string().optional(),
  devStartDate: z.string().nullable().optional(),
  expectedSignDate: z.string().nullable().optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  zentaoUrl: z.string().max(500).optional(),
  remark: z.string().max(2000).optional(),
})

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

followupsRouter.get('/', requirePermission('followup:read'), async (req, res) => {
  const result = await listFollowups(req.auth!, req)
  res.json({ code: 'OK', message: 'ok', data: result })
})

followupsRouter.post('/', requirePermission('followup:create'), async (req, res) => {
  const input = parseBody(followupBodySchema, req.body)
  const followup = await createFollowup(req.auth!, input)
  res.status(201).json({ code: 'OK', message: 'ok', data: followup })
})

followupsRouter.get('/:id', requirePermission('followup:read'), async (req, res) => {
  const followup = await getFollowup(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: followup })
})

followupsRouter.put('/:id', requirePermission('followup:update'), async (req, res) => {
  const input = parseBody(followupBodySchema, req.body)
  const followup = await updateFollowup(req.auth!, req.params.id, input)
  res.json({ code: 'OK', message: 'ok', data: followup })
})

followupsRouter.delete('/:id', requirePermission('followup:update'), async (req, res) => {
  const result = await deleteFollowup(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: result })
})

followupsRouter.put('/:id/customer', requirePermission('followup:update'), async (req, res) => {
  const input = parseBody(
    z.object({
      customer: z.string().trim().max(200).optional(),
      contact: z.string().max(64).optional(),
      contactPhone: z.string().max(128).optional(),
      customerAddress: z.string().max(500).optional(),
    }),
    req.body,
  )
  const followup = await updateCustomer(req.auth!, req.params.id, input)
  res.json({ code: 'OK', message: 'ok', data: followup })
})

followupsRouter.get('/:id/records', requirePermission('followup:read'), async (req, res) => {
  const records = await listRecords(req.auth!, req.params.id)
  res.json({ code: 'OK', message: 'ok', data: records })
})

followupsRouter.post('/:id/records', requirePermission('followup:update'), async (req, res) => {
  const input = parseBody(
    z.object({
      content: z.string().trim().min(1, '请输入跟进内容').max(2000),
      feedback: z.string().max(2000).optional(),
      nextTime: z.string().nullable().optional(),
      result: z.string().max(255).optional(),
      time: z.string().optional(),
      progress: z.coerce.number().int().min(0).max(100).optional(),
    }),
    req.body,
  )
  const record = await addRecord(req.auth!, req.params.id, input)
  res.status(201).json({ code: 'OK', message: 'ok', data: record })
})

followupsRouter.post('/:id/convert', requirePermission('followup:convert'), async (req, res) => {
  const input = parseBody(
    z.object({
      name: z.string().trim().max(200).optional(),
      category: z.string().trim().max(50).optional(),
      owner: z.string().max(64).optional(),
      ownerId: z.string().optional(),
      startDate: z.string().optional(),
      expectedDate: z.string().optional(),
      remark: z.string().max(2000).optional(),
    }),
    req.body,
  )
  const result = await convertFollowup(req.auth!, req.params.id, input)
  res.status(201).json({ code: 'OK', message: 'ok', data: result })
})

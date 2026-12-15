import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { createUser, listDepartments, listUserOptions, listUsers, resetPassword, setUserStatus, updateUser } from './service'

export const usersRouter = Router()

const userBodySchema = z.object({
  username: z.string().trim().min(1, '请输入账号').max(64).optional(),
  password: z.string().min(6, '密码至少 6 位').max(128).optional(),
  realName: z.string().trim().max(64).optional(),
  phone: z.string().max(32).optional(),
  email: z.string().max(128).optional(),
  roleIds: z.array(z.string()).optional(),
  roleNames: z.array(z.string()).optional(),
  roleName: z.string().max(64).optional(),
  departmentId: z.string().optional(),
  department: z.string().max(100).optional(),
})

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

usersRouter.get('/', requirePermission('system:user'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listUsers(req) })
})

// 负责人 / 成员选择用的用户目录，登录后即可访问
usersRouter.get('/options', async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listUserOptions() })
})

usersRouter.get('/departments', requirePermission('system:user'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listDepartments() })
})

usersRouter.post('/', requirePermission('system:user'), async (req, res) => {
  const input = parseBody(userBodySchema, req.body)
  res.status(201).json({ code: 'OK', message: 'ok', data: await createUser(req.auth!, input) })
})

usersRouter.put('/:id', requirePermission('system:user'), async (req, res) => {
  const input = parseBody(userBodySchema.partial(), req.body)
  res.json({ code: 'OK', message: 'ok', data: await updateUser(req.auth!, req.params.id, input) })
})

usersRouter.post('/:id/disable', requirePermission('system:user'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await setUserStatus(req.auth!, req.params.id, 'disabled') })
})

usersRouter.post('/:id/enable', requirePermission('system:user'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await setUserStatus(req.auth!, req.params.id, 'active') })
})

usersRouter.post('/:id/reset-password', requirePermission('system:user'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await resetPassword(req.auth!, req.params.id) })
})

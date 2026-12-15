import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { changeOwnPassword, getOwnProfile, updateOwnProfile } from './service'

export const profileRouter = Router()

profileRouter.use(requireAuth)

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

profileRouter.get('/', async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await getOwnProfile(req.auth!.userId) })
})

profileRouter.put('/', async (req, res) => {
  const input = parseBody(
    z.object({
      realName: z.string().trim().min(1, '请输入姓名').max(64).optional(),
      phone: z.string().max(32).optional(),
      email: z.string().max(128).optional(),
    }),
    req.body,
  )
  res.json({ code: 'OK', message: 'ok', data: await updateOwnProfile(req.auth!.userId, input) })
})

profileRouter.put('/password', async (req, res) => {
  const input = parseBody(
    z.object({
      oldPassword: z.string().min(1, '请输入原密码').max(128),
      newPassword: z.string().min(6, '新密码至少 6 位').max(64),
    }),
    req.body,
  )
  res.json({ code: 'OK', message: 'ok', data: await changeOwnPassword(req.auth!.userId, input) })
})

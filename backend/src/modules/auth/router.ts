import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { getProfile, login } from './service'

export const authRouter = Router()

const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入账号').max(64, '账号过长'),
  password: z.string().min(1, '请输入密码').max(128, '密码过长'),
})

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }

  const result = await login(parsed.data.username, parsed.data.password, { ip: req.ip })
  res.json({ code: 'OK', message: 'ok', data: result })
})

authRouter.post('/logout', requireAuth, (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: null })
})

authRouter.get('/me', requireAuth, async (req, res) => {
  const profile = await getProfile(req.auth!.userId)
  res.json({ code: 'OK', message: 'ok', data: profile })
})

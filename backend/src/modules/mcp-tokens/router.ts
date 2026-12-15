import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { createToken, listTokens, revokeToken } from './service'

export const mcpTokensRouter = Router()

mcpTokensRouter.get('/', requirePermission('system:token'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listTokens(req.auth!) })
})

mcpTokensRouter.post('/', requirePermission('system:token'), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(1, '请输入 Token 名称').max(100),
      expiresInDays: z.coerce.number().int().positive().optional(),
      scopes: z.array(z.string()).optional(),
      scopeType: z.string().optional(),
      projectIds: z.array(z.string()).optional(),
    })
    .safeParse(req.body ?? {})

  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }

  res.status(201).json({ code: 'OK', message: 'ok', data: await createToken(req.auth!, parsed.data) })
})

mcpTokensRouter.delete('/:id', requirePermission('system:token'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await revokeToken(req.auth!, req.params.id) })
})

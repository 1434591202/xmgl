import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { createRole, deleteRole, listRoleOptions, listRoles, setRolePermissions, updateRole } from './service'

export const rolesRouter = Router()

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }
  return parsed.data
}

rolesRouter.get('/', requirePermission('system:role'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listRoles() })
})

// 用户管理分配角色用的目录，登录后即可访问
rolesRouter.get('/options', async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listRoleOptions() })
})

rolesRouter.post('/', requirePermission('system:role'), async (req, res) => {
  const input = parseBody(
    z.object({
      name: z.string().trim().min(1, '请输入角色名称').max(64),
      code: z.string().trim().max(64).optional(),
      description: z.string().max(255).optional(),
      dataScope: z.string().optional(),
      permissions: z.array(z.string()).optional(),
    }),
    req.body,
  )
  res.status(201).json({ code: 'OK', message: 'ok', data: await createRole(req.auth!, input) })
})

rolesRouter.put('/:id', requirePermission('system:role'), async (req, res) => {
  const input = parseBody(
    z.object({
      name: z.string().trim().min(1).max(64).optional(),
      description: z.string().max(255).optional(),
      dataScope: z.string().optional(),
    }),
    req.body,
  )
  res.json({ code: 'OK', message: 'ok', data: await updateRole(req.auth!, req.params.id, input) })
})

rolesRouter.put('/:id/permissions', requirePermission('system:role'), async (req, res) => {
  const input = parseBody(
    z.object({
      permissions: z.array(z.string()).default([]),
    }),
    req.body,
  )
  res.json({ code: 'OK', message: 'ok', data: await setRolePermissions(req.auth!, req.params.id, input.permissions) })
})

rolesRouter.delete('/:id', requirePermission('system:role'), async (req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await deleteRole(req.auth!, req.params.id) })
})

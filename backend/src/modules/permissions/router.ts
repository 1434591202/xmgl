import { Router } from 'express'
import { requirePermission } from '../../middleware/auth'
import { listPermissionGroups } from '../roles/service'

export const permissionsRouter = Router()

permissionsRouter.get('/', requirePermission('system:role'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listPermissionGroups() })
})

// MCP Token 授权范围选择用的权限目录，登录后即可访问
permissionsRouter.get('/options', async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listPermissionGroups() })
})

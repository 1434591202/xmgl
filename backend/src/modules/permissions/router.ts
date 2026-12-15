import { Router } from 'express'
import { requirePermission } from '../../middleware/auth'
import { listPermissionGroups } from '../roles/service'

export const permissionsRouter = Router()

permissionsRouter.get('/', requirePermission('system:role'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await listPermissionGroups() })
})

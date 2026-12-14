import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const rolesRouter = Router()

rolesRouter.get('/', requirePermission('role:manage'), notImplemented)
rolesRouter.post('/', requirePermission('role:manage'), notImplemented)
rolesRouter.put('/:id', requirePermission('role:manage'), notImplemented)
rolesRouter.put('/:id/permissions', requirePermission('role:manage'), notImplemented)

import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const resourcesRouter = Router()

resourcesRouter.get('/', requirePermission('resource:read'), notImplemented)
resourcesRouter.get('/expiring', requirePermission('resource:read'), notImplemented)
resourcesRouter.get('/types', requirePermission('resource:read'), notImplemented)
resourcesRouter.post('/', requirePermission('resource:create'), notImplemented)
resourcesRouter.put('/:id', requirePermission('resource:update'), notImplemented)
resourcesRouter.delete('/:id', requirePermission('resource:delete'), notImplemented)

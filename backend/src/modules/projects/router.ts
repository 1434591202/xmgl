import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const projectsRouter = Router()

projectsRouter.get('/', requirePermission('project:read'), notImplemented)
projectsRouter.post('/', requirePermission('project:create'), notImplemented)
projectsRouter.get('/:id', requirePermission('project:read'), notImplemented)
projectsRouter.put('/:id', requirePermission('project:update'), notImplemented)
projectsRouter.delete('/:id', requirePermission('project:delete'), notImplemented)

projectsRouter.get('/:id/members', requirePermission('project:read'), notImplemented)
projectsRouter.post('/:id/members', requirePermission('project:update'), notImplemented)

projectsRouter.get('/:id/progress-logs', requirePermission('project:read'), notImplemented)
projectsRouter.post('/:id/progress-logs', requirePermission('project:update'), notImplemented)

projectsRouter.get('/:id/resources', requirePermission('resource:read'), notImplemented)
projectsRouter.post('/:id/resources', requirePermission('resource:create'), notImplemented)

projectsRouter.get('/:id/operation-logs', requirePermission('project:read'), notImplemented)

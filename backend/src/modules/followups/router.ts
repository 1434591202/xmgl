import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const followupsRouter = Router()

followupsRouter.get('/', requirePermission('followup:read'), notImplemented)
followupsRouter.post('/', requirePermission('followup:create'), notImplemented)
followupsRouter.get('/:id', requirePermission('followup:read'), notImplemented)
followupsRouter.put('/:id', requirePermission('followup:update'), notImplemented)

followupsRouter.get('/:id/records', requirePermission('followup:read'), notImplemented)
followupsRouter.post('/:id/records', requirePermission('followup:update'), notImplemented)

followupsRouter.post('/:id/convert', requirePermission('followup:convert'), notImplemented)

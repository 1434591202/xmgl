import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const notificationsRouter = Router()

notificationsRouter.get('/', requirePermission('notification:read'), notImplemented)
notificationsRouter.post('/:id/read', requirePermission('notification:read'), notImplemented)

export const notificationRulesRouter = Router()

notificationRulesRouter.get('/', requirePermission('notification:manage'), notImplemented)
notificationRulesRouter.post('/', requirePermission('notification:manage'), notImplemented)
notificationRulesRouter.put('/:id', requirePermission('notification:manage'), notImplemented)

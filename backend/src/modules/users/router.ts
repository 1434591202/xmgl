import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const usersRouter = Router()

usersRouter.get('/', requirePermission('user:manage'), notImplemented)
usersRouter.post('/', requirePermission('user:manage'), notImplemented)
usersRouter.put('/:id', requirePermission('user:manage'), notImplemented)
usersRouter.post('/:id/disable', requirePermission('user:manage'), notImplemented)
usersRouter.post('/:id/reset-password', requirePermission('user:manage'), notImplemented)

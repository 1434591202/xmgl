import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const permissionsRouter = Router()

permissionsRouter.get('/', requirePermission('role:manage'), notImplemented)

import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const coordinationRouter = Router()

coordinationRouter.get('/development', requirePermission('project:coordinate'), notImplemented)
coordinationRouter.get('/maintenance', requirePermission('project:coordinate'), notImplemented)

import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requirePermission } from '../../middleware/auth'

export const mcpTokensRouter = Router()

mcpTokensRouter.get('/', requirePermission('mcp:manage'), notImplemented)
mcpTokensRouter.post('/', requirePermission('mcp:manage'), notImplemented)
mcpTokensRouter.delete('/:id', requirePermission('mcp:manage'), notImplemented)

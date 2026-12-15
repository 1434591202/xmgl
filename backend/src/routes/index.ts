import { Router } from 'express'
import { prisma } from '../config/prisma'
import { requireAuth } from '../middleware/auth'
import { mcpTokenAuth } from '../middleware/mcp-token'
import { authRouter } from '../modules/auth/router'
import { coordinationRouter } from '../modules/coordination/router'
import { dashboardRouter } from '../modules/dashboard/router'
import { followupsRouter } from '../modules/followups/router'
import { logsRouter } from '../modules/logs/router'
import { mcpTokensRouter } from '../modules/mcp-tokens/router'
import { notificationsRouter, notificationRulesRouter } from '../modules/notifications/router'
import { permissionsRouter } from '../modules/permissions/router'
import { profileRouter } from '../modules/profile/router'
import { projectsRouter } from '../modules/projects/router'
import { resourcesRouter } from '../modules/resources/router'
import { rolesRouter } from '../modules/roles/router'
import { systemConfigRouter } from '../modules/system-config/router'
import { usersRouter } from '../modules/users/router'

export const apiRouter = Router()

apiRouter.get('/health', async (_req, res) => {
  let database = 'up'
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch {
    database = 'down'
  }

  res.json({
    code: 'OK',
    message: 'ok',
    data: { status: database === 'up' ? 'ok' : 'degraded', database, time: new Date().toISOString() },
  })
})

apiRouter.use('/auth', authRouter)

// MCP Token（pos_sk_ 开头）与登录 Token 共用同一套业务接口
apiRouter.use(mcpTokenAuth)

// 除健康检查与登录外，所有业务接口都必须先通过身份认证
apiRouter.use(requireAuth)

apiRouter.use('/users', usersRouter)
apiRouter.use('/profile', profileRouter)
apiRouter.use('/roles', rolesRouter)
apiRouter.use('/permissions', permissionsRouter)
apiRouter.use('/projects', projectsRouter)
apiRouter.use('/coordination', coordinationRouter)
apiRouter.use('/followups', followupsRouter)
apiRouter.use('/resources', resourcesRouter)
apiRouter.use('/notifications', notificationsRouter)
apiRouter.use('/notification-rules', notificationRulesRouter)
apiRouter.use('/mcp-tokens', mcpTokensRouter)
apiRouter.use('/system-config', systemConfigRouter)
apiRouter.use('/dashboard', dashboardRouter)
apiRouter.use('/', logsRouter)

import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/prisma'
import { HttpError, UnauthorizedError } from '../utils/http-error'
import { resolveScope } from './auth'

const TOKEN_PREFIX = 'pos_sk_'

function requestToolName(req: Request): string {
  const header = req.headers['x-mcp-tool']
  if (typeof header === 'string' && header.trim()) {
    return header.trim().slice(0, 100)
  }
  return `${req.method} ${req.originalUrl}`.slice(0, 100)
}

function requestParams(req: Request): Record<string, unknown> | null {
  const payload: Record<string, unknown> = {}
  if (Object.keys(req.query).length > 0) {
    payload.query = req.query
  }
  if (req.body && typeof req.body === 'object' && Object.keys(req.body as object).length > 0) {
    payload.body = req.body
  }
  return Object.keys(payload).length > 0 ? payload : null
}

/**
 * MCP Token 鉴权：Authorization: Bearer pos_sk_xxx
 * 每次调用校验 Token 状态、有效期、账号状态、Token 权限与项目范围，并记录调用日志
 */
export async function mcpTokenAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith(`Bearer ${TOKEN_PREFIX}`)) {
    return next()
  }

  const plain = header.slice(7).trim()
  const tokenHash = crypto.createHash('sha256').update(plain).digest('hex')

  try {
    const token = await prisma.mcpToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: { select: { code: true } } } },
                  },
                },
              },
            },
          },
        },
        permissions: { include: { permission: { select: { code: true } } } },
        projectScopes: { select: { projectId: true } },
      },
    })

    if (!token) {
      throw new UnauthorizedError('MCP Token 无效')
    }
    if (token.status !== 'active') {
      throw new UnauthorizedError('MCP Token 已撤销')
    }
    if (token.expiresAt && token.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedError('MCP Token 已过期')
    }

    const user = token.user
    if (!user || user.status !== 'active') {
      throw new UnauthorizedError('MCP Token 所属账号不存在或已被禁用')
    }

    const userPermissions = new Set<string>()
    const scopes: string[] = []
    const roles: string[] = []
    for (const userRole of user.userRoles) {
      roles.push(userRole.role.code)
      scopes.push(userRole.role.dataScope)
      for (const item of userRole.role.rolePermissions) {
        userPermissions.add(item.permission.code)
      }
    }

    // Token 权限不能超过账号当时的有效权限
    const permissions = token.permissions
      .map((item) => item.permission.code)
      .filter((code) => userPermissions.has(code))

    const toolName = requestToolName(req)
    req.auth = {
      userId: user.id.toString(),
      username: user.username,
      realName: user.realName ?? user.username,
      roles,
      permissions,
      scope: resolveScope(scopes),
      projectIds:
        token.scopeType === 'specified'
          ? token.projectScopes.map((item) => item.projectId.toString())
          : undefined,
    }
    req.mcp = { tokenId: token.id.toString(), toolName }

    const startedAt = Date.now()
    void prisma.mcpToken
      .update({ where: { id: token.id }, data: { lastUsedAt: new Date() } })
      .catch(() => undefined)

    res.on('finish', () => {
      const success = res.statusCode < 400
      void prisma.mcpCallLog
        .create({
          data: {
            tokenId: token.id,
            toolName,
            requestParams: requestParams(req) as never,
            resultStatus: success ? 'success' : 'failed',
            errorMessage: success ? null : `HTTP ${res.statusCode}`,
            durationMs: Date.now() - startedAt,
          },
        })
        .catch(() => undefined)
    })

    next()
  } catch (error) {
    next(error instanceof HttpError ? error : new UnauthorizedError('MCP Token 校验失败'))
  }
}

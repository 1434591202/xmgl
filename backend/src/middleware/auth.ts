import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env'
import { prisma } from '../config/prisma'
import { ForbiddenError, HttpError, UnauthorizedError } from '../utils/http-error'

export type DataScope = 'all' | 'department' | 'self' | 'assigned'

export interface AuthUser {
  userId: string
  username: string
  realName: string
  roles: string[]
  permissions: string[]
  scope: DataScope
  departmentId: string | null
}

interface JwtPayload {
  sub: string
  username: string
  roles?: string[]
}

/** 多角色合并数据范围，取最宽的一项 */
function resolveScope(scopes: string[]): DataScope {
  if (scopes.includes('all')) {
    return 'all'
  }
  if (scopes.includes('department')) {
    return 'department'
  }
  if (scopes.includes('assigned')) {
    return 'assigned'
  }
  return 'self'
}

// 校验登录令牌，并从数据库加载用户、角色权限与数据范围
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return next(new UnauthorizedError())
  }

  let payload: JwtPayload
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET) as JwtPayload
  } catch {
    return next(new UnauthorizedError('登录令牌无效或已过期'))
  }

  if (!payload.sub || !/^\d+$/.test(payload.sub)) {
    return next(new UnauthorizedError('登录令牌无效或已过期'))
  }

  try {
    const user = await prisma.sysUser.findUnique({
      where: { id: BigInt(payload.sub) },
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
    })

    if (!user || user.status !== 'active') {
      return next(new UnauthorizedError('账号不存在或已被禁用'))
    }

    const permissionSet = new Set<string>()
    for (const userRole of user.userRoles) {
      for (const item of userRole.role.rolePermissions) {
        permissionSet.add(item.permission.code)
      }
    }

    req.auth = {
      userId: user.id.toString(),
      username: user.username,
      realName: user.realName ?? user.username,
      roles: user.userRoles.map((item) => item.role.code),
      permissions: [...permissionSet],
      scope: resolveScope(user.userRoles.map((item) => item.role.dataScope)),
      departmentId: user.departmentId ? user.departmentId.toString() : null,
    }
    next()
  } catch (error) {
    next(error instanceof HttpError ? error : new UnauthorizedError('登录状态校验失败'))
  }
}

// 功能权限校验，权限编码与需求稿一致，如 project:read
export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new UnauthorizedError())
    }
    if (!req.auth.permissions.includes(permission)) {
      return next(new ForbiddenError(`缺少权限：${permission}`))
    }
    next()
  }
}

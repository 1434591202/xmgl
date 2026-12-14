import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env'
import { ForbiddenError, UnauthorizedError } from '../utils/http-error'

export interface AuthUser {
  userId: string
  username: string
  roles: string[]
  permissions: string[]
}

interface JwtPayload {
  sub: string
  username: string
  roles?: string[]
  permissions?: string[]
}

// 校验登录令牌，并挂载当前用户上下文
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return next(new UnauthorizedError())
  }

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as JwtPayload
    req.auth = {
      userId: payload.sub,
      username: payload.username,
      roles: payload.roles ?? [],
      permissions: payload.permissions ?? [],
    }
    next()
  } catch {
    next(new UnauthorizedError('登录令牌无效或已过期'))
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

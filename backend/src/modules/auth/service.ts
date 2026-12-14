import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../../config/prisma'
import { env } from '../../config/env'
import { ForbiddenError, UnauthorizedError } from '../../utils/http-error'

export interface AuthProfile {
  id: string
  username: string
  realName?: string
  roles: string[]
  permissions: string[]
}

export interface LoginResult {
  token: string
  user: AuthProfile
}

const userInclude = {
  userRoles: { include: { role: true } },
} as const

function toProfile(user: {
  id: bigint
  username: string
  realName: string | null
  userRoles: { role: { code: string } }[]
}): AuthProfile {
  return {
    id: user.id.toString(),
    username: user.username,
    realName: user.realName ?? undefined,
    roles: user.userRoles.map((item) => item.role.code),
    // 当前按角色控制权限，权限码留空
    permissions: [],
  }
}

export async function login(username: string, password: string): Promise<LoginResult> {
  const user = await prisma.sysUser.findUnique({
    where: { username },
    include: userInclude,
  })

  if (!user) {
    throw new UnauthorizedError('账号或密码错误')
  }

  if (user.status !== 'active') {
    throw new ForbiddenError('账号已被禁用')
  }

  const matched = await bcrypt.compare(password, user.passwordHash)
  if (!matched) {
    throw new UnauthorizedError('账号或密码错误')
  }

  const profile = toProfile(user)
  const token = jwt.sign({ username: user.username, roles: profile.roles }, env.JWT_SECRET, {
    subject: user.id.toString(),
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })

  return { token, user: profile }
}

export async function getProfile(userId: string): Promise<AuthProfile> {
  const user = await prisma.sysUser.findUnique({
    where: { id: BigInt(userId) },
    include: userInclude,
  })

  if (!user) {
    throw new UnauthorizedError('账号不存在或已被删除')
  }

  if (user.status !== 'active') {
    throw new ForbiddenError('账号已被禁用')
  }

  return toProfile(user)
}

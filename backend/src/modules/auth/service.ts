import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../../config/prisma'
import { env } from '../../config/env'
import { ForbiddenError, UnauthorizedError } from '../../utils/http-error'
import { writeAuditLog } from '../../utils/audit'

export interface AuthProfile {
  id: string
  username: string
  realName?: string
  department?: string
  roles: string[]
  roleNames: string[]
  permissions: string[]
  dataScope: string
}

export interface LoginResult {
  token: string
  user: AuthProfile
}

const userInclude = {
  department: { select: { name: true } },
  userRoles: {
    include: {
      role: {
        include: {
          rolePermissions: { include: { permission: { select: { code: true } } } },
        },
      },
    },
  },
} as const

type UserWithRoles = Awaited<ReturnType<typeof findUser>> extends infer T ? NonNullable<T> : never

function findUser(where: { id?: bigint; username?: string }) {
  return prisma.sysUser.findFirst({
    where: where.username ? { username: where.username } : { id: where.id },
    include: userInclude,
  })
}

function toProfile(user: UserWithRoles): AuthProfile {
  const permissions = new Set<string>()
  const roleNames: string[] = []
  const scopes: string[] = []

  for (const userRole of user.userRoles) {
    roleNames.push(userRole.role.name)
    scopes.push(userRole.role.dataScope)
    for (const item of userRole.role.rolePermissions) {
      permissions.add(item.permission.code)
    }
  }

  const dataScope = scopes.includes('all')
    ? 'all'
    : scopes.includes('department')
      ? 'department'
      : scopes.includes('assigned')
        ? 'assigned'
        : 'self'

  return {
    id: user.id.toString(),
    username: user.username,
    realName: user.realName ?? undefined,
    department: user.department?.name ?? undefined,
    roles: user.userRoles.map((item) => item.role.code),
    roleNames,
    permissions: [...permissions],
    dataScope,
  }
}

export async function login(
  username: string,
  password: string,
  options: { ip?: string | null } = {},
): Promise<LoginResult> {
  const user = await findUser({ username })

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

  await prisma.sysUser.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  })

  const profile = toProfile(user)
  const token = jwt.sign({ username: user.username, roles: profile.roles }, env.JWT_SECRET, {
    subject: user.id.toString(),
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })

  await writeAuditLog({
    userId: user.id,
    module: 'auth',
    action: '登录系统',
    targetType: 'user',
    targetId: user.id,
    ip: options.ip ?? null,
    detail: { message: `账号 ${user.username} 登录成功` },
  })

  return { token, user: profile }
}

export async function getProfile(userId: string): Promise<AuthProfile> {
  const user = await findUser({ id: BigInt(userId) })

  if (!user) {
    throw new UnauthorizedError('账号不存在或已被删除')
  }

  if (user.status !== 'active') {
    throw new ForbiddenError('账号已被禁用')
  }

  return toProfile(user)
}

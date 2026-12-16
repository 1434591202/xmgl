import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { prisma } from '../../config/prisma'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { parsePage, pageResult, queryString } from '../../utils/query'
import { userToDto } from '../../utils/mapping'
import type { AuthUser } from '../../middleware/auth'
import type { Prisma } from '@prisma/client'
import type { Request } from 'express'

const userInclude = {
  userRoles: { include: { role: { select: { id: true, name: true, code: true } } } },
} satisfies Prisma.SysUserInclude

const SUPER_ADMIN_CODE = 'super_admin'

function actorIsSuperAdmin(actor: AuthUser) {
  return actor.roles.includes(SUPER_ADMIN_CODE)
}

function isSuperAdminUser(user: { userRoles: { role: { name: string; code?: string | null } }[] }) {
  return user.userRoles.some(
    (item) => item.role.code === SUPER_ADMIN_CODE || item.role.name === '超级管理员',
  )
}

/** 超级管理员账号只能由超级管理员管理 */
async function assertUserManageable(actor: AuthUser, user: Awaited<ReturnType<typeof findUser>>) {
  if (isSuperAdminUser(user) && !actorIsSuperAdmin(actor)) {
    throw new ForbiddenError('只有超级管理员可以管理超级管理员账号')
  }
}

/** 只有超级管理员可以授予超级管理员角色 */
async function assertRoleAssignable(actor: AuthUser, roleIds: bigint[]) {
  if (roleIds.length === 0) {
    return
  }
  const roles = await prisma.sysRole.findMany({
    where: { id: { in: roleIds } },
    select: { name: true, code: true },
  })
  const hasSuper = roles.some(
    (role) => role.code === SUPER_ADMIN_CODE || role.name === '超级管理员',
  )
  if (hasSuper && !actorIsSuperAdmin(actor)) {
    throw new ForbiddenError('只有超级管理员可以授予超级管理员角色')
  }
}

/** 系统内至少保留一个启用的超级管理员 */
async function assertKeepSuperAdmin(
  user: Awaited<ReturnType<typeof findUser>>,
  roleIds: bigint[],
) {
  if (!isSuperAdminUser(user)) {
    return
  }
  const roles = await prisma.sysRole.findMany({
    where: { id: { in: roleIds } },
    select: { name: true, code: true },
  })
  const keepsSuper = roles.some(
    (role) => role.code === SUPER_ADMIN_CODE || role.name === '超级管理员',
  )
  if (keepsSuper) {
    return
  }
  const count = await prisma.sysUser.count({
    where: { status: 'active', userRoles: { some: { role: { code: SUPER_ADMIN_CODE } } } },
  })
  if (count <= 1) {
    throw new ValidationError('系统必须保留至少一个超级管理员')
  }
}

export async function listUsers(req: Request) {
  const query = parsePage(req, 20)
  const keyword = queryString(req, 'keyword')
  const status = queryString(req, 'status')
  const roleId = queryString(req, 'roleId')

  const where: Prisma.SysUserWhereInput = {
    ...(status && ['active', 'disabled'].includes(status) ? { status } : {}),
    ...(roleId && parseId(roleId) ? { userRoles: { some: { roleId: parseId(roleId)! } } } : {}),
    ...(keyword
      ? {
          OR: [
            { username: { contains: keyword } },
            { realName: { contains: keyword } },
            { phone: { contains: keyword } },
            { email: { contains: keyword } },
          ],
        }
      : {}),
  }

  const [rows, total] = await Promise.all([
    prisma.sysUser.findMany({
      where,
      include: userInclude,
      orderBy: { id: 'asc' },
      skip: query.skip,
      take: query.pageSize,
    }),
    prisma.sysUser.count({ where }),
  ])

  return pageResult(rows.map(userToDto), total, query)
}

/** 负责人 / 成员下拉选项 */
export async function listUserOptions() {
  const rows = await prisma.sysUser.findMany({
    where: { status: 'active' },
    select: { id: true, username: true, realName: true },
    orderBy: { id: 'asc' },
  })
  return rows.map((row) => ({
    id: row.id.toString(),
    username: row.username,
    realName: row.realName ?? row.username,
  }))
}

async function resolveRoleIds(input: { roleIds?: string[]; roleNames?: string[]; roleName?: string }) {
  const ids = new Set<bigint>()

  for (const id of input.roleIds ?? []) {
    const parsed = parseId(id)
    if (parsed) {
      ids.add(parsed)
    }
  }

  const names = [...(input.roleNames ?? []), ...(input.roleName ? [input.roleName] : [])]
  for (const name of names) {
    if (!name) {
      continue
    }
    const role = await prisma.sysRole.findFirst({ where: { name } })
    if (role) {
      ids.add(role.id)
    }
  }

  return [...ids]
}

export interface UserInput {
  username?: string
  password?: string
  realName?: string
  phone?: string
  email?: string
  roleIds?: string[]
  roleNames?: string[]
  roleName?: string
}

export async function createUser(actor: AuthUser, input: UserInput) {
  if (!input.username) {
    throw new ValidationError('请输入账号')
  }
  const password = input.password || '123456'
  if (password.length < 6) {
    throw new ValidationError('密码至少 6 位')
  }

  const exists = await prisma.sysUser.findUnique({ where: { username: input.username } })
  if (exists) {
    throw new ConflictError('账号已存在')
  }

  const roleIds = await resolveRoleIds(input)
  if (roleIds.length === 0) {
    throw new ValidationError('请选择角色')
  }
  await assertRoleAssignable(actor, roleIds)

  const created = await prisma.sysUser.create({
    data: {
      username: input.username,
      passwordHash: await bcrypt.hash(password, 10),
      realName: input.realName || input.username,
      phone: input.phone || null,
      email: input.email || null,
      status: 'active',
      userRoles: { create: roleIds.map((roleId) => ({ roleId })) },
    },
    include: userInclude,
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'user',
    action: '新增用户',
    targetType: `${created.username} ${created.realName ?? ''}`.trim(),
    targetId: created.id,
  })

  return userToDto(created)
}

async function findUser(id: string) {
  const userId = parseId(id)
  if (!userId) {
    throw new ValidationError('用户 ID 不合法')
  }
  const user = await prisma.sysUser.findUnique({ where: { id: userId }, include: userInclude })
  if (!user) {
    throw new NotFoundError('用户不存在')
  }
  return user
}

export async function updateUser(actor: AuthUser, id: string, input: UserInput) {
  const user = await findUser(id)
  await assertUserManageable(actor, user)
  const roleIds = await resolveRoleIds(input)

  if (roleIds.length > 0) {
    await assertRoleAssignable(actor, roleIds)
    await assertKeepSuperAdmin(user, roleIds)
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (roleIds.length > 0) {
      await tx.sysUserRole.deleteMany({ where: { userId: user.id } })
      await tx.sysUserRole.createMany({
        data: roleIds.map((roleId) => ({ userId: user.id, roleId })),
        skipDuplicates: true,
      })
    }

    return tx.sysUser.update({
      where: { id: user.id },
      data: {
        realName: input.realName || user.realName,
        phone: input.phone !== undefined ? input.phone || null : user.phone,
        email: input.email !== undefined ? input.email || null : user.email,
      },
      include: userInclude,
    })
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'user',
    action: '修改用户',
    targetType: `${updated.username} ${updated.realName ?? ''}`.trim(),
    targetId: updated.id,
  })

  return userToDto(updated)
}

export async function setUserStatus(actor: AuthUser, id: string, status: 'active' | 'disabled') {
  const user = await findUser(id)
  await assertUserManageable(actor, user)

  if (status === 'disabled') {
    if (isSuperAdminUser(user)) {
      throw new ValidationError('超级管理员账号不可禁用')
    }
    if (user.id.toString() === actor.userId) {
      throw new ValidationError('不能禁用当前登录账号')
    }
  }

  const updated = await prisma.sysUser.update({
    where: { id: user.id },
    data: { status },
    include: userInclude,
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'user',
    action: status === 'disabled' ? '禁用账号' : '启用账号',
    targetType: `${updated.username} ${updated.realName ?? ''}`.trim(),
    targetId: updated.id,
  })

  return userToDto(updated)
}

export async function resetPassword(actor: AuthUser, id: string) {
  const user = await findUser(id)
  await assertUserManageable(actor, user)
  const tempPassword = crypto.randomBytes(4).toString('hex')

  await prisma.sysUser.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(tempPassword, 10) },
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'user',
    action: '重置密码',
    targetType: `${user.username} ${user.realName ?? ''}`.trim(),
    targetId: user.id,
    detail: { message: '生成临时密码，需重新登录' },
  })

  return { id: user.id.toString(), password: tempPassword }
}

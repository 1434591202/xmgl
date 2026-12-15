import bcrypt from 'bcryptjs'
import { prisma } from '../../config/prisma'
import { NotFoundError, UnauthorizedError, ValidationError } from '../../utils/http-error'
import { writeAuditLog } from '../../utils/audit'
import { formatDateTime } from '../../utils/date'

async function findUser(userId: string) {
  if (!/^\d+$/.test(userId)) {
    throw new UnauthorizedError('登录状态无效')
  }
  const user = await prisma.sysUser.findUnique({
    where: { id: BigInt(userId) },
    include: {
      department: { select: { name: true } },
      userRoles: { include: { role: { select: { name: true, code: true } } } },
    },
  })
  if (!user) {
    throw new NotFoundError('账号不存在')
  }
  if (user.status !== 'active') {
    throw new UnauthorizedError('账号已被禁用')
  }
  return user
}

/** 当前登录人的个人资料 */
export async function getOwnProfile(userId: string) {
  const user = await findUser(userId)
  return {
    id: user.id.toString(),
    username: user.username,
    realName: user.realName ?? user.username,
    phone: user.phone ?? '',
    email: user.email ?? '',
    department: user.department?.name ?? '',
    roleNames: user.userRoles.map((item) => item.role.name),
    roleCodes: user.userRoles.map((item) => item.role.code),
    lastLogin: formatDateTime(user.lastLoginAt),
    createdAt: formatDateTime(user.createdAt),
  }
}

export interface ProfileInput {
  realName?: string
  phone?: string
  email?: string
}

/** 修改本人基础资料，账号与角色不可自行变更 */
export async function updateOwnProfile(userId: string, input: ProfileInput) {
  const user = await findUser(userId)

  const realName = input.realName?.trim()
  if (realName !== undefined && (realName.length === 0 || realName.length > 64)) {
    throw new ValidationError('姓名长度需在 1-64 个字符之间')
  }

  const phone = input.phone?.trim() ?? ''
  if (phone.length > 32) {
    throw new ValidationError('联系电话过长')
  }

  const email = input.email?.trim() ?? ''
  if (email.length > 128 || (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new ValidationError('邮箱格式不正确')
  }

  await prisma.sysUser.update({
    where: { id: user.id },
    data: {
      realName: realName || user.realName,
      phone: phone || null,
      email: email || null,
    },
  })

  await writeAuditLog({
    userId: user.id,
    module: 'user',
    action: '修改个人资料',
    targetType: user.username,
    targetId: user.id,
  })

  return getOwnProfile(userId)
}

/** 修改本人密码，需要校验原密码 */
export async function changeOwnPassword(
  userId: string,
  input: { oldPassword: string; newPassword: string },
) {
  const user = await findUser(userId)

  const matched = await bcrypt.compare(input.oldPassword, user.passwordHash)
  if (!matched) {
    throw new ValidationError('原密码不正确')
  }

  if (input.newPassword.length < 6 || input.newPassword.length > 64) {
    throw new ValidationError('新密码长度需在 6-64 位之间')
  }
  if (input.oldPassword === input.newPassword) {
    throw new ValidationError('新密码不能与原密码相同')
  }

  await prisma.sysUser.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(input.newPassword, 10) },
  })

  await writeAuditLog({
    userId: user.id,
    module: 'user',
    action: '修改密码',
    targetType: user.username,
    targetId: user.id,
    detail: { message: '本人修改登录密码，需重新登录' },
  })

  return { id: user.id.toString() }
}

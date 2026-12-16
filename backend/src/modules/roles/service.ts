import { prisma } from '../../config/prisma'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { roleToDto } from '../../utils/mapping'
import type { AuthUser } from '../../middleware/auth'

const roleInclude = {
  userRoles: { select: { userId: true } },
  rolePermissions: { include: { permission: { select: { code: true } } } },
} as const

const DATA_SCOPES = ['all', 'self', 'assigned']

const SUPER_ADMIN_CODE = 'super_admin'

function assertSuperAdminRolePermission(
  actor: AuthUser,
  role: { name: string; code: string },
) {
  const isSuperAdminRole = role.code === SUPER_ADMIN_CODE || role.name === '超级管理员'
  if (isSuperAdminRole && !actor.roles.includes(SUPER_ADMIN_CODE)) {
    throw new ForbiddenError('只有超级管理员可以管理超级管理员角色')
  }
}

export async function listRoles() {
  const rows = await prisma.sysRole.findMany({
    include: roleInclude,
    orderBy: [{ isBuiltin: 'desc' }, { id: 'asc' }],
  })
  return rows.map(roleToDto)
}

/** 用户管理下拉用的角色目录，登录后即可访问 */
export async function listRoleOptions() {
  const rows = await prisma.sysRole.findMany({
    orderBy: [{ isBuiltin: 'desc' }, { id: 'asc' }],
    select: { id: true, name: true, code: true },
  })
  return rows.map((row) => ({ id: row.id.toString(), name: row.name, code: row.code }))
}

async function findRole(id: string) {
  const roleId = parseId(id)
  if (!roleId) {
    throw new ValidationError('角色 ID 不合法')
  }
  const role = await prisma.sysRole.findUnique({ where: { id: roleId }, include: roleInclude })
  if (!role) {
    throw new NotFoundError('角色不存在')
  }
  return role
}

export async function createRole(
  actor: AuthUser,
  input: { name: string; code?: string; description?: string; dataScope?: string; permissions?: string[] },
) {
  const code = (input.code || `role_${Date.now()}`).trim()
  const exists = await prisma.sysRole.findUnique({ where: { code } })
  if (exists) {
    throw new ConflictError('角色编码已存在')
  }

  const dataScope = input.dataScope && DATA_SCOPES.includes(input.dataScope) ? input.dataScope : 'self'

  const permissions = await prisma.sysPermission.findMany({
    where: { code: { in: input.permissions ?? [] } },
    select: { id: true },
  })

  const created = await prisma.sysRole.create({
    data: {
      code,
      name: input.name,
      description: input.description || null,
      dataScope,
      isBuiltin: false,
      rolePermissions: { create: permissions.map((item) => ({ permissionId: item.id })) },
    },
    include: roleInclude,
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'role',
    action: '新增角色',
    targetType: created.name,
    targetId: created.id,
  })

  return roleToDto(created)
}

export async function updateRole(
  actor: AuthUser,
  id: string,
  input: { name?: string; description?: string; dataScope?: string },
) {
  const role = await findRole(id)
  assertSuperAdminRolePermission(actor, role)

  if (input.dataScope && !DATA_SCOPES.includes(input.dataScope)) {
    throw new ValidationError('数据范围不合法')
  }

  const updated = await prisma.sysRole.update({
    where: { id: role.id },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.dataScope ? { dataScope: input.dataScope } : {}),
    },
    include: roleInclude,
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'role',
    action: '修改角色',
    targetType: updated.name,
    targetId: updated.id,
  })

  return roleToDto(updated)
}

export async function setRolePermissions(actor: AuthUser, id: string, codes: string[]) {
  const role = await findRole(id)
  assertSuperAdminRolePermission(actor, role)

  const permissions = await prisma.sysPermission.findMany({
    where: { code: { in: codes } },
    select: { id: true, code: true },
  })

  if (permissions.length !== new Set(codes).size) {
    throw new ValidationError('存在不合法的权限编码')
  }

  await prisma.$transaction(async (tx) => {
    await tx.sysRolePermission.deleteMany({ where: { roleId: role.id } })
    if (permissions.length > 0) {
      await tx.sysRolePermission.createMany({
        data: permissions.map((item) => ({ roleId: role.id, permissionId: item.id })),
        skipDuplicates: true,
      })
    }
  })

  await writeAuditLog({
    userId: actor.userId,
    module: 'role',
    action: '更新角色权限',
    targetType: role.name,
    targetId: role.id,
    detail: { message: `权限数量：${permissions.length}` },
  })

  const updated = await findRole(id)
  return roleToDto(updated)
}

export async function deleteRole(actor: AuthUser, id: string) {
  const role = await findRole(id)

  if (role.code === SUPER_ADMIN_CODE || role.name === '超级管理员') {
    throw new ConflictError('超级管理员角色不可删除')
  }
  if (role.isBuiltin) {
    throw new ConflictError('内置角色不可删除')
  }
  if (role.userRoles.length > 0) {
    throw new ConflictError('该角色下仍有成员，请先转移成员')
  }

  await prisma.sysRole.delete({ where: { id: role.id } })

  await writeAuditLog({
    userId: actor.userId,
    module: 'role',
    action: '删除角色',
    targetType: role.name,
    targetId: role.id,
  })

  return { id: role.id.toString() }
}

/** 权限分组（供角色配置界面使用） */
export async function listPermissionGroups() {
  const rows = await prisma.sysPermission.findMany({
    orderBy: [{ sort: 'asc' }, { id: 'asc' }],
  })

  const groups = rows.filter((row) => row.type === 'menu')
  const functions = rows.filter((row) => row.type !== 'menu')

  return groups.map((group) => ({
    key: group.code.replace('group:', ''),
    label: group.name,
    items: functions
      .filter((item) => item.parentId === group.id)
      .map((item) => ({ value: item.code, label: item.name })),
  }))
}

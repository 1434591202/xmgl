import type { Prisma } from '@prisma/client'
import type { AuthUser } from '../middleware/auth'

function toId(value: string): bigint | null {
  return /^\d+$/.test(value) ? BigInt(value) : null
}

/** 项目数据范围：全部 / 本部门负责人 / 本人负责或参与 */
export function projectScopeWhere(auth: AuthUser): Prisma.ProjectWhereInput {
  const userId = toId(auth.userId)
  if (auth.scope === 'all' || !userId) {
    return {}
  }
  if (auth.scope === 'department' && auth.departmentId && /^\d+$/.test(auth.departmentId)) {
    const departmentId = BigInt(auth.departmentId)
    return {
      OR: [
        { owner: { departmentId } },
        { members: { some: { user: { departmentId } } } },
        { ownerId: userId },
      ],
    }
  }
  return {
    OR: [{ ownerId: userId }, { members: { some: { userId } } }],
  }
}

/** 跟进数据范围 */
export function followupScopeWhere(auth: AuthUser): Prisma.ProjectFollowupWhereInput {
  const userId = toId(auth.userId)
  if (auth.scope === 'all' || !userId) {
    return {}
  }
  if (auth.scope === 'department' && auth.departmentId && /^\d+$/.test(auth.departmentId)) {
    const departmentId = BigInt(auth.departmentId)
    return { OR: [{ owner: { departmentId } }, { ownerId: userId }] }
  }
  return { ownerId: userId }
}

/** 资源数据范围 */
export function resourceScopeWhere(auth: AuthUser): Prisma.ProjectResourceWhereInput {
  const userId = toId(auth.userId)
  if (auth.scope === 'all' || !userId) {
    return {}
  }
  if (auth.scope === 'department' && auth.departmentId && /^\d+$/.test(auth.departmentId)) {
    const departmentId = BigInt(auth.departmentId)
    return { OR: [{ owner: { departmentId } }, { ownerId: userId }] }
  }
  return { ownerId: userId }
}

/** 判断用户是否在项目数据范围内 */
export async function assertProjectAccess(
  auth: AuthUser,
  project: { ownerId: bigint; members?: { userId: bigint }[] },
): Promise<boolean> {
  if (auth.scope === 'all') {
    return true
  }
  const userId = toId(auth.userId)
  if (!userId) {
    return false
  }
  if (project.ownerId === userId) {
    return true
  }
  return project.members?.some((member) => member.userId === userId) ?? false
}

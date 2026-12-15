import type { Prisma } from '@prisma/client'
import type { AuthUser } from '../middleware/auth'

function toId(value: string): bigint | null {
  return /^\d+$/.test(value) ? BigInt(value) : null
}

/** MCP Token 限定的项目 ID，未限定返回 null */
function tokenProjectIds(auth: AuthUser): bigint[] | null {
  if (!auth.projectIds) {
    return null
  }
  return auth.projectIds.map((value) => toId(value)).filter((value): value is bigint => value !== null)
}

/** 项目数据范围：全部 / 本人负责或参与 / MCP Token 指定项目 */
export function projectScopeWhere(auth: AuthUser): Prisma.ProjectWhereInput {
  const userId = toId(auth.userId)
  const tokenIds = tokenProjectIds(auth)

  const base: Prisma.ProjectWhereInput =
    auth.scope === 'all' || !userId
      ? {}
      : { OR: [{ ownerId: userId }, { members: { some: { userId } } }] }

  if (tokenIds) {
    return { AND: [base, { id: { in: tokenIds } }] }
  }
  return base
}

/** 跟进数据范围 */
export function followupScopeWhere(auth: AuthUser): Prisma.ProjectFollowupWhereInput {
  const userId = toId(auth.userId)
  if (auth.scope === 'all' || !userId) {
    return {}
  }
  return { ownerId: userId }
}

/** 资源数据范围 */
export function resourceScopeWhere(auth: AuthUser): Prisma.ProjectResourceWhereInput {
  const userId = toId(auth.userId)
  const tokenIds = tokenProjectIds(auth)

  const base: Prisma.ProjectResourceWhereInput =
    auth.scope === 'all' || !userId ? {} : { ownerId: userId }

  if (tokenIds) {
    return { AND: [base, { projectId: { in: tokenIds } }] }
  }
  return base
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

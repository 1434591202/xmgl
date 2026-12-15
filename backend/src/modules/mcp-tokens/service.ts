import crypto from 'node:crypto'
import { prisma } from '../../config/prisma'
import { NotFoundError, ValidationError } from '../../utils/http-error'
import { parseId } from '../../utils/code'
import { writeAuditLog } from '../../utils/audit'
import { tokenToDto } from '../../utils/mapping'
import type { AuthUser } from '../../middleware/auth'

const tokenInclude = {
  permissions: { include: { permission: { select: { code: true } } } },
  projectScopes: { include: { project: { select: { projectNo: true } } } },
} as const

export async function listTokens(auth: AuthUser) {
  const rows = await prisma.mcpToken.findMany({
    where: { userId: BigInt(auth.userId) },
    include: tokenInclude,
    orderBy: { id: 'desc' },
  })
  return rows.map(tokenToDto)
}

export async function createToken(
  auth: AuthUser,
  input: {
    name: string
    expiresInDays?: number
    scopes?: string[]
    scopeType?: string
    projectIds?: string[]
  },
) {
  const scopes = input.scopes ?? []
  const invalid = scopes.filter((code) => !auth.permissions.includes(code))
  if (invalid.length > 0) {
    throw new ValidationError(`Token 权限超出当前账号权限：${invalid.join(', ')}`)
  }

  const scopeType = ['all', 'owned', 'specified'].includes(input.scopeType ?? '') ? input.scopeType! : 'specified'

  const projectIds = (input.projectIds ?? [])
    .map((id) => parseId(id))
    .filter((id): id is bigint => Boolean(id))

  if (scopeType === 'specified' && projectIds.length === 0) {
    throw new ValidationError('请至少选择一个项目范围')
  }

  if (projectIds.length > 0) {
    const accessible = await prisma.project.findMany({
      where: {
        id: { in: projectIds },
        deletedAt: null,
        ...(auth.scope === 'all'
          ? {}
          : { OR: [{ ownerId: BigInt(auth.userId) }, { members: { some: { userId: BigInt(auth.userId) } } }] }),
      },
      select: { id: true },
    })
    if (accessible.length !== projectIds.length) {
      throw new ValidationError('存在无权访问的项目')
    }
  }

  const plain = `pos_sk_${crypto.randomBytes(32).toString('hex')}`
  const tokenHash = crypto.createHash('sha256').update(plain).digest('hex')
  const tokenPrefix = `${plain.slice(0, 13)}…${plain.slice(-2)}`
  // expiresInDays = 0 表示永久有效；未传时默认 30 天
  const permanent = input.expiresInDays === 0
  const days = !permanent && input.expiresInDays && input.expiresInDays > 0 ? input.expiresInDays : 30
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + days)

  const permissionRows = await prisma.sysPermission.findMany({
    where: { code: { in: scopes } },
    select: { id: true },
  })

  const created = await prisma.mcpToken.create({
    data: {
      userId: BigInt(auth.userId),
      tokenName: input.name,
      tokenHash,
      tokenPrefix,
      scopeType,
      expiresAt: permanent ? null : expiresAt,
      permissions: { create: permissionRows.map((row) => ({ permissionId: row.id })) },
      projectScopes: {
        create: scopeType === 'specified' ? projectIds.map((projectId) => ({ projectId })) : [],
      },
    },
    include: tokenInclude,
  })

  await writeAuditLog({
    userId: auth.userId,
    module: 'token',
    action: '创建 MCP Token',
    targetType: created.tokenName,
    targetId: created.id,
    detail: { message: permanent ? '永久有效' : `有效期 ${days} 天` },
  })

  return { token: plain, item: tokenToDto(created) }
}

export async function revokeToken(auth: AuthUser, id: string) {
  const tokenId = parseId(id)
  if (!tokenId) {
    throw new ValidationError('Token ID 不合法')
  }

  const token = await prisma.mcpToken.findFirst({
    where: { id: tokenId, userId: BigInt(auth.userId) },
  })
  if (!token) {
    throw new NotFoundError('Token 不存在')
  }

  if (token.status !== 'revoked') {
    await prisma.mcpToken.update({
      where: { id: token.id },
      data: { status: 'revoked', revokedAt: new Date() },
    })

    await writeAuditLog({
      userId: auth.userId,
      module: 'token',
      action: '撤销 MCP Token',
      targetType: token.tokenName,
      targetId: token.id,
    })
  }

  return { id: token.id.toString() }
}

import { prisma } from '../../config/prisma'
import { formatDate } from '../../utils/date'
import { getSystemConfig } from '../system-config/service'

/** 资源到期扫描：按通知规则的提醒节点生成站内通知与发送日志 */
export async function scanExpiringResources(): Promise<{ created: number }> {
  const config = await getSystemConfig()
  const rules = await prisma.notificationRule.findMany({
    where: { enabled: true },
    include: { resourceType: true },
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let created = 0

  for (const rule of rules) {
    const remindDays = rule.remindDays
      .split(',')
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isFinite(item))
    const channels = rule.channels.split(',').map((item) => item.trim())

    for (const remindDay of remindDays) {
      const target = new Date(today)
      target.setDate(target.getDate() + remindDay)

      const resources = await prisma.projectResource.findMany({
        where: {
          expireAt: target,
          renewalStatus: { not: '不再续费' },
          ...(rule.resourceTypeId ? { resourceTypeId: rule.resourceTypeId } : {}),
        },
        include: { owner: true, project: { select: { name: true } } },
      })

      for (const resource of resources) {
        const receiverIds = new Set<string>([resource.ownerId.toString(), ...config.extraReceivers])

        for (const receiverId of receiverIds) {
          if (!/^\d+$/.test(receiverId)) {
            continue
          }
          const userId = BigInt(receiverId)

          for (const channel of channels) {
            try {
              await prisma.notificationLog.create({
                data: {
                  ruleId: rule.id,
                  resourceId: resource.id,
                  userId,
                  remindDays: remindDay,
                  channel,
                  status: channel === 'in_app' ? 'sent' : 'pending',
                  sentAt: channel === 'in_app' ? new Date() : null,
                },
              })
            } catch {
              // 同一规则 / 资源 / 节点 / 接收人 / 渠道已发送，跳过
              continue
            }

            if (channel === 'in_app') {
              await prisma.userNotification.create({
                data: {
                  userId,
                  type: 'resource',
                  title:
                    remindDay === 0
                      ? `资源今日到期：${resource.resourceName}`
                      : `资源 ${remindDay} 天内到期：${resource.resourceName}`,
                  content: `所属项目「${resource.project?.name ?? '共享资源'}」的资源将于 ${formatDate(resource.expireAt)} 到期，请及时处理续费。`,
                  relatedType: resource.project?.name ?? resource.resourceName,
                  relatedId: resource.id,
                },
              })
              created += 1
            }
          }
        }
      }
    }
  }

  return { created }
}

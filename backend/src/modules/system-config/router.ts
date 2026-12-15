import { Router } from 'express'
import { z } from 'zod'
import { requirePermission } from '../../middleware/auth'
import { ValidationError } from '../../utils/http-error'
import { writeAuditLog } from '../../utils/audit'
import { getSystemConfig, saveSystemConfig } from './service'

export const systemConfigRouter = Router()

systemConfigRouter.get('/', requirePermission('system:config'), async (_req, res) => {
  res.json({ code: 'OK', message: 'ok', data: await getSystemConfig() })
})

systemConfigRouter.put('/', requirePermission('system:config'), async (req, res) => {
  const parsed = z
    .object({
      codePrefix: z.string().trim().min(1, '编号前缀不能为空').max(4),
      codeSeparator: z.string().max(2).default('-'),
      codeYear: z.string().max(4).default(String(new Date().getFullYear())),
      serialLength: z.coerce.number().int().min(2).max(6),
      reminderDays: z.array(z.coerce.number().int().min(0)).min(1, '至少选择一个提醒节点'),
      scanTime: z.string().regex(/^\d{2}:\d{2}$/, '扫描时间格式为 HH:mm'),
      channels: z.array(z.string()).min(1, '至少选择一个通知渠道'),
      extraReceivers: z.array(z.string()).optional(),
    })
    .safeParse(req.body ?? {})

  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? '参数错误', parsed.error.issues)
  }

  const data = await saveSystemConfig(
    { ...parsed.data, extraReceivers: parsed.data.extraReceivers ?? [] },
    req.auth!.userId,
  )

  await writeAuditLog({
    userId: req.auth!.userId,
    module: 'config',
    action: '保存系统配置',
    targetType: 'system',
    detail: { message: `编号前缀 ${data.codePrefix}，扫描时间 ${data.scanTime}` },
  })

  res.json({ code: 'OK', message: 'ok', data })
})

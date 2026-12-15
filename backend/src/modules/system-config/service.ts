import { prisma } from '../../config/prisma'

export interface SystemConfig {
  codePrefix: string
  codeSeparator: string
  codeYear: string
  serialLength: number
  reminderDays: number[]
  scanTime: string
  channels: string[]
  extraReceivers: string[]
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  codePrefix: 'P',
  codeSeparator: '-',
  codeYear: String(new Date().getFullYear()),
  serialLength: 3,
  reminderDays: [30, 15, 7, 3, 1, 0],
  scanTime: '09:00',
  channels: ['inApp', 'desktop'],
  extraReceivers: [],
}

export const SYSTEM_CONFIG_KEY = 'system'

/** 读取系统配置，未配置时返回默认值 */
export async function getSystemConfig(): Promise<SystemConfig> {
  const row = await prisma.sysConfig.findUnique({ where: { configKey: SYSTEM_CONFIG_KEY } })
  if (!row) {
    return { ...DEFAULT_SYSTEM_CONFIG }
  }

  const value = (row.value ?? {}) as Partial<SystemConfig>
  return {
    ...DEFAULT_SYSTEM_CONFIG,
    ...value,
    reminderDays: Array.isArray(value.reminderDays) ? value.reminderDays : DEFAULT_SYSTEM_CONFIG.reminderDays,
    channels: Array.isArray(value.channels) ? value.channels : DEFAULT_SYSTEM_CONFIG.channels,
    extraReceivers: Array.isArray(value.extraReceivers) ? value.extraReceivers : [],
  }
}

/** 保存系统配置 */
export async function saveSystemConfig(config: SystemConfig, updatedBy: string | null) {
  const data = {
    codePrefix: config.codePrefix,
    codeSeparator: config.codeSeparator,
    codeYear: config.codeYear,
    serialLength: config.serialLength,
    reminderDays: config.reminderDays,
    scanTime: config.scanTime,
    channels: config.channels,
    extraReceivers: config.extraReceivers,
  }

  await prisma.sysConfig.upsert({
    where: { configKey: SYSTEM_CONFIG_KEY },
    create: {
      configKey: SYSTEM_CONFIG_KEY,
      value: data,
      updatedBy: updatedBy ? BigInt(updatedBy) : null,
    },
    update: {
      value: data,
      updatedBy: updatedBy ? BigInt(updatedBy) : null,
    },
  })

  return data
}

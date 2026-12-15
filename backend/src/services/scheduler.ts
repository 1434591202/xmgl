import { getSystemConfig } from '../modules/system-config/service'
import { scanExpiringResources } from '../modules/notifications/scan'

let lastRunDate = ''

function todayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

async function tick() {
  try {
    const config = await getSystemConfig()
    const now = new Date()
    const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const key = todayKey(now)

    if (current !== config.scanTime || lastRunDate === key) {
      return
    }

    lastRunDate = key
    const result = await scanExpiringResources()
    console.log(`[scheduler] 资源到期扫描完成，新增通知 ${result.created} 条`)
  } catch (error) {
    console.error('[scheduler] 资源到期扫描失败', error)
  }
}

/** 启动进程内定时任务：每分钟检查一次是否到达配置的扫描时间 */
export function startScheduler(): () => void {
  const timer = setInterval(() => {
    void tick()
  }, 60_000)
  timer.unref()
  return () => clearInterval(timer)
}

import { createApp } from './app'
import { env } from './config/env'
import { prisma } from './config/prisma'
import { startScheduler } from './services/scheduler'

const app = createApp()
const stopScheduler = startScheduler()

const server = app.listen(env.PORT, () => {
  console.log(`[ProjectOS] API 服务已启动：http://localhost:${env.PORT}/api/v1`)
})

async function shutdown(signal: string) {
  console.log(`[ProjectOS] 收到 ${signal}，正在关闭服务...`)
  stopScheduler()
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

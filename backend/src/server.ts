import { createApp } from './app'
import { env } from './config/env'

const app = createApp()

const server = app.listen(env.PORT, () => {
  console.log(`[ProjectOS] API 服务已启动：http://localhost:${env.PORT}/api/v1`)
})

function shutdown(signal: string) {
  console.log(`[ProjectOS] 收到 ${signal}，正在关闭服务...`)
  server.close(() => process.exit(0))
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

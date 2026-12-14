import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, '缺少 DATABASE_URL'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET 至少需要 16 位'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  MCP_RATE_LIMIT_PER_MINUTE: z.coerce.number().default(60),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const detail = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
  throw new Error(`环境变量配置错误 -> ${detail}`)
}

export const env = parsed.data

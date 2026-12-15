/** ProjectOS 业务 API 客户端：所有工具共用同一套 REST 接口与 MCP Token 鉴权 */

const baseUrl = (process.env.PROJECTOS_API_BASE ?? 'http://localhost:3000/api/v1').replace(/\/+$/, '')
const token = (process.env.PROJECTOS_MCP_TOKEN ?? '').trim()
const timeout = Number(process.env.PROJECTOS_TIMEOUT_MS ?? 15000)

interface ApiEnvelope<T> {
  code: string
  message: string
  data: T
}

interface RequestOptions {
  tool: string
  query?: Record<string, unknown>
  body?: unknown
}

export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: RequestOptions,
): Promise<T> {
  if (!token) {
    throw new Error('未配置 PROJECTOS_MCP_TOKEN，请在 MCP 客户端配置中填写 ProjectOS 生成的 Token')
  }

  const url = new URL(`${baseUrl}${path}`)
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'X-MCP-Tool': options.tool,
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    })

    const text = await response.text()
    let payload: ApiEnvelope<T> | undefined
    if (text) {
      try {
        payload = JSON.parse(text) as ApiEnvelope<T>
      } catch {
        payload = undefined
      }
    }

    if (!response.ok) {
      throw new Error(payload?.message ?? `ProjectOS 接口返回 ${response.status}`)
    }
    return payload?.data as T
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('ProjectOS 接口调用超时')
    }
    throw error instanceof Error ? error : new Error('ProjectOS 接口调用失败')
  } finally {
    clearTimeout(timer)
  }
}

/** 统一输出为 MCP 文本内容 */
export function toText(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }],
  }
}

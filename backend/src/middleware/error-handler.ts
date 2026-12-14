import type { NextFunction, Request, Response } from 'express'

// 统一错误响应格式：{ code, message, details }
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: `接口不存在：${req.method} ${req.originalUrl}`,
  })
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const status = (err as { status?: number }).status ?? 500
  const code = (err as { code?: string }).code ?? 'INTERNAL_ERROR'
  const message = err instanceof Error ? err.message : '服务器内部错误'
  const details = (err as { details?: unknown }).details

  if (status >= 500) {
    console.error('[server-error]', err)
  }

  res.status(status).json({
    code,
    message: status >= 500 && !(err as { status?: number }).status ? '服务器内部错误' : message,
    ...(details === undefined ? {} : { details }),
  })
}

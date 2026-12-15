export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = '未登录或登录已过期') {
    super(401, 'UNAUTHORIZED', message)
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = '没有权限执行该操作') {
    super(403, 'FORBIDDEN', message)
  }
}

export class NotFoundError extends HttpError {
  constructor(message = '资源不存在') {
    super(404, 'NOT_FOUND', message)
  }
}

export class ValidationError extends HttpError {
  constructor(message = '参数错误', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details)
  }
}

export class ConflictError extends HttpError {
  constructor(message = '数据状态冲突') {
    super(409, 'CONFLICT', message)
  }
}

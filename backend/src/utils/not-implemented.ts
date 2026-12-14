import type { RequestHandler } from 'express'
import { HttpError } from './http-error'

// 一期先声明接口与权限边界，业务实现按模块逐步补齐
export const notImplemented: RequestHandler = () => {
  throw new HttpError(501, 'NOT_IMPLEMENTED', '该接口尚未实现')
}

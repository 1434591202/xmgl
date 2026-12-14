import axios from 'axios'
import { ElMessage } from 'element-plus'

export interface ApiResponse<T> {
  code: string
  message: string
  data: T
}

const TOKEN_KEY = 'projectos_token'

const service = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
})

service.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

service.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status: number | undefined = error.response?.status
    const message: string = error.response?.data?.message ?? error.message ?? '网络异常'

    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
        return Promise.reject(new Error(message))
      }
    }

    ElMessage.error(message || '请求失败，请稍后重试')

    return Promise.reject(new Error(message))
  },
)

export function get<T>(url: string, params?: Record<string, unknown>) {
  return service.get<unknown, ApiResponse<T>>(url, { params })
}

export function post<T>(url: string, data?: unknown) {
  return service.post<unknown, ApiResponse<T>>(url, data)
}

export function put<T>(url: string, data?: unknown) {
  return service.put<unknown, ApiResponse<T>>(url, data)
}

export function del<T>(url: string) {
  return service.delete<unknown, ApiResponse<T>>(url)
}

export { TOKEN_KEY }

import { useUserStore } from '@/stores/user'

/** 按当前登录账号权限决定按钮/操作是否渲染 */
export function usePermission() {
  const userStore = useUserStore()
  const can = (code?: string) => userStore.hasPermission(code)
  return { can }
}

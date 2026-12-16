import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { TOKEN_KEY } from '@/api/request'
import * as authApi from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) ?? '')
  const currentUser = ref<authApi.CurrentUser | null>(null)

  const permissions = computed(() => currentUser.value?.permissions ?? [])
  const isSuperAdmin = computed(() => (currentUser.value?.roles ?? []).includes('super_admin'))

  function hasPermission(code?: string): boolean {
    if (!code) {
      return true
    }
    return isSuperAdmin.value || permissions.value.includes(code)
  }

  async function login(payload: authApi.LoginPayload) {
    const { data } = await authApi.login(payload)
    token.value = data.token
    currentUser.value = data.user
    localStorage.setItem(TOKEN_KEY, data.token)
  }

  async function loadCurrentUser() {
    const { data } = await authApi.fetchCurrentUser()
    currentUser.value = data
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      reset()
    }
  }

  function reset() {
    token.value = ''
    currentUser.value = null
    localStorage.removeItem(TOKEN_KEY)
  }

  return { token, currentUser, permissions, isSuperAdmin, hasPermission, login, loadCurrentUser, logout, reset }
})

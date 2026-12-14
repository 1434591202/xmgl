import { defineStore } from 'pinia'
import { ref } from 'vue'
import { TOKEN_KEY } from '@/api/request'
import * as authApi from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) ?? '')
  const currentUser = ref<authApi.CurrentUser | null>(null)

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

  return { token, currentUser, login, loadCurrentUser, logout, reset }
})

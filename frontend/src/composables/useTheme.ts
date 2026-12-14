import { ref } from 'vue'

export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'projectos_theme'
const theme = ref<ThemeMode>('dark')

function applyTheme(value: ThemeMode) {
  theme.value = value
  const root = document.documentElement
  root.classList.toggle('dark', value === 'dark')
  root.classList.toggle('light', value === 'light')

  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // 忽略隐私模式下的存储异常
  }
}

/** 应用启动时读取本地主题，避免闪烁 */
export function initTheme() {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch {
    stored = null
  }
  applyTheme(stored === 'light' ? 'light' : 'dark')
}

export function useTheme() {
  function toggle() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  function setTheme(value: ThemeMode) {
    applyTheme(value)
  }

  return { theme, toggle, setTheme }
}

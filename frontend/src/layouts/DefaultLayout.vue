<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { useClock } from '@/composables/useClock'
import { useTheme } from '@/composables/useTheme'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const { theme, toggle: toggleTheme } = useTheme()

const activeMenu = computed(() => (route.meta.activeMenu as string | undefined) ?? route.path)
const pageTitle = computed(() => (route.meta.title as string | undefined) ?? '')
const displayName = computed(() => userStore.currentUser?.realName || userStore.currentUser?.username || '未登录')
const avatarText = computed(() => displayName.value.slice(0, 1).toUpperCase())
const { time: clock } = useClock()

async function handleUserCommand(command: string) {
  if (command !== 'logout') {
    return
  }
  await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
  await userStore.logout()
  router.push('/login')
}
</script>

<template>
  <el-container class="layout">
    <el-aside width="228px" class="layout-aside">
      <div class="aside-brand">
        <span class="brand-mark">P</span>
        <div class="brand-text">
          <strong>PROJECT<b>OS</b></strong>
          <small class="mono">CONTROL CENTER</small>
        </div>
      </div>

      <el-menu router :default-active="activeMenu" class="aside-menu">
        <el-menu-item index="/dashboard">
          <el-icon><Odometer /></el-icon>
          <span>工作台</span>
        </el-menu-item>
        <el-menu-item index="/projects">
          <el-icon><Folder /></el-icon>
          <span>项目管理</span>
        </el-menu-item>
        <el-sub-menu index="coordination">
          <template #title>
            <el-icon><DataLine /></el-icon>
            <span>项目统筹</span>
          </template>
          <el-menu-item index="/coordination/development">开发中项目</el-menu-item>
          <el-menu-item index="/coordination/maintenance">维护中项目</el-menu-item>
        </el-sub-menu>
        <el-menu-item index="/followups">
          <el-icon><Promotion /></el-icon>
          <span>跟进统筹</span>
        </el-menu-item>
        <el-menu-item index="/resources">
          <el-icon><Coin /></el-icon>
          <span>资源管理</span>
        </el-menu-item>
        <el-menu-item index="/notifications">
          <el-icon><Bell /></el-icon>
          <span>站内通知</span>
        </el-menu-item>
        <el-sub-menu index="system">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item index="/system/users">用户管理</el-menu-item>
          <el-menu-item index="/system/roles">角色与权限</el-menu-item>
          <el-menu-item index="/system/mcp-tokens">MCP Token</el-menu-item>
          <el-menu-item index="/system/operation-logs">操作日志</el-menu-item>
          <el-menu-item index="/system/config">系统配置</el-menu-item>
        </el-sub-menu>
      </el-menu>

      <div class="aside-meta mono">
        <span class="status-dot"></span>
        V1.0 · ONLINE
      </div>
    </el-aside>

    <el-container class="layout-body">
      <el-header class="layout-header">
        <div class="header-left">
          <span class="header-path mono">//</span>
          <span class="page-title">{{ pageTitle }}</span>
        </div>
        <div class="header-right">
          <el-tooltip :content="theme === 'dark' ? '切换到亮色主题' : '切换到暗色主题'" placement="bottom">
            <button class="theme-toggle" type="button" aria-label="切换主题" @click="toggleTheme">
              <el-icon>
                <Sunny v-if="theme === 'dark'" />
                <Moon v-else />
              </el-icon>
            </button>
          </el-tooltip>
          <span class="header-clock mono">{{ clock }}</span>
          <el-dropdown @command="handleUserCommand">
            <span class="user-entry">
              <span class="user-avatar">{{ avatarText }}</span>
              <span class="user-name">{{ displayName }}</span>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="layout-main">
        <router-view :key="route.path" />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout {
  height: 100vh;
}

.layout-aside {
  display: flex;
  flex-direction: column;
  background: var(--app-aside-bg);
  border-right: 1px solid var(--app-line);
  transition: background 0.25s ease;
}

.aside-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 62px;
  padding: 0 18px;
  border-bottom: 1px solid var(--app-border-soft);
}

.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 15px;
  font-weight: 700;
  color: #04121f;
  background: linear-gradient(135deg, #22d3ee, #3b82f6);
  border-radius: 3px;
  box-shadow: 0 0 18px -4px rgba(34, 211, 238, 0.9);
}

.brand-text strong {
  display: block;
  font-size: 14px;
  letter-spacing: 2.5px;
  color: var(--app-text-strong);
}

.brand-text strong b {
  color: var(--app-accent);
}

.brand-text small {
  display: block;
  margin-top: 1px;
  font-size: 10px;
  letter-spacing: 1.5px;
  color: var(--app-text-muted);
}

.aside-menu {
  flex: 1;
  padding: 10px;
  overflow-y: auto;
  border-right: none;
  --el-menu-bg-color: transparent;
  --el-menu-text-color: var(--app-text-muted);
  --el-menu-active-color: var(--app-accent);
  --el-menu-hover-bg-color: var(--app-surface-2);
  --el-menu-item-height: 42px;
  --el-menu-sub-item-height: 38px;
}

.aside-menu :deep(.el-menu-item),
.aside-menu :deep(.el-sub-menu__title) {
  height: 42px;
  line-height: 42px;
  margin-bottom: 2px;
  border-radius: 4px;
  font-size: 13px;
  letter-spacing: 0.5px;
}

.aside-menu :deep(.el-menu-item.is-active) {
  color: var(--app-text-strong);
  background: linear-gradient(90deg, var(--app-surface-2), transparent);
  box-shadow: inset 2px 0 0 var(--app-accent);
}

.aside-menu :deep(.el-menu--inline) {
  background-color: transparent;
}

.aside-menu :deep(.el-menu--inline .el-menu-item) {
  padding-left: 46px !important;
  font-size: 13px;
  color: var(--app-text-muted);
}

.aside-menu :deep(.el-menu--inline .el-menu-item.is-active) {
  color: var(--app-text-strong);
}

.aside-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 18px;
  font-size: 11px;
  letter-spacing: 1.4px;
  color: var(--app-text-muted);
  border-top: 1px solid var(--app-border-soft);
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.9);
}

.layout-body {
  background: transparent;
}

.layout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 62px;
  padding: 0 24px;
  background: var(--app-header-bg);
  border-bottom: 1px solid var(--app-line);
  backdrop-filter: blur(10px);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-path {
  font-size: 13px;
  color: var(--app-accent);
  opacity: 0.7;
}

.page-title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--app-text-strong);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.theme-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  font-size: 15px;
  color: var(--app-text-muted);
  cursor: pointer;
  background: var(--app-surface-1);
  border: 1px solid var(--app-line);
  border-radius: 4px;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.theme-toggle:hover {
  color: var(--app-accent);
  background: var(--app-surface-2);
  border-color: var(--app-line-strong);
}

.header-clock {
  font-size: 12px;
  letter-spacing: 0.5px;
  color: var(--app-text-muted);
}

.user-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--app-text-body);
  font-size: 13px;
}

.user-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  font-size: 12px;
  font-weight: 600;
  color: var(--app-accent);
  background: rgba(34, 211, 238, 0.12);
  border: 1px solid rgba(34, 211, 238, 0.35);
  border-radius: 50%;
}

.layout-main {
  padding: 20px 24px 24px;
  overflow-y: auto;
}

@media (max-width: 900px) {
  .layout-aside {
    width: 64px !important;
  }

  .aside-brand {
    justify-content: center;
    padding: 0;
  }

  .brand-text,
  .aside-menu :deep(.el-menu-item span),
  .aside-menu :deep(.el-sub-menu__title span),
  .aside-menu :deep(.el-sub-menu__icon-arrow),
  .aside-meta {
    display: none;
  }

  .layout-header {
    padding: 0 16px;
    background: var(--app-header-bg);
    backdrop-filter: none;
  }

  .header-clock {
    display: none;
  }
}
</style>

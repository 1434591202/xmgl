<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { useClock } from '@/composables/useClock'
import { useTheme } from '@/composables/useTheme'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const { theme, toggle: toggleTheme } = useTheme()

const SIDEBAR_KEY = 'projectos_sidebar_collapsed'
const sidebarCollapsed = ref(localStorage.getItem(SIDEBAR_KEY) === '1')
const narrowQuery = window.matchMedia('(max-width: 900px)')
const isNarrow = ref(narrowQuery.matches)
const isCollapsed = computed(() => sidebarCollapsed.value || isNarrow.value)
const asideWidth = computed(() => (isCollapsed.value ? '64px' : '228px'))

function syncNarrow(event: MediaQueryListEvent) {
  isNarrow.value = event.matches
}

function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
  localStorage.setItem(SIDEBAR_KEY, sidebarCollapsed.value ? '1' : '0')
}

onMounted(() => {
  narrowQuery.addEventListener('change', syncNarrow)
})

onBeforeUnmount(() => {
  narrowQuery.removeEventListener('change', syncNarrow)
})

const activeMenu = computed(() => (route.meta.activeMenu as string | undefined) ?? route.path)
const pageTitle = computed(() => (route.meta.title as string | undefined) ?? '')
const displayName = computed(() => userStore.currentUser?.realName || userStore.currentUser?.username || '未登录')
const avatarText = computed(() => displayName.value.slice(0, 1).toUpperCase())

interface NavChild {
  index: string
  label: string
  permission?: string
}

interface NavGroup {
  index: string
  label: string
  icon: string
  permission?: string
  children?: NavChild[]
}

/** 按当前账号权限过滤导航，无权限的菜单直接不渲染 */
const navItems = computed<NavGroup[]>(() => {
  const groups: NavGroup[] = [
    { index: '/dashboard', label: '工作台', icon: 'Odometer' },
    {
      index: 'projects',
      label: '项目',
      icon: 'Folder',
      children: [
        { index: '/projects', label: '项目列表', permission: 'project:read' },
        { index: '/coordination/development', label: '开发中项目', permission: 'project:coordinate' },
        { index: '/coordination/maintenance', label: '维护中项目', permission: 'project:coordinate' },
      ],
    },
    { index: '/followups', label: '跟进', icon: 'Promotion', permission: 'followup:read' },
    { index: '/resources', label: '资源管理', icon: 'Coin', permission: 'resource:read' },
    { index: '/notifications', label: '站内通知', icon: 'Bell', permission: 'notification:read' },
    {
      index: 'system',
      label: '系统管理',
      icon: 'Setting',
      children: [
        { index: '/system/users', label: '用户管理', permission: 'system:user' },
        { index: '/system/roles', label: '角色与权限', permission: 'system:role' },
        { index: '/system/mcp-tokens', label: 'MCP Token', permission: 'system:token' },
        { index: '/system/operation-logs', label: '操作日志', permission: 'system:log' },
        { index: '/system/config', label: '系统配置', permission: 'system:config' },
      ],
    },
  ]

  return groups
    .map((group) =>
      group.children
        ? { ...group, children: group.children.filter((child) => userStore.hasPermission(child.permission)) }
        : group,
    )
    .filter((group) =>
      group.children ? group.children.length > 0 : userStore.hasPermission(group.permission),
    )
})
const { time: clock } = useClock()

async function handleUserCommand(command: string) {
  if (command === 'profile') {
    router.push('/profile')
    return
  }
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
    <el-aside :width="asideWidth" class="layout-aside" :class="{ 'is-collapsed': isCollapsed }">
      <div class="aside-brand">
        <span class="brand-mark">P</span>
        <div class="brand-text" :class="{ 'is-hidden': isCollapsed }">
          <strong>PROJECT<b>OS</b></strong>
          <small class="mono">CONTROL CENTER</small>
        </div>
      </div>

      <el-menu
        router
        :default-active="activeMenu"
        class="aside-menu"
        :collapse="isCollapsed"
      >
        <template v-for="item in navItems" :key="item.index">
          <el-sub-menu v-if="item.children" :index="item.index">
            <template #title>
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.label }}</span>
            </template>
            <el-menu-item v-for="child in item.children" :key="child.index" :index="child.index">
              {{ child.label }}
            </el-menu-item>
          </el-sub-menu>
          <el-menu-item v-else :index="item.index">
            <el-icon><component :is="item.icon" /></el-icon>
            <template #title>{{ item.label }}</template>
          </el-menu-item>
        </template>
      </el-menu>

      <div class="aside-meta mono" :class="{ 'is-hidden': isCollapsed }">
        <span class="status-dot"></span>
        V1.0 · ONLINE
      </div>

      <button
        class="sidebar-handle"
        type="button"
        :title="isCollapsed ? '展开侧边栏' : '收起侧边栏'"
        aria-label="切换侧边栏"
        @click="toggleSidebar"
      >
        <el-icon>
          <ArrowRightBold v-if="isCollapsed" />
          <ArrowLeftBold v-else />
        </el-icon>
      </button>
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
                <el-dropdown-item command="profile">个人资料</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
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
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: visible;
  background: var(--app-aside-bg);
  border-right: 1px solid var(--app-line);
  will-change: width;
  transition:
    background 0.25s ease,
    width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.aside-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 62px;
  padding: 0 18px;
  overflow: hidden;
  border-bottom: 1px solid var(--app-border-soft);
  transition: padding 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.brand-text {
  max-width: 170px;
  overflow: hidden;
  white-space: nowrap;
  transition:
    max-width 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.brand-text.is-hidden {
  max-width: 0;
  opacity: 0;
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
  overflow-x: hidden;
  border-right: none;
  transition: padding 0.3s cubic-bezier(0.22, 1, 0.36, 1);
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
  transition:
    padding 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.2s ease,
    color 0.2s ease;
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

.aside-menu.el-menu--collapse {
  width: 100%;
}

.layout-aside.is-collapsed .aside-brand {
  justify-content: center;
  padding: 0;
  gap: 0;
}

.layout-aside.is-collapsed .aside-menu {
  width: 64px;
  padding: 10px 0;
}

.layout-aside.is-collapsed .aside-menu :deep(.el-menu-item),
.layout-aside.is-collapsed .aside-menu :deep(.el-sub-menu__title) {
  justify-content: center;
  padding: 0 !important;
}

.layout-aside.is-collapsed .aside-menu :deep(.el-icon) {
  margin-right: 0;
}

.aside-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  max-height: 46px;
  padding: 14px 18px;
  overflow: hidden;
  font-size: 11px;
  letter-spacing: 1.4px;
  color: var(--app-text-muted);
  white-space: nowrap;
  border-top: 1px solid var(--app-border-soft);
  transition:
    max-height 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.aside-meta.is-hidden {
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  opacity: 0;
  border-top-color: transparent;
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

/* 悬浮在侧边栏时才出现的收起按钮 */
.sidebar-handle {
  position: absolute;
  top: 50%;
  right: -12px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 48px;
  padding: 0;
  font-size: 14px;
  color: var(--app-text-muted);
  pointer-events: none;
  cursor: pointer;
  background: var(--app-panel-bg);
  border: 1px solid var(--app-line);
  border-radius: 7px;
  opacity: 0;
  box-shadow: 0 8px 18px -10px rgba(0, 0, 0, 0.8);
  transform: translateY(-50%) translateX(-4px);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.layout-aside:hover .sidebar-handle,
.sidebar-handle:focus-visible {
  pointer-events: auto;
  opacity: 1;
  transform: translateY(-50%) translateX(0);
}

/* 收起后与展开状态一致，仅悬浮侧边栏时显示 */

.sidebar-handle:hover {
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

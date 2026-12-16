import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { ElMessage } from 'element-plus'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import { useUserStore } from '@/stores/user'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/login/LoginView.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: DefaultLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { title: '工作台' },
      },
      {
        path: 'projects',
        name: 'projects',
        component: () => import('@/views/projects/ProjectListView.vue'),
        meta: { title: '项目列表', permission: 'project:read' },
      },
      {
        path: 'projects/:id',
        name: 'project-detail',
        component: () => import('@/views/projects/ProjectDetailView.vue'),
        meta: { title: '项目详情', activeMenu: '/projects', permission: 'project:read' },
      },
      {
        path: 'coordination/development',
        name: 'coordination-development',
        component: () => import('@/views/coordination/CoordinationView.vue'),
        meta: { title: '开发中项目', permission: 'project:coordinate' },
      },
      {
        path: 'coordination/maintenance',
        name: 'coordination-maintenance',
        component: () => import('@/views/coordination/CoordinationView.vue'),
        meta: { title: '维护中项目', permission: 'project:coordinate' },
      },
      {
        path: 'followups',
        name: 'followups',
        component: () => import('@/views/followups/FollowupListView.vue'),
        meta: { title: '跟进', permission: 'followup:read' },
      },
      {
        path: 'followups/:id',
        name: 'followup-detail',
        component: () => import('@/views/followups/FollowupDetailView.vue'),
        meta: { title: '跟进详情', activeMenu: '/followups', permission: 'followup:read' },
      },
      {
        path: 'resources',
        name: 'resources',
        component: () => import('@/views/resources/ResourceListView.vue'),
        meta: { title: '资源管理', permission: 'resource:read' },
      },
      {
        path: 'notifications',
        name: 'notifications',
        component: () => import('@/views/notifications/NotificationListView.vue'),
        meta: { title: '站内通知', permission: 'notification:read' },
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/views/profile/ProfileView.vue'),
        meta: { title: '个人资料' },
      },
      {
        path: 'system/users',
        name: 'system-users',
        component: () => import('@/views/system/UserListView.vue'),
        meta: { title: '用户管理', permission: 'system:user' },
      },
      {
        path: 'system/roles',
        name: 'system-roles',
        component: () => import('@/views/system/RoleListView.vue'),
        meta: { title: '角色与权限', permission: 'system:role' },
      },
      {
        path: 'system/mcp-tokens',
        name: 'system-mcp-tokens',
        component: () => import('@/views/system/McpTokenView.vue'),
        meta: { title: 'MCP Token', permission: 'system:token' },
      },
      {
        path: 'system/operation-logs',
        name: 'system-operation-logs',
        component: () => import('@/views/system/OperationLogView.vue'),
        meta: { title: '操作日志', permission: 'system:log' },
      },
      {
        path: 'system/config',
        name: 'system-config',
        component: () => import('@/views/system/SystemConfigView.vue'),
        meta: { title: '系统配置', permission: 'system:config' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const userStore = useUserStore()

  if (to.meta.public) {
    return true
  }

  if (!userStore.token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  if (!userStore.currentUser) {
    try {
      await userStore.loadCurrentUser()
    } catch {
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }

  const permission = to.meta.permission as string | undefined
  if (permission && !userStore.hasPermission(permission)) {
    ElMessage.warning('没有访问该页面的权限')
    return { path: '/dashboard', replace: true }
  }

  return true
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} - ProjectOS` : 'ProjectOS'
})

export default router

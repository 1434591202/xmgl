import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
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
        meta: { title: '项目管理' },
      },
      {
        path: 'projects/:id',
        name: 'project-detail',
        component: () => import('@/views/projects/ProjectDetailView.vue'),
        meta: { title: '项目详情', activeMenu: '/projects' },
      },
      {
        path: 'coordination/development',
        name: 'coordination-development',
        component: () => import('@/views/coordination/CoordinationView.vue'),
        meta: { title: '开发中项目' },
      },
      {
        path: 'coordination/maintenance',
        name: 'coordination-maintenance',
        component: () => import('@/views/coordination/CoordinationView.vue'),
        meta: { title: '维护中项目' },
      },
      {
        path: 'followups',
        name: 'followups',
        component: () => import('@/views/followups/FollowupListView.vue'),
        meta: { title: '跟进统筹' },
      },
      {
        path: 'followups/:id',
        name: 'followup-detail',
        component: () => import('@/views/followups/FollowupDetailView.vue'),
        meta: { title: '跟进详情', activeMenu: '/followups' },
      },
      {
        path: 'resources',
        name: 'resources',
        component: () => import('@/views/resources/ResourceListView.vue'),
        meta: { title: '资源管理' },
      },
      {
        path: 'notifications',
        name: 'notifications',
        component: () => import('@/views/notifications/NotificationListView.vue'),
        meta: { title: '站内通知' },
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
        meta: { title: '用户管理' },
      },
      {
        path: 'system/roles',
        name: 'system-roles',
        component: () => import('@/views/system/RoleListView.vue'),
        meta: { title: '角色与权限' },
      },
      {
        path: 'system/mcp-tokens',
        name: 'system-mcp-tokens',
        component: () => import('@/views/system/McpTokenView.vue'),
        meta: { title: 'MCP Token' },
      },
      {
        path: 'system/operation-logs',
        name: 'system-operation-logs',
        component: () => import('@/views/system/OperationLogView.vue'),
        meta: { title: '操作日志' },
      },
      {
        path: 'system/config',
        name: 'system-config',
        component: () => import('@/views/system/SystemConfigView.vue'),
        meta: { title: '系统配置' },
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

  return true
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} - ProjectOS` : 'ProjectOS'
})

export default router

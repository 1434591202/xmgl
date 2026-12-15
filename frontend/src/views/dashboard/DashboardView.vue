<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { dashboardApi } from '@/api/dashboard'
import { PROJECT_STATUS_META, daysUntil, todayText, type DashboardData } from '@/types/domain'

const router = useRouter()
const userStore = useUserStore()
const heroTitle = '项目运行总览'

const data = ref<DashboardData | null>(null)
const loading = ref(false)

const displayName = computed(() => userStore.currentUser?.realName || userStore.currentUser?.username || '管理员')

const stats = computed(
  () =>
    data.value?.stats ?? {
      total: 0,
      development: 0,
      maintenance: 0,
      following: 0,
      expiring: 0,
      expired: 0,
      delayed: 0,
    },
)

const statCards = computed(() => [
  { label: '项目总数', value: stats.value.total, foot: '涵盖全部状态', icon: 'Folder' },
  { label: '开发中项目', value: stats.value.development, foot: '开发中 + 测试中', icon: 'DataLine' },
  { label: '维护中项目', value: stats.value.maintenance, foot: '处于维保周期', icon: 'Tools' },
  { label: '未签合同跟进', value: stats.value.following, foot: '跟进中项目', icon: 'Promotion' },
  { label: '30 天内到期资源', value: stats.value.expiring, foot: '需安排续费', icon: 'AlarmClock' },
  { label: '已过期资源', value: stats.value.expired, foot: '需立即处理', icon: 'Warning' },
])

const displayValues = computed(() => statCards.value.map((item) => item.value))

const myProjects = computed(() => data.value?.myProjects ?? [])

const avgProgress = computed(() => data.value?.avgProgress ?? 0)

const pendingFollowups = computed(() => data.value?.pendingFollowups ?? [])

const recentNotifications = computed(() => data.value?.recentNotifications ?? [])

const unreadCount = computed(() => data.value?.unreadCount ?? 0)

async function loadDashboard() {
  loading.value = true
  try {
    const { data: result } = await dashboardApi.get()
    data.value = result
  } catch {
    data.value = null
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)

function signHint(date: string) {
  const days = daysUntil(date)
  if (days === null) {
    return { text: '待确认', danger: false }
  }
  if (days < 0) {
    return { text: `已超期 ${Math.abs(days)} 天`, danger: true }
  }
  if (days === 0) {
    return { text: '今天签约', danger: true }
  }
  return { text: `${days} 天后`, danger: days <= 7 }
}

function goProject(id: string) {
  router.push(`/projects/${id}`)
}

function goFollowup(id: string) {
  router.push(`/followups/${id}`)
}

function goNotifications() {
  router.push('/notifications')
}
</script>

<template>
  <div v-loading="loading" class="page">
    <section class="panel page-hero dashboard-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">OPERATION OVERVIEW · {{ todayText() }}</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          项目、跟进、资源与到期提醒集中呈现，数据来自服务端统计，随业务操作实时更新。
        </p>
        <div class="hero-meta">
          <span class="live-dot"></span>
          <span>数据同步正常</span>
          <span class="hero-divider"></span>
          <span>当前账号 {{ displayName }}</span>
          <span class="hero-divider"></span>
          <span>实时数据</span>
        </div>
      </div>

      <div class="hero-side">
        <el-progress type="dashboard" :width="124" :stroke-width="8" :percentage="avgProgress" color="#22d3ee">
          <template #default="{ percentage }">
            <span class="gauge-value num">{{ percentage }}%</span>
            <span class="gauge-label">平均进度</span>
          </template>
        </el-progress>
        <div class="gauge-meta">
          <span>开发中 {{ stats.development }}</span>
          <span class="hero-divider"></span>
          <span>延期 {{ stats.delayed }}</span>
        </div>
      </div>
    </section>
    <section class="stat-grid">
      <article v-for="(card, index) in statCards" :key="card.label" class="panel stat-tile">
        <el-icon class="stat-icon"><component :is="card.icon" /></el-icon>
        <p class="stat-label">{{ card.label }}</p>
        <p class="stat-value">{{ displayValues[index] }}</p>
        <p class="stat-foot">{{ card.foot }}</p>
      </article>
    </section>

    <div class="dashboard-grid">
      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">我的项目</span>
          <router-link to="/projects" class="panel-tag mono">PROJECTS / 全部</router-link>
        </header>
        <div class="row-list">
          <div v-for="item in myProjects" :key="item.id" class="list-row" @click="goProject(item.id)">
            <div class="row-main">
              <div class="row-title-line">
                <span class="row-title">{{ item.name }}</span>
                <el-tag :type="PROJECT_STATUS_META[item.status].tag" size="small" effect="plain">
                  {{ PROJECT_STATUS_META[item.status].label }}
                </el-tag>
              </div>
              <p class="row-meta num">{{ item.code }} · {{ item.customer }} · 负责人 {{ item.owner }}</p>
              <div class="row-progress">
                <div class="progress-track">
                  <div class="progress-fill" :style="{ width: `${item.progress}%` }"></div>
                </div>
                <span class="row-percent num">{{ item.progress }}%</span>
              </div>
            </div>
          </div>
          <div v-if="!myProjects.length" class="empty-hint">暂无项目</div>
        </div>
      </section>

      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">待处理跟进事项</span>
          <router-link to="/followups" class="panel-tag mono">FOLLOWUPS / 全部</router-link>
        </header>
        <div class="row-list">
          <div v-for="item in pendingFollowups" :key="item.id" class="list-row" @click="goFollowup(item.id)">
            <div class="row-main">
              <div class="row-title-line">
                <span class="row-title">{{ item.name }}</span>
                <span class="sign-chip" :class="{ danger: signHint(item.expectedSignDate).danger }">
                  {{ signHint(item.expectedSignDate).text }}
                </span>
              </div>
              <p class="row-meta">
                <span class="num">{{ item.code }}</span>
                · {{ item.customer }} · {{ item.contact }}
              </p>
              <div class="follow-foot">
                <span class="text-soft">预计签约 {{ item.expectedSignDate }}</span>
                <span class="text-soft">负责人 {{ item.owner }}</span>
              </div>
            </div>
          </div>
          <div v-if="!pendingFollowups.length" class="empty-hint">暂无待处理跟进</div>
        </div>
      </section>

      <section class="panel section-panel span-2">
        <header class="panel-head">
          <span class="panel-title">最近项目通知</span>
          <div class="head-actions">
            <span class="unread-badge mono">{{ unreadCount }} UNREAD</span>
            <span class="panel-tag mono">NOTIFICATIONS</span>
          </div>
        </header>
        <div class="notify-list">
          <div
            v-for="item in recentNotifications"
            :key="item.id"
            class="notify-row"
            :class="{ unread: !item.read }"
            @click="goNotifications"
          >
            <span class="notify-dot" aria-hidden="true"></span>
            <span class="notify-type mono">{{ item.type.toUpperCase() }}</span>
            <span class="notify-title">{{ item.title }}</span>
            <span class="notify-time num">{{ item.createdAt }}</span>
          </div>
          <div v-if="!recentNotifications.length" class="empty-hint">暂无通知</div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard-hero {
  align-items: stretch;
}

.hero-main {
  min-width: 0;
  flex: 1 1 520px;
}

.hero-side {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding-left: 12px;
}

.gauge-value {
  display: block;
  font-size: 24px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.gauge-label {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-text-muted);
}

.gauge-meta {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 12px;
  color: var(--app-text-muted);
}

.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.span-2 {
  grid-column: span 2;
}

.row-list {
  display: flex;
  flex-direction: column;
}

.list-row {
  padding: 12px 4px;
  cursor: pointer;
  border-bottom: 1px dashed var(--app-border-soft);
  transition: background-color 0.2s ease;
}

.list-row:last-child {
  border-bottom: none;
}

.list-row:hover {
  background: rgba(34, 211, 238, 0.05);
}

.row-title-line {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.row-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--app-text-strong);
}

.row-meta {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--app-text-muted);
}

.row-progress {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 8px;
}

.row-progress .progress-track {
  flex: 1;
}

.row-percent {
  min-width: 40px;
  font-size: 12px;
  color: var(--app-accent-text);
  text-align: right;
}

.sign-chip {
  padding: 1px 8px;
  font-size: 12px;
  color: var(--app-accent-text);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.3);
  border-radius: 3px;
}

.sign-chip.danger {
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.1);
  border-color: rgba(248, 113, 113, 0.38);
}

.follow-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 6px;
  font-size: 12px;
}

.head-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.unread-badge {
  padding: 1px 8px;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--app-warn-text);
  background: rgba(245, 165, 36, 0.12);
  border: 1px solid rgba(245, 165, 36, 0.32);
  border-radius: 3px;
}

.notify-list {
  display: flex;
  flex-direction: column;
}

.notify-row {
  display: grid;
  grid-template-columns: 8px 92px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 11px 4px;
  font-size: 13px;
  cursor: pointer;
  border-bottom: 1px dashed var(--app-border-soft);
  transition: background-color 0.2s ease;
}

.notify-row:last-child {
  border-bottom: none;
}

.notify-row:hover {
  background: rgba(34, 211, 238, 0.05);
}

.notify-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(120, 200, 235, 0.25);
}

.notify-row.unread .notify-dot {
  background: var(--app-accent);
  box-shadow: 0 0 8px rgba(34, 211, 238, 0.9);
}

.notify-type {
  font-size: 10px;
  letter-spacing: 1px;
  color: var(--app-text-muted);
}

.notify-title {
  overflow: hidden;
  color: var(--app-text-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notify-row.unread .notify-title {
  color: var(--app-text-strong);
}

.notify-time {
  font-size: 12px;
  color: var(--app-text-muted);
}

.empty-hint {
  padding: 26px 0;
  font-size: 13px;
  color: var(--app-text-muted);
  text-align: center;
}

@media (max-width: 1100px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }

  .span-2 {
    grid-column: span 1;
  }
}

@media (max-width: 640px) {
  .hero-side {
    align-items: flex-start;
    padding-left: 0;
  }

  .notify-row {
    grid-template-columns: 8px minmax(0, 1fr);
    row-gap: 4px;
  }

  .notify-type {
    display: none;
  }

  .notify-time {
    grid-column: 2;
  }
}
</style>

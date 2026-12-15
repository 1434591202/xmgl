<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { coordinationApi, type CoordinationProject } from '@/api/coordination'
import { userApi } from '@/api/users'
import { PROJECT_STATUS_META, daysUntil, type Project, type TagType, type UserOption } from '@/types/domain'

const route = useRoute()
const router = useRouter()

interface StatusMeta {
  label: string
  tag: TagType
}

const mode = computed<'development' | 'maintenance'>(() =>
  route.path.endsWith('/maintenance') ? 'maintenance' : 'development',
)
const pageTitle = computed(() => (mode.value === 'maintenance' ? '维护中项目' : '开发中项目'))

const keyword = ref('')
const ownerFilter = ref('all')
const delayOnly = ref(false)

const devProjects = ref<Project[]>([])
const maintenanceProjects = ref<CoordinationProject[]>([])
const userOptions = ref<UserOption[]>([])
const loading = ref(false)

const devFiltered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return devProjects.value.filter((item) => {
    if (text && ![item.code, item.name, item.customer].some((field) => field.toLowerCase().includes(text))) {
      return false
    }
    if (ownerFilter.value !== 'all' && item.owner !== ownerFilter.value) {
      return false
    }
    if (delayOnly.value && !item.delayed) {
      return false
    }
    return true
  })
})

const maintenanceFiltered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return maintenanceProjects.value.filter((item) => {
    if (text && ![item.code, item.name, item.customer].some((field) => field.toLowerCase().includes(text))) {
      return false
    }
    if (ownerFilter.value !== 'all' && item.owner !== ownerFilter.value) {
      return false
    }
    return true
  })
})

const devStats = computed(() => {
  const list = devProjects.value
  const delayed = list.filter((item) => item.delayed).length
  const avg = list.length ? Math.round(list.reduce((sum, item) => sum + item.progress, 0) / list.length) : 0
  const dueSoon = list.filter((item) => {
    const days = item.expectedDate ? daysUntil(item.expectedDate) : null
    return days !== null && days >= 0 && days <= 7
  }).length
  return { total: list.length, delayed, avg, dueSoon }
})

const maintenanceStats = computed(() => {
  const list = maintenanceProjects.value
  const expiring = list.filter((item) => {
    const days = remainDaysOf(item)
    return days !== null && days >= 0 && days <= 60
  }).length
  return { total: list.length, expiring }
})

function remainDaysOf(item: CoordinationProject): number | null {
  if (typeof item.remainDays === 'number') {
    return item.remainDays
  }
  return item.maintenanceEnd ? daysUntil(item.maintenanceEnd) : null
}

async function loadList() {
  loading.value = true
  try {
    if (mode.value === 'maintenance') {
      const { data } = await coordinationApi.maintenance()
      maintenanceProjects.value = data ?? []
    } else {
      const { data } = await coordinationApi.development()
      devProjects.value = data ?? []
    }
  } catch {
    if (mode.value === 'maintenance') {
      maintenanceProjects.value = []
    } else {
      devProjects.value = []
    }
  } finally {
    loading.value = false
  }
}

async function loadUsers() {
  try {
    const { data } = await userApi.options()
    userOptions.value = data ?? []
  } catch {
    userOptions.value = []
  }
}

onMounted(() => {
  void Promise.all([loadUsers(), loadList()])
})

watch(mode, () => {
  keyword.value = ''
  ownerFilter.value = 'all'
  delayOnly.value = false
  void loadList()
})

function developersOf(project: Project) {
  const others = project.members.filter((member) => member !== project.owner)
  return others.length ? others.join('、') : project.owner
}

function maintenanceHint(item: CoordinationProject) {
  const days = remainDaysOf(item)
  if (days === null) {
    return { text: '长期维护', danger: false }
  }
  if (days < 0) {
    return { text: `已到期 ${Math.abs(days)} 天`, danger: true }
  }
  if (days === 0) {
    return { text: '今天到期', danger: true }
  }
  return { text: `剩余 ${days} 天`, danger: days <= 30 }
}

function openZentao(url: string) {
  if (!url) {
    ElMessage.warning('该项目暂未配置禅道地址')
    return
  }
  window.open(url, '_blank', 'noopener')
}

function statusMeta(status: Project['status']): StatusMeta {
  const meta: StatusMeta | undefined = PROJECT_STATUS_META[status]
  return meta || { label: status, tag: 'info' }
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">PROJECT COORDINATION</p>
        <h1 class="hero-title">{{ pageTitle }}</h1>
        <p class="hero-desc">
          {{
            mode === 'maintenance'
              ? '查看维护负责人、维护周期与维护说明，到期时间临近时自动提示。'
              : '按预计交付时间跟踪开发与测试中的项目，超期且未交付的项目自动标记延期。'
          }}
        </p>
        <div class="hero-meta">
          <template v-if="mode === 'development'">
            <span>进行中 {{ devStats.total }}</span>
            <span class="hero-divider"></span>
            <span class="text-warn">延期 {{ devStats.delayed }}</span>
            <span class="hero-divider"></span>
            <span>平均进度 {{ devStats.avg }}%</span>
            <span class="hero-divider"></span>
            <span>7 天内交付 {{ devStats.dueSoon }}</span>
          </template>
          <template v-else>
            <span>维护中 {{ maintenanceStats.total }}</span>
            <span class="hero-divider"></span>
            <span class="text-warn">60 天内到期 {{ maintenanceStats.expiring }}</span>
          </template>
        </div>
      </div>
      <div class="mode-switch">
        <router-link to="/coordination/development" class="mode-tab" :class="{ active: mode === 'development' }">
          开发中项目
        </router-link>
        <router-link to="/coordination/maintenance" class="mode-tab" :class="{ active: mode === 'maintenance' }">
          维护中项目
        </router-link>
      </div>
    </section>

    <section v-if="mode === 'development'" class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索编号 / 名称 / 客户" clearable />
          <el-select v-model="ownerFilter" placeholder="负责人">
            <el-option label="全部负责人" value="all" />
            <el-option v-for="owner in userOptions" :key="owner.id" :label="owner.realName" :value="owner.realName" />
          </el-select>
          <el-checkbox v-model="delayOnly">仅看延期</el-checkbox>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">DEVELOPMENT / {{ devFiltered.length }}</span>
        </div>
      </div>

      <el-table v-loading="loading" :data="devFiltered" empty-text="暂无开发中项目">
        <el-table-column prop="code" label="项目编号" width="118">
          <template #default="{ row }">
            <span class="num text-accent">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column label="项目名称" min-width="180">
          <template #default="{ row }">
            <span class="cell-link" @click="router.push(`/projects/${row.id}`)">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="customer" label="客户" min-width="140" show-overflow-tooltip />
        <el-table-column prop="owner" label="负责人" width="86" />
        <el-table-column label="开发人员" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ developersOf(row) }}</template>
        </el-table-column>
        <el-table-column prop="startDate" label="开始时间" width="112">
          <template #default="{ row }"><span class="num">{{ row.startDate }}</span></template>
        </el-table-column>
        <el-table-column label="预计交付" width="140">
          <template #default="{ row }">
            <div class="date-cell">
              <span class="num">{{ row.expectedDate ?? '未设置' }}</span>
              <span v-if="row.delayed" class="delay-flag">延期</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="当前进度" width="150">
          <template #default="{ row }">
            <div class="table-progress">
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :class="{ 'is-danger': row.delayed, 'is-warn': row.status === 'testing' && !row.delayed }"
                  :style="{ width: `${row.progress}%` }"
                ></div>
              </div>
              <span class="num">{{ row.progress }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="94">
          <template #default="{ row }">
            <el-tag :type="statusMeta(row.status).tag" size="small" effect="plain">
              {{ statusMeta(row.status).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="禅道" width="80">
          <template #default="{ row }">
            <el-button link type="primary" @click="openZentao(row.zentaoUrl)">跳转</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <section v-else class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索编号 / 名称 / 客户" clearable />
          <el-select v-model="ownerFilter" placeholder="维护负责人">
            <el-option label="全部负责人" value="all" />
            <el-option v-for="owner in userOptions" :key="owner.id" :label="owner.realName" :value="owner.realName" />
          </el-select>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">MAINTENANCE / {{ maintenanceFiltered.length }}</span>
        </div>
      </div>

      <div v-if="maintenanceFiltered.length" v-loading="loading" class="maint-grid">
        <article
          v-for="item in maintenanceFiltered"
          :key="item.id"
          class="maint-card"
          @click="router.push(`/projects/${item.id}`)"
        >
          <header class="maint-head">
            <div class="maint-title-wrap">
              <h3 class="maint-title">{{ item.name }}</h3>
              <p class="maint-meta">
                <span class="num text-accent">{{ item.code }}</span>
                · {{ item.customer }}
              </p>
            </div>
            <el-tag type="success" size="small" effect="plain">维护中</el-tag>
          </header>

          <div class="maint-body">
            <div class="maint-row">
              <span class="maint-label">维护负责人</span>
              <span>{{ item.owner }}</span>
            </div>
            <div class="maint-row">
              <span class="maint-label">维护开始</span>
              <span class="num">{{ item.maintenanceStart ?? '—' }}</span>
            </div>
            <div class="maint-row">
              <span class="maint-label">维护截止</span>
              <span class="num">{{ item.maintenanceEnd ?? '长期维护' }}</span>
              <span class="maint-days" :class="{ danger: maintenanceHint(item).danger }">
                {{ maintenanceHint(item).text }}
              </span>
            </div>
            <p class="maint-note">{{ item.maintenanceNote || item.remark || '暂无维护说明' }}</p>
          </div>

          <footer class="maint-foot" @click.stop>
            <el-button link type="primary" @click="openZentao(item.zentaoUrl)">打开禅道</el-button>
            <el-button link @click="router.push(`/projects/${item.id}`)">查看详情</el-button>
          </footer>
        </article>
      </div>
      <el-empty v-else v-loading="loading" description="暂无维护中项目" />
    </section>
  </div>
</template>

<style scoped>
.hero-main {
  min-width: 0;
  flex: 1 1 520px;
}

.mode-switch {
  display: flex;
  flex: 0 0 auto;
  padding: 3px;
  background: var(--app-surface-2);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
}

.mode-tab {
  padding: 6px 16px;
  font-size: 13px;
  color: var(--app-text-muted);
  border-radius: 3px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
}

.mode-tab.active {
  color: var(--app-text-strong);
  background: rgba(34, 211, 238, 0.16);
  box-shadow: inset 0 0 0 1px rgba(34, 211, 238, 0.3);
}

.table-progress {
  display: flex;
  gap: 8px;
  align-items: center;
}

.table-progress .progress-track {
  flex: 1;
}

.table-progress .num {
  font-size: 12px;
  color: var(--app-accent-text);
}

.date-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.delay-flag {
  padding: 0 6px;
  font-size: 11px;
  line-height: 17px;
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.4);
  border-radius: 2px;
}

.maint-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.maint-card {
  display: flex;
  flex-direction: column;
  padding: 16px 18px 12px;
  cursor: pointer;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
  transition:
    border-color 0.25s ease,
    transform 0.25s ease;
}

.maint-card:hover {
  border-color: rgba(34, 211, 238, 0.3);
  transform: translateY(-2px);
}

.maint-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--app-border-soft);
}

.maint-title-wrap {
  min-width: 0;
}

.maint-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.maint-meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--app-text-muted);
}

.maint-body {
  flex: 1;
  padding-top: 12px;
}

.maint-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 4px 0;
  font-size: 13px;
  color: var(--app-text-body);
}

.maint-label {
  flex: 0 0 72px;
  color: var(--app-text-muted);
}

.maint-days {
  padding: 0 7px;
  font-size: 11px;
  color: var(--app-accent-text);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.28);
  border-radius: 2px;
}

.maint-days.danger {
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.1);
  border-color: rgba(248, 113, 113, 0.38);
}

.maint-note {
  margin: 10px 0 0;
  padding: 9px 11px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-body);
  background: var(--app-surface-1);
  border-radius: 3px;
}

.maint-foot {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px dashed var(--app-border-soft);
}

@media (max-width: 1100px) {
  .maint-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .mode-switch {
    width: 100%;
  }

  .mode-tab {
    flex: 1;
    text-align: center;
  }
}
</style>

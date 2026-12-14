<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  PROJECT_STATUS_META,
  RENEWAL_STATUS_META,
  RESOURCE_TYPE_META,
  daysUntil,
  followups,
  isDelayed,
  projectLogs,
  projectProgressHistory,
  projects,
  resources,
  type Project,
  type RenewalStatus,
  type ResourceType,
} from '@/mock/data'

const route = useRoute()
const router = useRouter()

const project = computed<Project | undefined>(() => projects.find((item) => item.id === Number(route.params.id)))
const pageTitle = computed(() => project.value?.name ?? '项目详情')

const activeTab = ref('basic')

const statusMeta = computed(() => (project.value ? PROJECT_STATUS_META[project.value.status] : PROJECT_STATUS_META.development))

const progressHistory = computed(() => (project.value ? projectProgressHistory(project.value) : []))
const logs = computed(() => (project.value ? projectLogs(project.value) : []))
const projectResources = computed(() =>
  project.value ? resources.filter((item) => item.projectName === project.value?.name) : [],
)
const sourceFollowup = computed(() =>
  project.value?.sourceFollowupId ? followups.find((item) => item.id === project.value?.sourceFollowupId) : undefined,
)

const deliveryHint = computed(() => {
  if (!project.value?.expectedDate || project.value.actualDate) {
    return null
  }
  const days = daysUntil(project.value.expectedDate)
  if (days === null) {
    return null
  }
  if (days < 0) {
    return { text: `已超过预计交付 ${Math.abs(days)} 天`, danger: true }
  }
  return { text: `距离预计交付还有 ${days} 天`, danger: days <= 14 }
})

function expiryHint(date: string) {
  const days = daysUntil(date)
  if (days === null) {
    return { text: '未设置', danger: false }
  }
  if (days < 0) {
    return { text: `已过期 ${Math.abs(days)} 天`, danger: true }
  }
  return { text: `${days} 天后到期`, danger: days <= 30 }
}

function resourceTypeMeta(type: ResourceType) {
  return RESOURCE_TYPE_META[type]
}

function renewalMeta(status: RenewalStatus) {
  return RENEWAL_STATUS_META[status]
}

function openZentao() {
  if (!project.value?.zentaoUrl) {
    ElMessage.warning('该项目暂未配置禅道地址')
    return
  }
  window.open(project.value.zentaoUrl, '_blank', 'noopener')
}
</script>

<template>
  <div v-if="project" class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">{{ project.code }} · {{ project.category }}</p>
        <h1 class="hero-title">{{ pageTitle }}</h1>
        <p class="hero-desc">
          客户 {{ project.customer }} · 负责人 {{ project.owner }} · 开始于 {{ project.startDate }}
        </p>
        <div class="hero-meta">
          <el-tag :type="statusMeta.tag" size="small" effect="plain">{{ statusMeta.label }}</el-tag>
          <span v-if="isDelayed(project)" class="delay-chip">已延期</span>
          <span class="hero-divider"></span>
          <span>成员 {{ project.members.length }} 人</span>
          <span class="hero-divider"></span>
          <span>资源 {{ projectResources.length }} 项</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button plain @click="router.push('/projects')">返回列表</el-button>
        <el-button type="primary" @click="openZentao">打开禅道</el-button>
      </div>
    </section>

    <section class="panel summary-panel">
      <div class="summary-progress">
        <el-progress type="circle" :percentage="project.progress" :width="118" :stroke-width="9" color="#22d3ee" />
      </div>
      <div class="summary-grid">
        <div class="summary-item">
          <span class="summary-label">当前进度</span>
          <span class="summary-value num">{{ project.progress }}%</span>
          <span class="summary-hint text-soft">一期由项目负责人手工维护</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">预计交付</span>
          <span class="summary-value num">{{ project.expectedDate ?? '未设置' }}</span>
          <span v-if="deliveryHint" class="summary-hint" :class="deliveryHint.danger ? 'text-danger' : 'text-soft'">
            {{ deliveryHint.text }}
          </span>
          <span v-else class="summary-hint text-soft">
            {{ project.actualDate ? `已于 ${project.actualDate} 交付` : '未设置交付时间' }}
          </span>
        </div>
        <div class="summary-item">
          <span class="summary-label">实际交付</span>
          <span class="summary-value num">{{ project.actualDate ?? '尚未交付' }}</span>
          <span class="summary-hint text-soft">交付后进入维护视图</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">项目成员</span>
          <span class="summary-value">{{ project.members.length }} 人</span>
          <span class="summary-hint text-soft">{{ project.members.join('、') }}</span>
        </div>
      </div>
    </section>

    <section class="panel section-panel detail-panel">
      <el-tabs v-model="activeTab" class="detail-tabs">
        <el-tab-pane label="基本信息" name="basic">
          <dl class="detail-grid detail-block">
            <div class="detail-item"><dt>项目编号</dt><dd class="num text-accent">{{ project.code }}</dd></div>
            <div class="detail-item"><dt>项目名称</dt><dd>{{ project.name }}</dd></div>
            <div class="detail-item"><dt>客户名称</dt><dd>{{ project.customer }}</dd></div>
            <div class="detail-item"><dt>项目分类</dt><dd>{{ project.category }}</dd></div>
            <div class="detail-item"><dt>项目状态</dt><dd>{{ statusMeta.label }}</dd></div>
            <div class="detail-item"><dt>项目负责人</dt><dd>{{ project.owner }}</dd></div>
            <div class="detail-item"><dt>开始时间</dt><dd class="num">{{ project.startDate }}</dd></div>
            <div class="detail-item"><dt>预计交付</dt><dd class="num">{{ project.expectedDate ?? '未设置' }}</dd></div>
            <div class="detail-item"><dt>实际交付</dt><dd class="num">{{ project.actualDate ?? '尚未交付' }}</dd></div>
            <div class="detail-item"><dt>创建时间</dt><dd class="num">{{ project.createdAt }}</dd></div>
            <div class="detail-item span-2">
              <dt>禅道地址</dt>
              <dd>
                <span v-if="project.zentaoUrl" class="cell-link" @click="openZentao">{{ project.zentaoUrl }}</span>
                <span v-else class="text-muted">未配置，一期仅保存并跳转链接</span>
              </dd>
            </div>
            <div class="detail-item span-2"><dt>项目备注</dt><dd>{{ project.remark || '暂无备注' }}</dd></div>
          </dl>
        </el-tab-pane>

        <el-tab-pane :label="`项目成员 (${project.members.length})`" name="members">
          <div class="member-grid">
            <div v-for="member in project.members" :key="member" class="member-card">
              <span class="member-avatar">{{ member.slice(0, 1) }}</span>
              <div class="member-info">
                <strong>{{ member }}</strong>
                <span class="text-soft">{{ member === project.owner ? '项目负责人' : '项目成员' }}</span>
              </div>
              <el-tag v-if="member === project.owner" type="primary" size="small" effect="plain">负责人</el-tag>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane :label="`进度历史 (${progressHistory.length})`" name="progress">
          <el-timeline class="detail-timeline">
            <el-timeline-item
              v-for="record in progressHistory.slice().reverse()"
              :key="`${record.time}-${record.progress}`"
              :timestamp="record.time"
              placement="top"
              color="#22d3ee"
            >
              <div class="timeline-card">
                <div class="timeline-head">
                  <span class="text-strong">{{ record.note }}</span>
                  <span class="progress-badge num">{{ record.progress }}%</span>
                </div>
                <p class="timeline-meta">更新人 {{ record.person }}</p>
              </div>
            </el-timeline-item>
          </el-timeline>
        </el-tab-pane>

        <el-tab-pane :label="`项目资源 (${projectResources.length})`" name="resources">
          <el-table v-if="projectResources.length" :data="projectResources">
            <el-table-column prop="name" label="资源名称" min-width="170" />
            <el-table-column label="类型" width="110">
              <template #default="{ row }">
                <el-tag :type="resourceTypeMeta(row.type).tag" size="small" effect="plain">
                  {{ resourceTypeMeta(row.type).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="vendor" label="服务商" width="110" />
            <el-table-column label="到期日期" width="180">
              <template #default="{ row }">
                <span class="num">{{ row.expireDate }}</span>
                <span class="expiry-tag" :class="{ danger: expiryHint(row.expireDate).danger }">
                  {{ expiryHint(row.expireDate).text }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="续费状态" width="110">
              <template #default="{ row }">
                <el-tag :type="renewalMeta(row.renewalStatus).tag" size="small" effect="plain">
                  {{ renewalMeta(row.renewalStatus).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="owner" label="负责人" width="90" />
          </el-table>
          <el-empty v-else description="该项目暂未关联资源" />
        </el-tab-pane>

        <el-tab-pane label="来源跟进" name="followup">
          <template v-if="sourceFollowup">
            <div class="source-head">
              <div>
                <p class="source-kicker mono">{{ sourceFollowup.code }}</p>
                <h3 class="source-title">{{ sourceFollowup.name }}</h3>
                <p class="text-soft">客户 {{ sourceFollowup.customer }} · 跟进人 {{ sourceFollowup.owner }}</p>
              </div>
              <el-tag type="success" size="small" effect="plain">已转正式项目</el-tag>
            </div>
            <el-timeline class="detail-timeline">
              <el-timeline-item
                v-for="record in sourceFollowup.records.slice().reverse()"
                :key="record.id"
                :timestamp="record.time"
                placement="top"
                color="#34d399"
              >
                <div class="timeline-card">
                  <p class="text-strong">{{ record.content }}</p>
                  <p class="timeline-meta">客户反馈：{{ record.feedback }}</p>
                  <p class="timeline-meta">跟进人 {{ record.person }} · 结果：{{ record.result }}</p>
                </div>
              </el-timeline-item>
            </el-timeline>
          </template>
          <el-empty v-else description="该项目不是由跟进项目转化而来" />
        </el-tab-pane>

        <el-tab-pane label="操作日志" name="logs">
          <el-timeline class="detail-timeline">
            <el-timeline-item
              v-for="log in logs"
              :key="`${log.time}-${log.action}`"
              :timestamp="log.time"
              placement="top"
              color="#3b82f6"
            >
              <div class="timeline-card">
                <p class="text-strong">{{ log.action }}</p>
                <p class="timeline-meta">{{ log.note }}</p>
                <p class="timeline-meta">操作人 {{ log.user }}</p>
              </div>
            </el-timeline-item>
          </el-timeline>
        </el-tab-pane>
      </el-tabs>
    </section>
  </div>

  <el-result v-else icon="warning" title="项目不存在" sub-title="该项目可能已被删除或尚未创建">
    <template #extra>
      <el-button type="primary" @click="router.push('/projects')">返回项目列表</el-button>
    </template>
  </el-result>
</template>

<style scoped>
.hero-main {
  min-width: 0;
  flex: 1 1 560px;
}

.hero-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 10px;
  align-items: center;
}

.delay-chip {
  padding: 1px 8px;
  font-size: 12px;
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.4);
  border-radius: 3px;
}

.summary-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: center;
  padding: 20px 24px;
}

.summary-progress {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
}

.summary-grid {
  display: grid;
  flex: 1 1 560px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-left: 14px;
  border-left: 1px solid var(--app-border-soft);
}

.summary-label {
  font-size: 12px;
  letter-spacing: 0.5px;
  color: var(--app-text-muted);
}

.summary-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.summary-hint {
  overflow: hidden;
  font-size: 12px;
  line-height: 1.6;
  text-overflow: ellipsis;
}

.detail-panel {
  padding-top: 6px;
}

.detail-tabs :deep(.el-tabs__item) {
  font-size: 13px;
  letter-spacing: 0.5px;
}

.detail-tabs :deep(.el-tabs__header) {
  margin-bottom: 18px;
}

.detail-block {
  padding: 4px 2px 8px;
}

.detail-item.span-2 {
  grid-column: span 2;
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-bottom: 6px;
}

.member-card {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px 16px;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
  transition: border-color 0.25s ease;
}

.member-card:hover {
  border-color: rgba(34, 211, 238, 0.3);
}

.member-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 15px;
  font-weight: 600;
  color: var(--app-accent);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.34);
  border-radius: 50%;
}

.member-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.member-info strong {
  font-size: 14px;
  font-weight: 500;
  color: var(--app-text-strong);
}

.member-info span {
  font-size: 12px;
}

.detail-timeline {
  padding: 6px 4px 0;
}

.timeline-card {
  padding: 10px 14px;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
}

.timeline-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

.timeline-meta {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-muted);
}

.progress-badge {
  padding: 0 8px;
  font-size: 12px;
  color: var(--app-accent-text);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.3);
  border-radius: 3px;
}

.expiry-tag {
  margin-left: 8px;
  font-size: 11px;
  color: var(--app-text-muted);
}

.expiry-tag.danger {
  color: #f87171;
}

.source-head {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 6px 2px 16px;
  border-bottom: 1px dashed var(--app-border-soft);
}

.source-kicker {
  margin: 0;
  font-size: 11px;
  letter-spacing: 1.5px;
  color: var(--app-accent);
}

.source-title {
  margin: 4px 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.source-head .text-soft {
  margin: 0;
  font-size: 12px;
}

@media (max-width: 1200px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .member-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }

  .summary-item {
    padding-left: 10px;
  }

  .member-grid {
    grid-template-columns: 1fr;
  }

  .detail-item.span-2 {
    grid-column: span 1;
  }

  .hero-actions {
    width: 100%;
  }

  .hero-actions .el-button {
    flex: 1;
  }
}
</style>

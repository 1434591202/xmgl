<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { projectApi, type ProjectLogItem, type ProjectMember } from '@/api/projects'
import { userApi } from '@/api/users'
import { usePermission } from '@/composables/usePermission'
import {
  PROJECT_STATUS_META,
  RENEWAL_STATUS_META,
  RESOURCE_TYPE_META,
  daysUntil,
  todayText,
  type Project,
  type ProgressRecord,
  type RenewalStatus,
  type ResourceItem,
  type TagType,
  type UserOption,
} from '@/types/domain'

interface SourceFollowupRecord {
  id: string
  time: string
  person: string
  content: string
  feedback: string
  result: string
}

interface SourceFollowupInfo {
  id: string
  code: string
  name: string
  customer: string
  owner: string
  records: SourceFollowupRecord[]
}

const route = useRoute()
const router = useRouter()
const { can } = usePermission()
const userStore = useUserStore()

interface StatusMeta {
  label: string
  tag: TagType
}

const projectId = computed(() => String(route.params.id ?? ''))
const project = ref<Project | null>(null)
const loading = ref(true)
const relatedLoading = ref(false)

const progressHistory = ref<ProgressRecord[]>([])
const memberList = ref<ProjectMember[]>([])
const operationLogs = ref<ProjectLogItem[]>([])
const projectResources = ref<ResourceItem[]>([])
const sourceFollowup = ref<SourceFollowupInfo | null>(null)
const userOptions = ref<UserOption[]>([])

const pageTitle = computed(() => project.value?.name ?? '项目详情')

const activeTab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'basic')

const statusMeta = computed<StatusMeta>(() => {
  const status = project.value?.status
  if (!status) {
    return PROJECT_STATUS_META.development
  }
  const meta: StatusMeta | undefined = PROJECT_STATUS_META[status]
  return meta || { label: status, tag: 'info' }
})

const memberCount = computed(() => memberList.value.length)
const memberNames = computed(() => memberList.value.map((item) => item.realName || item.username))

const operatorName = computed(
  () => userStore.currentUser?.realName || userStore.currentUser?.username || '管理员',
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

function resourceTypeMeta(type: string): StatusMeta {
  const meta: StatusMeta | undefined = RESOURCE_TYPE_META[type]
  return meta || { label: type, tag: 'info' }
}

function renewalMeta(status: RenewalStatus): StatusMeta {
  const meta: StatusMeta | undefined = RENEWAL_STATUS_META[status]
  return meta || { label: status, tag: 'info' }
}

function logResultLabel(result: string) {
  if (result === 'success') {
    return '成功'
  }
  if (result === 'failed') {
    return '失败'
  }
  return result || '—'
}

function openZentao() {
  if (!project.value?.zentaoUrl) {
    ElMessage.warning('该项目暂未配置禅道地址')
    return
  }
  window.open(project.value.zentaoUrl, '_blank', 'noopener')
}

/* ---------------- 数据加载 ---------------- */

async function loadUsers() {
  try {
    const { data } = await userApi.options()
    userOptions.value = data ?? []
  } catch {
    userOptions.value = []
  }
}

async function loadDetail() {
  loading.value = true
  try {
    const { data } = await projectApi.detail(projectId.value)
    project.value = data
  } catch {
    project.value = null
  } finally {
    loading.value = false
  }
}

async function loadProgressLogs() {
  try {
    const { data } = await projectApi.progressLogs(projectId.value)
    progressHistory.value = data ?? []
  } catch {
    progressHistory.value = []
  }
}

async function loadMembers() {
  try {
    const { data } = await projectApi.members(projectId.value)
    memberList.value = data ?? []
  } catch {
    memberList.value = []
  }
}

async function loadOperationLogs() {
  try {
    const { data } = await projectApi.operationLogs(projectId.value, { page: 1, pageSize: 20 })
    operationLogs.value = data.list ?? []
  } catch {
    operationLogs.value = []
  }
}

async function loadResources() {
  if (!can('resource:read')) {
    projectResources.value = []
    return
  }
  try {
    const { data } = await projectApi.resources(projectId.value)
    projectResources.value = (data ?? []) as ResourceItem[]
  } catch {
    projectResources.value = []
  }
}

async function loadSourceFollowup() {
  try {
    const { data } = await projectApi.sourceFollowup(projectId.value)
    sourceFollowup.value = (data ?? null) as unknown as SourceFollowupInfo | null
  } catch {
    sourceFollowup.value = null
  }
}

async function loadRelated() {
  relatedLoading.value = true
  try {
    await Promise.all([loadProgressLogs(), loadMembers(), loadOperationLogs(), loadResources(), loadSourceFollowup()])
  } finally {
    relatedLoading.value = false
  }
}

async function refresh() {
  await loadDetail()
  if (project.value) {
    await loadRelated()
  }
}

onMounted(() => {
  void Promise.all([loadUsers(), refresh()])
})

/* ---------------- 添加进度记录 ---------------- */

interface ProgressForm {
  progress: number
  date: string
  person: string
  note: string
}

const progressDialogVisible = ref(false)
const progressSubmitting = ref(false)
const progressFormRef = ref<FormInstance>()

const progressForm = reactive<ProgressForm>({
  progress: 0,
  date: '',
  person: '',
  note: '',
})

const progressRules: FormRules<ProgressForm> = {
  progress: [{ required: true, message: '请填写更新进度', trigger: 'change' }],
  date: [{ required: true, message: '请选择更新日期', trigger: 'change' }],
  person: [{ required: true, message: '请选择更新人', trigger: 'change' }],
  note: [{ required: true, message: '请填写进度说明', trigger: 'blur' }],
}

const progressPersonOptions = computed(() => {
  const names = userOptions.value.map((item) => item.realName)
  return Array.from(new Set([operatorName.value, ...names]))
})

function openProgressDialog() {
  if (!project.value) {
    return
  }
  Object.assign(progressForm, {
    progress: project.value.progress,
    date: todayText(),
    person: operatorName.value,
    note: '',
  })
  progressDialogVisible.value = true
  progressFormRef.value?.clearValidate()
}

async function submitProgress() {
  const valid = await progressFormRef.value?.validate().catch(() => false)
  if (!valid || !project.value) {
    return
  }

  progressSubmitting.value = true
  try {
    await projectApi.addProgressLog(projectId.value, {
      progress: progressForm.progress,
      note: progressForm.note.trim(),
      reportedAt: progressForm.date || undefined,
    })
    progressDialogVisible.value = false
    ElMessage.success('进度记录已添加')
    await refresh()
  } catch {
    /* 请求异常已由请求层统一提示 */
  } finally {
    progressSubmitting.value = false
  }
}

/* ---------------- 项目成员管理 ---------------- */

const memberDialogVisible = ref(false)
const memberSubmitting = ref(false)
const memberFormRef = ref<FormInstance>()
const memberForm = reactive({
  members: [] as string[],
})

const memberRules: FormRules<typeof memberForm> = {
  members: [{ type: 'array', required: true, min: 1, message: '请至少选择一名成员', trigger: 'change' }],
}

const availableMembers = computed(() =>
  userOptions.value.map((item) => item.realName).filter((name) => name && !memberNames.value.includes(name)),
)

function openMemberDialog() {
  memberForm.members = []
  memberDialogVisible.value = true
  memberFormRef.value?.clearValidate()
}

async function submitMembers() {
  const valid = await memberFormRef.value?.validate().catch(() => false)
  if (!valid || !project.value) {
    return
  }

  memberSubmitting.value = true
  try {
    await projectApi.setMembers(projectId.value, {
      members: Array.from(new Set([...memberNames.value, ...memberForm.members])),
    })
    memberDialogVisible.value = false
    ElMessage.success(`已添加 ${memberForm.members.length} 名项目成员`)
    await Promise.all([loadMembers(), loadDetail()])
  } catch {
    /* 请求异常已由请求层统一提示 */
  } finally {
    memberSubmitting.value = false
  }
}

async function removeMember(member: ProjectMember) {
  if (!project.value) {
    return
  }
  if (member.userId === project.value.ownerId) {
    ElMessage.warning('项目负责人不能移除')
    return
  }

  try {
    await ElMessageBox.confirm(`确认将 ${member.realName || member.username} 移出项目成员？`, '提示', {
      type: 'warning',
    })
  } catch {
    return
  }

  try {
    await projectApi.removeMember(projectId.value, member.userId)
    ElMessage.success('成员已移除')
    await Promise.all([loadMembers(), loadDetail()])
  } catch {
    /* 请求异常已由请求层统一提示 */
  }
}

/* ---------------- 客户资料 ---------------- */

const customerDialogVisible = ref(false)
const customerSubmitting = ref(false)
const customerFormRef = ref<FormInstance>()
const customerForm = reactive({
  customer: '',
  customerContact: '',
  customerPhone: '',
  customerAddress: '',
})

const customerRules: FormRules<typeof customerForm> = {
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
}

function openCustomerDialog() {
  if (!project.value) {
    return
  }
  Object.assign(customerForm, {
    customer: project.value.customer,
    customerContact: project.value.customerContact,
    customerPhone: project.value.customerPhone,
    customerAddress: project.value.customerAddress,
  })
  customerDialogVisible.value = true
  customerFormRef.value?.clearValidate()
}

async function submitCustomer() {
  const valid = await customerFormRef.value?.validate().catch(() => false)
  if (!valid || !project.value) {
    return
  }

  customerSubmitting.value = true
  try {
    await projectApi.updateCustomer(projectId.value, {
      customer: customerForm.customer.trim(),
      customerContact: customerForm.customerContact.trim(),
      customerPhone: customerForm.customerPhone.trim(),
      customerAddress: customerForm.customerAddress.trim(),
    })
    customerDialogVisible.value = false
    ElMessage.success('客户资料已更新')
    await loadDetail()
  } catch {
    /* 请求异常已由请求层统一提示 */
  } finally {
    customerSubmitting.value = false
  }
}
</script>

<template>
  <div v-if="project" v-loading="loading" class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">{{ project.code }} · {{ project.category }}</p>
        <h1 class="hero-title">{{ pageTitle }}</h1>
        <p class="hero-desc">
          客户 {{ project.customer }} · 负责人 {{ project.owner }} · 开始于 {{ project.startDate }}
        </p>
        <div class="hero-meta">
          <el-tag :type="statusMeta.tag" size="small" effect="plain">{{ statusMeta.label }}</el-tag>
          <span v-if="project.delayed" class="delay-chip">已延期</span>
          <span class="hero-divider"></span>
          <span>成员 {{ memberCount }} 人</span>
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
          <span class="summary-value">{{ memberCount }} 人</span>
          <span class="summary-hint text-soft">{{ memberNames.join('、') || '暂无成员' }}</span>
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

        <el-tab-pane label="客户资料" name="customer">
          <div class="tab-toolbar">
            <span class="text-soft">客户资料独立维护，不与项目字段混填</span>
            <el-button v-if="can('project:update')" type="primary" size="small" @click="openCustomerDialog">编辑客户资料</el-button>
          </div>
          <dl class="detail-grid detail-block">
            <div class="detail-item"><dt>客户名称</dt><dd>{{ project.customer }}</dd></div>
            <div class="detail-item"><dt>客户联系人</dt><dd>{{ project.customerContact || '未填写' }}</dd></div>
            <div class="detail-item"><dt>联系方式</dt><dd class="num">{{ project.customerPhone || '未填写' }}</dd></div>
            <div class="detail-item span-2"><dt>客户地址</dt><dd>{{ project.customerAddress || '未填写' }}</dd></div>
          </dl>
        </el-tab-pane>

        <el-tab-pane :label="`项目成员 (${memberCount})`" name="members">
          <div class="tab-toolbar">
            <span class="text-soft">负责人固定参与项目，其他成员可随时调整</span>
            <el-button v-if="can('project:update')" type="primary" size="small" @click="openMemberDialog">添加成员</el-button>
          </div>
          <div v-if="memberCount" class="member-grid">
            <div v-for="member in memberList" :key="member.userId" class="member-card">
              <span class="member-avatar">{{ (member.realName || member.username).slice(0, 1) }}</span>
              <div class="member-info">
                <strong>{{ member.realName || member.username }}</strong>
                <span class="text-soft">{{ member.userId === project.ownerId ? '项目负责人' : '项目成员' }}</span>
              </div>
              <el-tag v-if="member.userId === project.ownerId" type="primary" size="small" effect="plain">
                负责人
              </el-tag>
              <el-button
                v-else-if="can('project:update')"
                class="member-remove"
                type="danger"
                link
                size="small"
                @click="removeMember(member)"
              >
                移除
              </el-button>
            </div>
          </div>
          <el-empty v-else description="该项目暂无成员" />
        </el-tab-pane>

        <el-tab-pane :label="`进度历史 (${progressHistory.length})`" name="progress">
          <div class="tab-toolbar">
            <span class="text-soft">按时间倒序记录每次进度调整</span>
            <el-button v-if="can('project:update')" type="primary" size="small" @click="openProgressDialog">添加进度记录</el-button>
          </div>
          <el-timeline v-if="progressHistory.length" class="detail-timeline">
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
          <el-empty v-else description="暂无进度记录" />
        </el-tab-pane>

        <el-tab-pane v-if="can('resource:read')" :label="`项目资源 (${projectResources.length})`" name="resources">
          <el-table v-if="projectResources.length" v-loading="relatedLoading" :data="projectResources">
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
              <div class="source-actions">
                <el-tag type="success" size="small" effect="plain">已转正式项目</el-tag>
                <el-button link type="primary" @click="router.push(`/followups/${sourceFollowup.id}`)">
                  查看跟进详情
                </el-button>
              </div>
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
          <el-timeline v-if="operationLogs.length" class="detail-timeline">
            <el-timeline-item
              v-for="log in operationLogs"
              :key="log.id"
              :timestamp="log.time"
              placement="top"
              color="#3b82f6"
            >
              <div class="timeline-card">
                <p class="text-strong">{{ log.action }}</p>
                <p class="timeline-meta">{{ log.note }}</p>
                <p class="timeline-meta">操作人 {{ log.user }} · 结果 {{ logResultLabel(log.result) }}</p>
              </div>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="暂无操作日志" />
        </el-tab-pane>
      </el-tabs>
    </section>

    <el-dialog
      v-model="progressDialogVisible"
      title="添加进度记录"
      width="520px"
      append-to-body
      destroy-on-close
    >
      <el-form ref="progressFormRef" :model="progressForm" :rules="progressRules" label-position="top">
        <div class="form-grid">
          <el-form-item label="更新进度" prop="progress">
            <el-input-number
              v-model="progressForm.progress"
              :min="0"
              :max="100"
              :step="5"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="更新日期" prop="date">
            <el-date-picker
              v-model="progressForm.date"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="更新人" prop="person" class="span-2">
            <el-select v-model="progressForm.person" disabled style="width: 100%">
              <el-option v-for="name in progressPersonOptions" :key="name" :label="name" :value="name" />
            </el-select>
          </el-form-item>
          <el-form-item label="进度说明" prop="note" class="span-2">
            <el-input
              v-model="progressForm.note"
              type="textarea"
              :rows="3"
              placeholder="例如：访客子系统联调完成，进入内部验收"
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="progressDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="progressSubmitting" @click="submitProgress">保存记录</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="memberDialogVisible"
      title="添加项目成员"
      width="460px"
      append-to-body
      destroy-on-close
    >
      <el-form ref="memberFormRef" :model="memberForm" :rules="memberRules" label-position="top">
        <el-form-item label="选择成员" prop="members">
          <el-select
            v-model="memberForm.members"
            multiple
            filterable
            placeholder="可多选"
            style="width: 100%"
          >
            <el-option v-for="name in availableMembers" :key="name" :label="name" :value="name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="memberDialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="memberSubmitting"
          :disabled="!availableMembers.length"
          @click="submitMembers"
        >
          添加
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="customerDialogVisible"
      title="编辑客户资料"
      width="520px"
      append-to-body
      destroy-on-close
    >
      <el-form ref="customerFormRef" :model="customerForm" :rules="customerRules" label-position="top">
        <div class="form-grid">
          <el-form-item label="客户名称" prop="customer" class="span-2">
            <el-input v-model="customerForm.customer" placeholder="请输入客户名称" />
          </el-form-item>
          <el-form-item label="客户联系人">
            <el-input v-model="customerForm.customerContact" placeholder="选填" />
          </el-form-item>
          <el-form-item label="联系方式">
            <el-input v-model="customerForm.customerPhone" placeholder="电话或邮箱，选填" />
          </el-form-item>
          <el-form-item label="客户地址" class="span-2">
            <el-input v-model="customerForm.customerAddress" placeholder="选填" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="customerDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="customerSubmitting" @click="submitCustomer">保存</el-button>
      </template>
    </el-dialog>
  </div>

  <div v-else-if="loading" v-loading="true" class="page loading-placeholder"></div>

  <el-result v-else icon="warning" title="项目不存在" sub-title="该项目可能已被删除，或当前账号没有访问权限">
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

.loading-placeholder {
  min-height: 320px;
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

.member-remove {
  flex: 0 0 auto;
  padding: 0;
}

.tab-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px dashed var(--app-border-soft);
}

.tab-toolbar .text-soft {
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

.source-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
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

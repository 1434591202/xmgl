<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import AppPagination from '@/components/AppPagination.vue'
import { usePermission } from '@/composables/usePermission'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { followupApi } from '@/api/followups'
import { userApi } from '@/api/users'
import {
  CONTRACT_STATUS_META,
  FOLLOW_STATUS_META,
  PROJECT_CATEGORIES,
  daysUntil,
  shiftDate,
  todayText,
  type ContractStatus,
  type FollowStatus,
  type Followup,
  type FollowupRecord,
  type UserOption,
} from '@/types/domain'

const userStore = useUserStore()
const router = useRouter()
const heroTitle = '客户跟进'

const rows = ref<Followup[]>([])
const owners = ref<UserOption[]>([])
const loading = ref(false)

const keyword = ref('')
const contractFilter = ref<'all' | ContractStatus>('all')
const followFilter = ref<'all' | FollowStatus>('all')
const { can } = usePermission()
const page = ref(1)
const pageSize = ref(10)

const contractOptions = Object.entries(CONTRACT_STATUS_META).map(([value, meta]) => ({
  value: value as ContractStatus,
  label: meta.label,
}))
const followOptions = Object.entries(FOLLOW_STATUS_META).map(([value, meta]) => ({
  value: value as FollowStatus,
  label: meta.label,
}))

const ownerNames = computed(() => owners.value.map((item) => item.realName || item.username))

const summary = computed(() => {
  const following = rows.value.filter((item) => item.followStatus === 'following')
  const soon = following.filter((item) => {
    const days = daysUntil(item.expectedSignDate)
    return days !== null && days <= 7
  }).length
  return {
    following: following.length,
    soon,
    converted: rows.value.filter((item) => item.followStatus === 'converted').length,
    cancelled: rows.value.filter((item) => item.followStatus === 'cancelled').length,
  }
})

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return rows.value.filter((item) => {
    if (text) {
      const hit = [item.code, item.name, item.customer, item.contact].some((field) =>
        (field || '').toLowerCase().includes(text),
      )
      if (!hit) {
        return false
      }
    }
    if (contractFilter.value !== 'all' && item.contractStatus !== contractFilter.value) {
      return false
    }
    if (followFilter.value !== 'all' && item.followStatus !== followFilter.value) {
      return false
    }
    return true
  })
})

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filtered.value.slice(start, start + pageSize.value)
})

watch([keyword, contractFilter, followFilter], () => {
  page.value = 1
})

function defaultOwner() {
  const current = userStore.currentUser?.realName || userStore.currentUser?.username || ''
  return ownerNames.value.includes(current) ? current : ownerNames.value[0] ?? ''
}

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

function canConvert(item: Followup) {
  return item.followStatus === 'following' && item.contractStatus !== 'cancelled' && !item.projectId
}

function contractMeta(status: ContractStatus) {
  return CONTRACT_STATUS_META[status]
}

function followMeta(status: FollowStatus) {
  return FOLLOW_STATUS_META[status]
}

/* ---------------- 数据加载 ---------------- */

async function loadList() {
  loading.value = true
  try {
    const { data } = await followupApi.list({ pageSize: 200 })
    rows.value = data.list
  } catch {
    rows.value = []
  } finally {
    loading.value = false
  }
}

async function loadOwners() {
  try {
    const { data } = await userApi.options()
    owners.value = data
  } catch {
    owners.value = []
  }
}

onMounted(() => {
  loadList()
  loadOwners()
})

/* ---------------- 详情入口 ---------------- */

function openDetail(row: Followup) {
  router.push(`/followups/${row.id}`)
}

/* ---------------- 新增 / 编辑跟进项目 ---------------- */

interface FollowupForm {
  name: string
  customer: string
  contact: string
  contactPhone: string
  customerAddress: string
  owner: string
  devStartDate: string
  expectedSignDate: string
  progress: number
  zentaoUrl: string
  remark: string
}

const createVisible = ref(false)
const editingId = ref<string | null>(null)
const submitting = ref(false)
const createFormRef = ref<FormInstance>()
const dialogTitle = computed(() => (editingId.value ? '编辑跟进项目' : '新增跟进项目'))
const createForm = reactive<FollowupForm>({
  name: '',
  customer: '',
  contact: '',
  contactPhone: '',
  customerAddress: '',
  owner: '',
  devStartDate: todayText(),
  expectedSignDate: shiftDate(30),
  progress: 0,
  zentaoUrl: '',
  remark: '',
})

const createRules: FormRules<FollowupForm> = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
  contact: [{ required: true, message: '请输入客户联系人', trigger: 'blur' }],
  owner: [{ required: true, message: '请选择跟进负责人', trigger: 'change' }],
}

function openCreate() {
  editingId.value = null
  Object.assign(createForm, {
    name: '',
    customer: '',
    contact: '',
    contactPhone: '',
    customerAddress: '',
    owner: defaultOwner(),
    devStartDate: todayText(),
    expectedSignDate: shiftDate(30),
    progress: 0,
    zentaoUrl: '',
    remark: '',
  })
  createVisible.value = true
  createFormRef.value?.clearValidate()
}

function openEdit(row: Followup) {
  editingId.value = row.id
  Object.assign(createForm, {
    name: row.name,
    customer: row.customer,
    contact: row.contact,
    contactPhone: row.contactPhone,
    customerAddress: row.customerAddress,
    owner: row.owner,
    devStartDate: row.devStartDate,
    expectedSignDate: row.expectedSignDate,
    progress: row.progress,
    zentaoUrl: row.zentaoUrl,
    remark: row.remark,
  })
  createVisible.value = true
  createFormRef.value?.clearValidate()
}

async function submitCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  submitting.value = true
  try {
    const payload = {
      name: createForm.name.trim(),
      customer: createForm.customer.trim(),
      contact: createForm.contact.trim(),
      contactPhone: createForm.contactPhone.trim(),
      customerAddress: createForm.customerAddress.trim(),
      owner: createForm.owner,
      devStartDate: createForm.devStartDate || null,
      expectedSignDate: createForm.expectedSignDate || null,
      progress: createForm.progress,
      zentaoUrl: createForm.zentaoUrl.trim(),
      remark: createForm.remark.trim(),
    }

    if (editingId.value) {
      const targetId = editingId.value
      await followupApi.update(targetId, payload)
      ElMessage.success('跟进项目已更新')
    } else {
      await followupApi.create(payload)
      page.value = 1
      ElMessage.success('跟进项目已创建')
    }
    createVisible.value = false
    await loadList()
  } catch {
    /* 请求层已统一提示 */
  } finally {
    submitting.value = false
  }
}

async function removeFollowup(row: Followup) {
  try {
    await ElMessageBox.confirm(`确认删除跟进项目「${row.name}」？删除后不可恢复。`, '删除跟进项目', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await followupApi.remove(row.id)
    ElMessage.success('跟进项目已删除')
  } catch {
    /* 请求层已统一提示（如已转正式项目会返回 409） */
  }
  await loadList()
}

/* ---------------- 跟进记录 ---------------- */

const recordsVisible = ref(false)
const recordsLoading = ref(false)
const recordsTarget = ref<Followup | null>(null)
const records = ref<FollowupRecord[]>([])
const recordFormRef = ref<FormInstance>()
const recordSubmitting = ref(false)
const recordForm = reactive({
  content: '',
  feedback: '',
  nextTime: '',
  result: '',
  progress: 0,
})

const recordRules: FormRules<typeof recordForm> = {
  content: [{ required: true, message: '请填写跟进内容', trigger: 'blur' }],
}

async function loadRecords(id: string) {
  recordsLoading.value = true
  try {
    const { data } = await followupApi.records(id)
    records.value = data
  } catch {
    records.value = []
  } finally {
    recordsLoading.value = false
  }
}

async function openRecords(row: Followup) {
  recordsTarget.value = row
  records.value = []
  Object.assign(recordForm, {
    content: '',
    feedback: '',
    nextTime: '',
    result: '',
    progress: row.progress,
  })
  recordsVisible.value = true
  recordFormRef.value?.clearValidate()
  await loadRecords(row.id)
}

async function submitRecord() {
  const target = recordsTarget.value
  if (!target) {
    return
  }
  const valid = await recordFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  recordSubmitting.value = true
  try {
    await followupApi.addRecord(target.id, {
      content: recordForm.content.trim(),
      feedback: recordForm.feedback.trim(),
      nextTime: recordForm.nextTime || null,
      result: recordForm.result.trim(),
      progress: recordForm.progress,
    })
    ElMessage.success('跟进记录已添加')
    Object.assign(recordForm, { content: '', feedback: '', nextTime: '', result: '' })
    recordFormRef.value?.clearValidate()
    await Promise.all([loadRecords(target.id), loadList()])
  } catch {
    /* 请求层已统一提示 */
  } finally {
    recordSubmitting.value = false
  }
}

/* ---------------- 转正式项目 ---------------- */

interface ConvertForm {
  projectName: string
  customer: string
  category: string
  owner: string
  expectedDate: string
  progress: number
  remark: string
}

const convertVisible = ref(false)
const convertSubmitting = ref(false)
const convertFormRef = ref<FormInstance>()
const convertTarget = ref<Followup | null>(null)
const convertForm = reactive<ConvertForm>({
  projectName: '',
  customer: '',
  category: PROJECT_CATEGORIES[0],
  owner: '',
  expectedDate: shiftDate(90),
  progress: 0,
  remark: '',
})

const convertRules: FormRules<ConvertForm> = {
  projectName: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
  expectedDate: [{ required: true, message: '请选择预计交付时间', trigger: 'change' }],
}

async function openConvert(row: Followup) {
  if (!canConvert(row)) {
    ElMessage.warning('当前跟进项目不可转化')
    return
  }
  try {
    await ElMessageBox.confirm(
      `将「${row.name}」转为正式项目？转化后会创建正式项目并保留全部跟进记录。`,
      '转为正式项目',
      { type: 'warning', confirmButtonText: '继续', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  convertTarget.value = row
  Object.assign(convertForm, {
    projectName: row.name,
    customer: row.customer,
    category: PROJECT_CATEGORIES[0],
    owner: row.owner,
    expectedDate: shiftDate(90),
    progress: row.progress,
    remark: `由跟进项目 ${row.code} 转化，原始跟进记录保留在跟进档案中。`,
  })
  convertVisible.value = true
  convertFormRef.value?.clearValidate()
}

async function submitConvert() {
  const source = convertTarget.value
  if (!source) {
    return
  }
  const valid = await convertFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  convertSubmitting.value = true
  try {
    const { data } = await followupApi.convert(source.id, {
      name: convertForm.projectName.trim(),
      category: convertForm.category,
      owner: convertForm.owner,
      startDate: source.devStartDate || undefined,
      expectedDate: convertForm.expectedDate || undefined,
      remark: convertForm.remark.trim(),
    })
    convertVisible.value = false
    ElMessage.success(`已转为正式项目 ${data.code}`)
    await loadList()
  } catch {
    /* 请求层已统一提示 */
  } finally {
    convertSubmitting.value = false
  }
}

function resetFilters() {
  keyword.value = ''
  contractFilter.value = 'all'
  followFilter.value = 'all'
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">FOLLOW-UP CONTROL · 实时数据</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          跟踪尚未签订合同但已进入开发期的项目，维护合同状态、跟进记录，并在条件满足时转为正式项目。
        </p>
        <div class="hero-meta">
          <span>跟进中 {{ summary.following }}</span>
          <span class="hero-divider"></span>
          <span class="text-warn">7 天内签约 {{ summary.soon }}</span>
          <span class="hero-divider"></span>
          <span>已转正式 {{ summary.converted }}</span>
          <span class="hero-divider"></span>
          <span>已取消 {{ summary.cancelled }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button v-if="can('followup:create')" type="primary" @click="openCreate">新增跟进</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索编号 / 名称 / 客户 / 联系人" clearable />
          <el-select v-model="contractFilter" placeholder="合同状态">
            <el-option label="全部合同状态" value="all" />
            <el-option v-for="item in contractOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-select v-model="followFilter" placeholder="跟进状态">
            <el-option label="全部跟进状态" value="all" />
            <el-option v-for="item in followOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-button text @click="resetFilters">重置</el-button>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">TOTAL {{ filtered.length }}</span>
        </div>
      </div>

      <el-table v-loading="loading" :data="paged" empty-text="暂无跟进项目">
        <el-table-column prop="code" label="跟进编号" width="112">
          <template #default="{ row }">
            <span class="num text-accent">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column label="项目名称" min-width="170">
          <template #default="{ row }">
            <span class="cell-link" @click="openDetail(row)">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="客户 / 联系人" min-width="160">
          <template #default="{ row }">
            <div>{{ row.customer }}</div>
            <div class="sub-line">{{ row.contact }} · {{ row.contactPhone }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="owner" label="负责人" width="78" />
        <el-table-column label="预计签约" width="164">
          <template #default="{ row }">
            <div class="date-cell">
              <span class="num">{{ row.expectedSignDate }}</span>
              <span class="sign-chip" :class="{ danger: signHint(row.expectedSignDate).danger }">
                {{ signHint(row.expectedSignDate).text }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="合同状态" width="92">
          <template #default="{ row }">
            <el-tag :type="contractMeta(row.contractStatus).tag" size="small" effect="plain">
              {{ contractMeta(row.contractStatus).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="跟进状态" width="124">
          <template #default="{ row }">
            <el-tag :type="followMeta(row.followStatus).tag" size="small" effect="plain">
              {{ followMeta(row.followStatus).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="进度" width="118">
          <template #default="{ row }">
            <div class="table-progress">
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: `${row.progress}%` }"></div>
              </div>
              <span class="num">{{ row.progress }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="252" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button v-if="can('followup:update')" link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="primary" @click="openRecords(row)">记录</el-button>
              <el-button v-if="canConvert(row)" link type="warning" @click="openConvert(row)">转正式</el-button>
              <el-button v-if="can('followup:update')" link type="danger" @click="removeFollowup(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-foot">
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" />
      </div>
    </section>

    <el-dialog v-model="createVisible" :title="dialogTitle" width="680px" append-to-body destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-position="top">
        <div class="form-grid">
          <el-form-item label="项目名称" prop="name">
            <el-input v-model="createForm.name" placeholder="请输入项目名称" />
          </el-form-item>
          <el-form-item label="客户名称" prop="customer">
            <el-input v-model="createForm.customer" placeholder="请输入客户名称" />
          </el-form-item>
          <el-form-item label="客户联系人" prop="contact">
            <el-input v-model="createForm.contact" placeholder="姓名" />
          </el-form-item>
          <el-form-item label="联系方式">
            <el-input v-model="createForm.contactPhone" placeholder="手机号或座机" />
          </el-form-item>
          <el-form-item label="客户地址" class="span-2">
            <el-input v-model="createForm.customerAddress" placeholder="选填" />
          </el-form-item>
          <el-form-item label="跟进负责人" prop="owner">
            <el-select v-model="createForm.owner" style="width: 100%">
              <el-option v-for="owner in ownerNames" :key="owner" :label="owner" :value="owner" />
            </el-select>
          </el-form-item>
          <el-form-item label="开发进度">
            <el-input-number
              v-model="createForm.progress"
              :min="0"
              :max="100"
              :step="5"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="开发开始时间">
            <el-date-picker
              v-model="createForm.devStartDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="预计签约时间">
            <el-date-picker
              v-model="createForm.expectedSignDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="禅道地址" class="span-2">
            <el-input v-model="createForm.zentaoUrl" placeholder="https://zentao.example.com/..." />
          </el-form-item>
          <el-form-item label="备注" class="span-2">
            <el-input v-model="createForm.remark" type="textarea" :rows="2" placeholder="补充背景或风险" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">
          {{ editingId ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="convertVisible" title="转为正式项目" width="620px" append-to-body destroy-on-close>
      <div class="convert-hint">
        系统将在事务中创建正式项目并关联来源跟进项目，原跟进项目及全部记录保留。
      </div>
      <el-form ref="convertFormRef" :model="convertForm" :rules="convertRules" label-position="top">
        <div class="form-grid">
          <el-form-item label="项目名称" prop="projectName">
            <el-input v-model="convertForm.projectName" />
          </el-form-item>
          <el-form-item label="客户名称">
            <el-input v-model="convertForm.customer" disabled />
          </el-form-item>
          <el-form-item label="项目分类">
            <el-select v-model="convertForm.category" style="width: 100%">
              <el-option v-for="category in PROJECT_CATEGORIES" :key="category" :label="category" :value="category" />
            </el-select>
          </el-form-item>
          <el-form-item label="项目负责人">
            <el-select v-model="convertForm.owner" style="width: 100%">
              <el-option v-for="owner in ownerNames" :key="owner" :label="owner" :value="owner" />
            </el-select>
          </el-form-item>
          <el-form-item label="预计交付时间" prop="expectedDate">
            <el-date-picker
              v-model="convertForm.expectedDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="当前进度">
            <el-input-number v-model="convertForm.progress" :min="0" :max="100" disabled style="width: 100%" />
          </el-form-item>
          <el-form-item label="项目备注" class="span-2">
            <el-input v-model="convertForm.remark" type="textarea" :rows="2" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="convertVisible = false">取消</el-button>
        <el-button type="primary" :loading="convertSubmitting" @click="submitConvert">确认转化</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="recordsVisible" size="520px" append-to-body destroy-on-close>
      <template #header>
        <div class="drawer-head">
          <span class="panel-title">跟进记录</span>
          <span class="panel-tag mono">{{ recordsTarget?.code }}</span>
        </div>
      </template>

      <div v-loading="recordsLoading" class="drawer-body">
        <el-timeline v-if="records.length" class="record-timeline">
          <el-timeline-item
            v-for="record in records"
            :key="record.id"
            :timestamp="record.time"
            placement="top"
            color="#22d3ee"
          >
            <div class="record-card">
              <p class="text-strong">{{ record.content }}</p>
              <p class="record-meta">客户反馈：{{ record.feedback || '—' }}</p>
              <p class="record-meta">
                跟进人 {{ record.person }} · 结果 {{ record.result || '已记录' }}
                <template v-if="record.nextTime"> · 下次 {{ record.nextTime }}</template>
              </p>
            </div>
          </el-timeline-item>
        </el-timeline>
        <el-empty v-else description="暂无跟进记录" :image-size="72" />

        <div class="record-form-wrap">
          <el-form ref="recordFormRef" :model="recordForm" :rules="recordRules" label-position="top">
            <div class="form-grid">
              <el-form-item label="跟进内容" prop="content" class="span-2">
                <el-input v-model="recordForm.content" type="textarea" :rows="2" placeholder="本次沟通内容" />
              </el-form-item>
              <el-form-item label="客户反馈">
                <el-input v-model="recordForm.feedback" placeholder="选填" />
              </el-form-item>
              <el-form-item label="下次跟进时间">
                <el-date-picker
                  v-model="recordForm.nextTime"
                  type="date"
                  value-format="YYYY-MM-DD"
                  placeholder="可留空"
                  style="width: 100%"
                />
              </el-form-item>
              <el-form-item label="跟进结果">
                <el-input v-model="recordForm.result" placeholder="例如：待客户评审" />
              </el-form-item>
              <el-form-item label="更新进度">
                <el-input-number
                  v-model="recordForm.progress"
                  :min="0"
                  :max="100"
                  :step="5"
                  controls-position="right"
                  style="width: 100%"
                />
              </el-form-item>
            </div>
          </el-form>
          <div class="drawer-actions">
            <el-button @click="recordsVisible = false">关闭</el-button>
            <el-button v-if="can('followup:update')" type="primary" :loading="recordSubmitting" @click="submitRecord">添加记录</el-button>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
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

.sub-line {
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-text-muted);
}

.date-cell {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}

.row-actions :deep(.el-button) {
  margin-left: 0;
}

.sign-chip {
  padding: 1px 7px;
  font-size: 11px;
  line-height: 17px;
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

.convert-hint {
  margin-bottom: 16px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-body);
  background: rgba(34, 211, 238, 0.06);
  border: 1px dashed rgba(34, 211, 238, 0.26);
  border-radius: 4px;
}

.drawer-head {
  display: flex;
  gap: 10px;
  align-items: center;
}

.drawer-body {
  min-height: 120px;
}

.record-timeline {
  padding: 4px 4px 0;
}

.record-card {
  padding: 12px 14px;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
}

.record-card .text-strong {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}

.record-meta {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-muted);
}

.record-form-wrap {
  padding-top: 12px;
  border-top: 1px dashed var(--app-border-soft);
}

.drawer-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

@media (max-width: 640px) {
  .record-grid {
    grid-template-columns: 1fr;
  }

  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }
}
</style>

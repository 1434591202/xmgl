<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import {
  CONTRACT_STATUS_META,
  FOLLOW_STATUS_META,
  PROJECT_CATEGORIES,
  PROJECT_OWNERS,
  daysUntil,
  followups,
  nextFollowupCode,
  nextProjectCode,
  projects,
  shiftDate,
  todayText,
  type ContractStatus,
  type FollowStatus,
  type Followup,
} from '@/mock/data'

const userStore = useUserStore()
const router = useRouter()
const heroTitle = '跟进统筹'

const keyword = ref('')
const contractFilter = ref<'all' | ContractStatus>('all')
const followFilter = ref<'all' | FollowStatus>('all')
const page = ref(1)
const pageSize = 8

const contractOptions = Object.entries(CONTRACT_STATUS_META).map(([value, meta]) => ({
  value: value as ContractStatus,
  label: meta.label,
}))
const followOptions = Object.entries(FOLLOW_STATUS_META).map(([value, meta]) => ({
  value: value as FollowStatus,
  label: meta.label,
}))

const summary = computed(() => {
  const following = followups.filter((item) => item.followStatus === 'following')
  const soon = following.filter((item) => {
    const days = daysUntil(item.expectedSignDate)
    return days !== null && days <= 7
  }).length
  return {
    following: following.length,
    soon,
    converted: followups.filter((item) => item.followStatus === 'converted').length,
    cancelled: followups.filter((item) => item.followStatus === 'cancelled').length,
  }
})

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return followups.filter((item) => {
    if (text) {
      const hit = [item.code, item.name, item.customer, item.contact].some((field) =>
        field.toLowerCase().includes(text),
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
  const start = (page.value - 1) * pageSize
  return filtered.value.slice(start, start + pageSize)
})

watch([keyword, contractFilter, followFilter], () => {
  page.value = 1
})

const operator = computed(() => userStore.currentUser?.realName || userStore.currentUser?.username || '管理员')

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
  return item.followStatus === 'following' && item.contractStatus !== 'cancelled'
}

function contractMeta(status: ContractStatus) {
  return CONTRACT_STATUS_META[status]
}

function followMeta(status: FollowStatus) {
  return FOLLOW_STATUS_META[status]
}

/* ---------------- 详情入口 ---------------- */

function openDetail(row: Followup) {
  router.push(`/followups/${row.id}`)
}

/* ---------------- 新增跟进项目 ---------------- */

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
const editingId = ref<number | null>(null)
const createFormRef = ref<FormInstance>()
const dialogTitle = computed(() => (editingId.value ? '编辑跟进项目' : '新增跟进项目'))
const createForm = reactive<FollowupForm>({
  name: '',
  customer: '',
  contact: '',
  contactPhone: '',
  customerAddress: '',
  owner: PROJECT_OWNERS[0],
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
    owner: PROJECT_OWNERS[0],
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

  if (editingId.value) {
    const target = followups.find((item) => item.id === editingId.value)
    if (target) {
      Object.assign(target, {
        name: createForm.name,
        customer: createForm.customer,
        contact: createForm.contact,
        contactPhone: createForm.contactPhone,
        customerAddress: createForm.customerAddress,
        owner: createForm.owner,
        devStartDate: createForm.devStartDate,
        expectedSignDate: createForm.expectedSignDate,
        progress: createForm.progress,
        zentaoUrl: createForm.zentaoUrl,
        remark: createForm.remark,
      })
    }
    createVisible.value = false
    ElMessage.success('跟进项目已更新（示例数据）')
    return
  }

  const id = followups.reduce((max, item) => Math.max(max, item.id), 0) + 1
  followups.unshift({
    id,
    code: nextFollowupCode(),
    name: createForm.name,
    customer: createForm.customer,
    contact: createForm.contact,
    contactPhone: createForm.contactPhone,
    customerAddress: createForm.customerAddress,
    owner: createForm.owner,
    devStartDate: createForm.devStartDate,
    expectedSignDate: createForm.expectedSignDate,
    contractStatus: 'unsigned',
    followStatus: 'following',
    progress: createForm.progress,
    zentaoUrl: createForm.zentaoUrl,
    remark: createForm.remark,
    records: [],
  })
  createVisible.value = false
  page.value = 1
  ElMessage.success('跟进项目已创建（示例数据）')
}

async function removeFollowup(row: Followup) {
  try {
    await ElMessageBox.confirm(`确认删除跟进项目「${row.name}」？示例环境仅从当前列表移除。`, '删除跟进项目', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  const index = followups.findIndex((item) => item.id === row.id)
  if (index >= 0) {
    followups.splice(index, 1)
  }
  ElMessage.success('跟进项目已删除（示例数据）')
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
const convertFormRef = ref<FormInstance>()
const convertTarget = ref<Followup | null>(null)
const convertForm = reactive<ConvertForm>({
  projectName: '',
  customer: '',
  category: PROJECT_CATEGORIES[0],
  owner: PROJECT_OWNERS[0],
  expectedDate: shiftDate(90),
  progress: 0,
  remark: '',
})

const convertRules: FormRules<ConvertForm> = {
  projectName: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
  owner: [{ required: true, message: '请选择项目负责人', trigger: 'change' }],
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
    remark: `由跟进项目 ${row.code} 转化，原始跟进记录保留在跟进统筹中。`,
  })
  convertVisible.value = true
  convertFormRef.value?.clearValidate()
}

async function submitConvert() {
  if (!convertTarget.value) {
    return
  }
  const valid = await convertFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  const source = convertTarget.value
  const id = projects.reduce((max, item) => Math.max(max, item.id), 0) + 1
  const code = nextProjectCode()
  projects.unshift({
    id,
    code,
    name: convertForm.projectName,
    customer: convertForm.customer,
    category: convertForm.category,
    status: 'development',
    owner: convertForm.owner,
    members: [convertForm.owner],
    customerContact: source.contact,
    customerPhone: source.contactPhone,
    customerAddress: source.customerAddress,
    startDate: source.devStartDate,
    expectedDate: convertForm.expectedDate,
    actualDate: null,
    progress: convertForm.progress,
    zentaoUrl: source.zentaoUrl,
    remark: convertForm.remark,
    createdAt: todayText(),
    sourceFollowupId: source.id,
  })

  source.followStatus = 'converted'
  source.projectId = id
  source.contractStatus = 'signed'
  source.records.push({
    id: source.records.reduce((max, item) => Math.max(max, item.id), 0) + 1,
    time: todayText(),
    person: operator.value,
    content: `转为正式项目 ${code}`,
    feedback: '正式项目已创建，跟进记录全部保留。',
    nextTime: '',
    result: '已转正式项目',
  })

  convertVisible.value = false
  ElMessage.success('已完成转化，正式项目已创建（示例数据）')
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
        <p class="hero-kicker mono">FOLLOW-UP CONTROL · 示例数据</p>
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
        <el-button type="primary" @click="openCreate">新增跟进</el-button>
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

      <el-table :data="paged" empty-text="暂无跟进项目">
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
        <el-table-column label="操作" width="212" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="canConvert(row)" link type="warning" @click="openConvert(row)">转正式</el-button>
              <el-button link type="danger" @click="removeFollowup(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-foot">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="filtered.length"
          layout="total, prev, pager, next"
          background
        />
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
              <el-option v-for="owner in PROJECT_OWNERS" :key="owner" :label="owner" :value="owner" />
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
        <el-button type="primary" @click="submitCreate">{{ editingId ? '保存' : '创建' }}</el-button>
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
          <el-form-item label="客户名称" prop="customer">
            <el-input v-model="convertForm.customer" />
          </el-form-item>
          <el-form-item label="项目分类">
            <el-select v-model="convertForm.category" style="width: 100%">
              <el-option v-for="category in PROJECT_CATEGORIES" :key="category" :label="category" :value="category" />
            </el-select>
          </el-form-item>
          <el-form-item label="项目负责人" prop="owner">
            <el-select v-model="convertForm.owner" style="width: 100%">
              <el-option v-for="owner in PROJECT_OWNERS" :key="owner" :label="owner" :value="owner" />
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
            <el-input-number
              v-model="convertForm.progress"
              :min="0"
              :max="100"
              :step="5"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="项目备注" class="span-2">
            <el-input v-model="convertForm.remark" type="textarea" :rows="2" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="convertVisible = false">取消</el-button>
        <el-button type="primary" @click="submitConvert">确认转化</el-button>
      </template>
    </el-dialog>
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

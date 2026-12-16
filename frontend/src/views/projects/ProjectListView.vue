<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import AppPagination from '@/components/AppPagination.vue'
import { usePermission } from '@/composables/usePermission'
import { projectApi } from '@/api/projects'
import { userApi } from '@/api/users'
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUS_META,
  shiftDate,
  todayText,
  type Project,
  type ProjectStatus,
  type TagType,
  type UserOption,
} from '@/types/domain'

const router = useRouter()
const heroTitle = '项目台账'

interface StatusMeta {
  label: string
  tag: TagType
}

const statusOptions = Object.entries(PROJECT_STATUS_META).map(([value, meta]) => ({
  value: value as ProjectStatus,
  label: meta.label,
}))

const projects = ref<Project[]>([])
const userOptions = ref<UserOption[]>([])
const loading = ref(false)

const stats = computed(() => {
  const list = projects.value
  return {
    total: list.length,
    development: list.filter((item) => item.status === 'development' || item.status === 'testing').length,
    maintenance: list.filter((item) => item.status === 'maintenance').length,
    delayed: list.filter((item) => item.delayed).length,
  }
})

const keyword = ref('')
const statusFilter = ref<'all' | ProjectStatus>('all')
const ownerFilter = ref('all')
const categoryFilter = ref('all')
const { can } = usePermission()
const page = ref(1)
const pageSize = ref(10)

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return projects.value.filter((item) => {
    if (text) {
      const hit = [item.code, item.name, item.customer].some((field) => field.toLowerCase().includes(text))
      if (!hit) {
        return false
      }
    }
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) {
      return false
    }
    if (ownerFilter.value !== 'all' && item.owner !== ownerFilter.value) {
      return false
    }
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) {
      return false
    }
    return true
  })
})

const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filtered.value.slice(start, start + pageSize.value)
})

watch([keyword, statusFilter, ownerFilter, categoryFilter], () => {
  page.value = 1
})

function resetFilters() {
  keyword.value = ''
  statusFilter.value = 'all'
  ownerFilter.value = 'all'
  categoryFilter.value = 'all'
}

/* ---------------- 数据加载 ---------------- */

async function loadProjects() {
  loading.value = true
  try {
    const { data } = await projectApi.list({ pageSize: 200 })
    projects.value = data.list ?? []
    if (page.value > 1 && (page.value - 1) * pageSize.value >= filtered.value.length) {
      page.value = 1
    }
  } catch {
    projects.value = []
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
  void Promise.all([loadProjects(), loadUsers()])
})

/* ---------------- 新增 / 编辑 ---------------- */

interface ProjectForm {
  name: string
  customer: string
  category: string
  status: ProjectStatus
  owner: string
  members: string[]
  startDate: string
  expectedDate: string
  progress: number
  zentaoUrl: string
  remark: string
}

const dialogVisible = ref(false)
const editingId = ref<string | null>(null)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const codePreview = ref('')

const defaultOwner = () => userOptions.value[0]?.realName ?? ''

const form = reactive<ProjectForm>({
  name: '',
  customer: '',
  category: PROJECT_CATEGORIES[0],
  status: 'development',
  owner: '',
  members: [],
  startDate: todayText(),
  expectedDate: shiftDate(90),
  progress: 0,
  zentaoUrl: '',
  remark: '',
})

const rules: FormRules<ProjectForm> = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
  owner: [{ required: true, message: '请选择项目负责人', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
}

const dialogTitle = computed(() => (editingId.value ? '编辑项目' : '新增项目'))

async function openCreate() {
  editingId.value = null
  codePreview.value = ''
  Object.assign(form, {
    name: '',
    customer: '',
    category: PROJECT_CATEGORIES[0],
    status: 'development' as ProjectStatus,
    owner: defaultOwner(),
    members: [] as string[],
    startDate: todayText(),
    expectedDate: shiftDate(90),
    progress: 0,
    zentaoUrl: '',
    remark: '',
  })
  try {
    const { data } = await projectApi.nextCode()
    codePreview.value = data.code
  } catch {
    codePreview.value = ''
  }
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

function openEdit(row: Project) {
  editingId.value = row.id
  codePreview.value = row.code
  Object.assign(form, {
    name: row.name,
    customer: row.customer,
    category: row.category || PROJECT_CATEGORIES[0],
    status: row.status,
    owner: row.owner,
    members: [...row.members],
    startDate: row.startDate,
    expectedDate: row.expectedDate ?? '',
    progress: row.progress,
    zentaoUrl: row.zentaoUrl,
    remark: row.remark,
  })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

async function submitForm() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  submitting.value = true
  try {
    const payload = {
      name: form.name.trim(),
      customer: form.customer.trim(),
      category: form.category,
      status: form.status,
      owner: form.owner,
      members: [...form.members],
      startDate: form.startDate || null,
      expectedDate: form.expectedDate || null,
      progress: form.progress,
      zentaoUrl: form.zentaoUrl.trim(),
      remark: form.remark.trim(),
    }

    if (editingId.value) {
      await projectApi.update(editingId.value, payload)
      ElMessage.success('项目已更新')
    } else {
      await projectApi.create(payload)
      ElMessage.success('项目已创建')
      page.value = 1
    }
    dialogVisible.value = false
    await loadProjects()
  } catch {
    /* 请求异常已由请求层统一提示 */
  } finally {
    submitting.value = false
  }
}

async function removeProject(row: Project) {
  try {
    await ElMessageBox.confirm(`确认删除项目「${row.name}」？删除后将从项目台账中移除。`, '删除项目', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await projectApi.remove(row.id)
    ElMessage.success('项目已删除')
    await loadProjects()
  } catch {
    /* 请求异常已由请求层统一提示 */
  }
}

/* ---------------- 客户资料 ---------------- */

const customerDialogVisible = ref(false)
const customerSubmitting = ref(false)
const customerFormRef = ref<FormInstance>()
const editingCustomerId = ref<string | null>(null)

const customerForm = reactive({
  customer: '',
  customerContact: '',
  customerPhone: '',
  customerAddress: '',
})

const customerRules: FormRules<typeof customerForm> = {
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
}

function openCustomer(row: Project) {
  editingCustomerId.value = row.id
  Object.assign(customerForm, {
    customer: row.customer,
    customerContact: row.customerContact,
    customerPhone: row.customerPhone,
    customerAddress: row.customerAddress,
  })
  customerDialogVisible.value = true
  customerFormRef.value?.clearValidate()
}

async function submitCustomer() {
  const valid = await customerFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  customerSubmitting.value = true
  try {
    await projectApi.updateCustomer(editingCustomerId.value ?? '', {
      customer: customerForm.customer.trim(),
      customerContact: customerForm.customerContact.trim(),
      customerPhone: customerForm.customerPhone.trim(),
      customerAddress: customerForm.customerAddress.trim(),
    })
    customerDialogVisible.value = false
    ElMessage.success('客户资料已更新')
    await loadProjects()
  } catch {
    /* 请求异常已由请求层统一提示 */
  } finally {
    customerSubmitting.value = false
  }
}

function handleExport() {
  ElMessage.success(`已生成 ${filtered.value.length} 条项目导出任务`)
}

function statusMeta(status: ProjectStatus): StatusMeta {
  const meta: StatusMeta | undefined = PROJECT_STATUS_META[status]
  return meta || { label: status, tag: 'info' }
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">PROJECT LEDGER</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">维护项目编号、客户、负责人、进度与交付时间；支持搜索、筛选、增删改与导出入口。</p>
        <div class="hero-meta">
          <span>全部 {{ stats.total }}</span>
          <span class="hero-divider"></span>
          <span>开发 / 测试 {{ stats.development }}</span>
          <span class="hero-divider"></span>
          <span>维护中 {{ stats.maintenance }}</span>
          <span class="hero-divider"></span>
          <span class="text-warn">延期 {{ stats.delayed }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button v-if="can('project:create')" type="primary" @click="openCreate">新增项目</el-button>
        <el-button plain @click="handleExport">导出</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索编号 / 名称 / 客户" clearable />
          <el-select v-model="statusFilter" placeholder="项目状态">
            <el-option label="全部状态" value="all" />
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-select v-model="ownerFilter" placeholder="负责人">
            <el-option label="全部负责人" value="all" />
            <el-option v-for="owner in userOptions" :key="owner.id" :label="owner.realName" :value="owner.realName" />
          </el-select>
          <el-select v-model="categoryFilter" placeholder="项目分类">
            <el-option label="全部分类" value="all" />
            <el-option v-for="category in PROJECT_CATEGORIES" :key="category" :label="category" :value="category" />
          </el-select>
          <el-button text @click="resetFilters">重置</el-button>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">TOTAL {{ filtered.length }}</span>
        </div>
      </div>

      <el-table v-loading="loading" :data="paged" empty-text="暂无项目数据">
        <el-table-column prop="code" label="项目编号" width="118">
          <template #default="{ row }">
            <span class="num text-accent">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column label="项目名称" min-width="190">
          <template #default="{ row }">
            <span class="cell-link" @click="router.push(`/projects/${row.id}`)">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="customer" label="客户名称" min-width="150" show-overflow-tooltip />
        <el-table-column prop="category" label="分类" width="106" />
        <el-table-column label="状态" width="96">
          <template #default="{ row }">
            <el-tag :type="statusMeta(row.status).tag" size="small" effect="plain">
              {{ statusMeta(row.status).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="owner" label="负责人" width="86" />
        <el-table-column label="进度" width="142">
          <template #default="{ row }">
            <div class="table-progress">
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: `${row.progress}%` }"></div>
              </div>
              <span class="num">{{ row.progress }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="预计交付" width="140">
          <template #default="{ row }">
            <div v-if="row.expectedDate" class="date-cell">
              <span class="num">{{ row.expectedDate }}</span>
              <span v-if="row.delayed" class="delay-flag">延期</span>
            </div>
            <span v-else class="text-muted">未设置</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="248" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="router.push(`/projects/${row.id}`)">查看</el-button>
              <el-button link type="primary" @click="openCustomer(row)">客户资料</el-button>
              <el-button v-if="can('project:update')" link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="can('project:delete')" link type="danger" @click="removeProject(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-foot">
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" />
      </div>
    </section>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="680px" append-to-body destroy-on-close>
      <div class="code-preview mono">项目编号 <b>{{ codePreview || '保存时自动生成' }}</b> · 系统自动生成</div>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="form-grid">
          <el-form-item label="项目名称" prop="name">
            <el-input v-model="form.name" placeholder="请输入项目名称" />
          </el-form-item>
          <el-form-item label="客户名称" prop="customer">
            <el-input v-model="form.customer" placeholder="请输入客户名称" />
          </el-form-item>
          <el-form-item label="项目分类">
            <el-select v-model="form.category" style="width: 100%">
              <el-option v-for="category in PROJECT_CATEGORIES" :key="category" :label="category" :value="category" />
            </el-select>
          </el-form-item>
          <el-form-item label="项目状态">
            <el-select v-model="form.status" style="width: 100%">
              <el-option
                v-for="item in statusOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="项目负责人" prop="owner">
            <el-select v-model="form.owner" filterable style="width: 100%">
              <el-option v-for="owner in userOptions" :key="owner.id" :label="owner.realName" :value="owner.realName" />
            </el-select>
          </el-form-item>
          <el-form-item label="项目成员">
            <el-select v-model="form.members" multiple filterable style="width: 100%" placeholder="可多选">
              <el-option v-for="member in userOptions" :key="member.id" :label="member.realName" :value="member.realName" />
            </el-select>
          </el-form-item>
          <el-form-item label="开始时间" prop="startDate">
            <el-date-picker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择开始时间"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="预计交付时间">
            <el-date-picker
              v-model="form.expectedDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="可留空"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="项目进度">
            <el-input-number
              v-model="form.progress"
              :min="0"
              :max="100"
              :step="5"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="禅道地址">
            <el-input v-model="form.zentaoUrl" placeholder="https://zentao.example.com/..." />
          </el-form-item>
          <el-form-item label="项目备注" class="span-2">
            <el-input v-model="form.remark" type="textarea" :rows="3" placeholder="补充交付范围、风险或依赖说明" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">保存</el-button>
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
  flex-wrap: nowrap;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}

.delay-flag {
  padding: 0 6px;
  font-size: 11px;
  line-height: 17px;
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.4);
  border-radius: 2px;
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

.code-preview {
  margin-bottom: 14px;
  padding: 9px 12px;
  font-size: 12px;
  color: var(--app-text-muted);
  background: rgba(34, 211, 238, 0.06);
  border: 1px dashed rgba(34, 211, 238, 0.24);
  border-radius: 4px;
}

.code-preview b {
  color: var(--app-accent);
  font-weight: 600;
}

@media (max-width: 640px) {
  .hero-actions {
    width: 100%;
  }

  .hero-actions .el-button {
    flex: 1;
  }
}
</style>

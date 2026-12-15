<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  PROJECT_OWNERS,
  RENEWAL_STATUS_META,
  RESOURCE_TYPE_META,
  daysUntil,
  formatMoney,
  projects,
  resources,
  shiftDate,
  todayText,
  type RenewalStatus,
  type ResourceItem,
  type ResourceType,
} from '@/mock/data'

const heroTitle = '项目资源'

const keyword = ref('')
const typeFilter = ref<'all' | ResourceType>('all')
const renewalFilter = ref<'all' | RenewalStatus>('all')
const expiryFilter = ref<'all' | 'soon' | 'expired'>('all')
const page = ref(1)
const pageSize = 8

const typeOptions = Object.entries(RESOURCE_TYPE_META).map(([value, meta]) => ({
  value: value as ResourceType,
  label: meta.label,
}))
const renewalOptions = Object.entries(RENEWAL_STATUS_META).map(([value, meta]) => ({
  value: value as RenewalStatus,
  label: meta.label,
}))
const projectNames = computed(() => projects.map((item) => item.name))

const summary = computed(() => {
  const soon = resources.filter((item) => {
    const days = daysUntil(item.expireDate)
    return days !== null && days >= 0 && days <= 30
  }).length
  const expired = resources.filter((item) => {
    const days = daysUntil(item.expireDate)
    return days !== null && days < 0
  }).length
  const pending = resources.filter((item) => item.renewalStatus === 'pending').length
  return { total: resources.length, soon, expired, pending }
})

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return resources.filter((item) => {
    if (text) {
      const hit = [item.name, item.projectName, item.vendor, item.owner].some((field) =>
        field.toLowerCase().includes(text),
      )
      if (!hit) {
        return false
      }
    }
    if (typeFilter.value !== 'all' && item.type !== typeFilter.value) {
      return false
    }
    if (renewalFilter.value !== 'all' && item.renewalStatus !== renewalFilter.value) {
      return false
    }
    const days = daysUntil(item.expireDate)
    if (expiryFilter.value === 'soon' && !(days !== null && days >= 0 && days <= 30)) {
      return false
    }
    if (expiryFilter.value === 'expired' && !(days !== null && days < 0)) {
      return false
    }
    return true
  })
})

const paged = computed(() => {
  const start = (page.value - 1) * pageSize
  return filtered.value.slice(start, start + pageSize)
})

watch([keyword, typeFilter, renewalFilter, expiryFilter], () => {
  page.value = 1
})

function expiryHint(date: string) {
  const days = daysUntil(date)
  if (days === null) {
    return { text: '未设置', danger: false, warn: false }
  }
  if (days < 0) {
    return { text: `已过期 ${Math.abs(days)} 天`, danger: true, warn: false }
  }
  if (days === 0) {
    return { text: '今天到期', danger: true, warn: false }
  }
  return { text: `${days} 天后到期`, danger: false, warn: days <= 30 }
}

function resourceTypeMeta(type: ResourceType) {
  return RESOURCE_TYPE_META[type]
}

function renewalMeta(status: RenewalStatus) {
  return RENEWAL_STATUS_META[status]
}

/* ---------------- 新增 / 编辑 ---------------- */

interface ResourceForm {
  name: string
  type: ResourceType
  projectName: string
  vendor: string
  purchaseDate: string
  expireDate: string
  price: number
  owner: string
  renewalStatus: RenewalStatus
  remark: string
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()

const form = reactive<ResourceForm>({
  name: '',
  type: 'server',
  projectName: projectNames.value[0] ?? '',
  vendor: '',
  purchaseDate: todayText(),
  expireDate: shiftDate(365),
  price: 0,
  owner: PROJECT_OWNERS[0],
  renewalStatus: 'pending',
  remark: '',
})

const rules: FormRules<ResourceForm> = {
  name: [{ required: true, message: '请输入资源名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择资源类型', trigger: 'change' }],
  projectName: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
  expireDate: [{ required: true, message: '请选择到期日期', trigger: 'change' }],
  owner: [{ required: true, message: '请选择资源负责人', trigger: 'change' }],
}

const dialogTitle = computed(() => (editingId.value ? '编辑资源' : '新增资源'))

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    name: '',
    type: 'server' as ResourceType,
    projectName: projectNames.value[0] ?? '',
    vendor: '',
    purchaseDate: todayText(),
    expireDate: shiftDate(365),
    price: 0,
    owner: PROJECT_OWNERS[0],
    renewalStatus: 'pending' as RenewalStatus,
    remark: '',
  })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

function openEdit(row: ResourceItem) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name,
    type: row.type,
    projectName: row.projectName,
    vendor: row.vendor,
    purchaseDate: row.purchaseDate,
    expireDate: row.expireDate,
    price: row.price,
    owner: row.owner,
    renewalStatus: row.renewalStatus,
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

  if (editingId.value) {
    const target = resources.find((item) => item.id === editingId.value)
    if (target) {
      Object.assign(target, form)
    }
    ElMessage.success('资源已更新（示例数据）')
  } else {
    const id = resources.reduce((max, item) => Math.max(max, item.id), 0) + 1
    resources.unshift({ id, ...form })
    page.value = 1
    ElMessage.success('资源已创建（示例数据）')
  }
  dialogVisible.value = false
}

async function renewResource(row: ResourceItem) {
  try {
    await ElMessageBox.confirm(
      `确认将「${row.name}」标记为已续费？到期日期将顺延一年（示例数据）。`,
      '资源续费',
      { type: 'info', confirmButtonText: '确认续费', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  const from = daysUntil(row.expireDate)
  const base = from !== null && from < 0 ? new Date() : new Date(`${row.expireDate}T00:00:00`)
  base.setFullYear(base.getFullYear() + 1)
  row.expireDate = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate(),
  ).padStart(2, '0')}`
  row.renewalStatus = 'renewed'
  ElMessage.success('资源已续费，到期日期已更新（示例数据）')
}

async function removeResource(row: ResourceItem) {
  try {
    await ElMessageBox.confirm(`确认删除资源「${row.name}」？`, '删除资源', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  const index = resources.findIndex((item) => item.id === row.id)
  if (index >= 0) {
    resources.splice(index, 1)
  }
  ElMessage.success('资源已删除（示例数据）')
}

function resetFilters() {
  keyword.value = ''
  typeFilter.value = 'all'
  renewalFilter.value = 'all'
  expiryFilter.value = 'all'
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">RESOURCE LEDGER · 示例数据</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          管理服务器、域名、数据库、OSS、安防服务与 SSL 证书等资源，跟踪到期时间与续费状态。备注禁止存放明文密码或 Secret。
        </p>
        <div class="hero-meta">
          <span>资源总数 {{ summary.total }}</span>
          <span class="hero-divider"></span>
          <span class="text-warn">30 天内到期 {{ summary.soon }}</span>
          <span class="hero-divider"></span>
          <span class="text-danger">已过期 {{ summary.expired }}</span>
          <span class="hero-divider"></span>
          <span>待续费 {{ summary.pending }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button type="primary" @click="openCreate">新增资源</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索资源 / 项目 / 服务商" clearable />
          <el-select v-model="typeFilter" placeholder="资源类型">
            <el-option label="全部类型" value="all" />
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-select v-model="renewalFilter" placeholder="续费状态">
            <el-option label="全部续费状态" value="all" />
            <el-option v-for="item in renewalOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-select v-model="expiryFilter" placeholder="到期筛选">
            <el-option label="全部到期状态" value="all" />
            <el-option label="30 天内到期" value="soon" />
            <el-option label="已过期" value="expired" />
          </el-select>
          <el-button text @click="resetFilters">重置</el-button>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">TOTAL {{ filtered.length }}</span>
        </div>
      </div>

      <el-table :data="paged" empty-text="暂无资源数据">
        <el-table-column label="资源名称" min-width="180">
          <template #default="{ row }">
            <div class="text-strong">{{ row.name }}</div>
            <div class="sub-line">{{ row.vendor }}</div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="108">
          <template #default="{ row }">
            <el-tag :type="resourceTypeMeta(row.type).tag" size="small" effect="plain">
              {{ resourceTypeMeta(row.type).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="projectName" label="所属项目" min-width="180" show-overflow-tooltip />
        <el-table-column label="购买日期" width="112">
          <template #default="{ row }"><span class="num">{{ row.purchaseDate }}</span></template>
        </el-table-column>
        <el-table-column label="到期日期" width="196">
          <template #default="{ row }">
            <div class="date-cell">
              <span class="num">{{ row.expireDate }}</span>
              <span
                class="expiry-chip"
                :class="{ danger: expiryHint(row.expireDate).danger, warn: expiryHint(row.expireDate).warn }"
              >
                {{ expiryHint(row.expireDate).text }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="续费价格" width="120">
          <template #default="{ row }"><span class="num">{{ formatMoney(row.price) }}</span></template>
        </el-table-column>
        <el-table-column prop="owner" label="负责人" width="86" />
        <el-table-column label="续费状态" width="104">
          <template #default="{ row }">
            <el-tag :type="renewalMeta(row.renewalStatus).tag" size="small" effect="plain">
              {{ renewalMeta(row.renewalStatus).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="176" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.renewalStatus !== 'stopped'" link type="primary" @click="renewResource(row)">
              续费
            </el-button>
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="removeResource(row)">删除</el-button>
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="680px" append-to-body destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="form-grid">
          <el-form-item label="资源名称" prop="name">
            <el-input v-model="form.name" placeholder="例如：园区生产服务器 A" />
          </el-form-item>
          <el-form-item label="资源类型" prop="type">
            <el-select v-model="form.type" style="width: 100%">
              <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="所属项目" prop="projectName">
            <el-select v-model="form.projectName" filterable style="width: 100%">
              <el-option v-for="name in projectNames" :key="name" :label="name" :value="name" />
            </el-select>
          </el-form-item>
          <el-form-item label="服务商">
            <el-input v-model="form.vendor" placeholder="例如：阿里云 / 腾讯云" />
          </el-form-item>
          <el-form-item label="购买日期">
            <el-date-picker
              v-model="form.purchaseDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="到期日期" prop="expireDate">
            <el-date-picker
              v-model="form.expireDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="续费价格">
            <el-input-number
              v-model="form.price"
              :min="0"
              :step="100"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="资源负责人" prop="owner">
            <el-select v-model="form.owner" style="width: 100%">
              <el-option v-for="owner in PROJECT_OWNERS" :key="owner" :label="owner" :value="owner" />
            </el-select>
          </el-form-item>
          <el-form-item label="续费状态">
            <el-select v-model="form.renewalStatus" style="width: 100%">
              <el-option
                v-for="item in renewalOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="备注" class="span-2">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              placeholder="请勿填写明文密码、密钥或完整 Token"
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">保存</el-button>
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
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.expiry-chip {
  padding: 0 6px;
  font-size: 11px;
  line-height: 17px;
  color: var(--app-text-muted);
  background: var(--app-surface-2);
  border: 1px solid var(--app-line);
  border-radius: 2px;
}

.expiry-chip.warn {
  color: var(--app-warn-text);
  background: rgba(245, 165, 36, 0.1);
  border-color: rgba(245, 165, 36, 0.34);
}

.expiry-chip.danger {
  color: var(--app-danger-text);
  background: rgba(248, 113, 113, 0.1);
  border-color: rgba(248, 113, 113, 0.4);
}

@media (max-width: 640px) {
  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }
}
</style>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { tokenApi } from '@/api/tokens'
import { roleApi } from '@/api/roles'
import { projectApi } from '@/api/projects'
import { useUserStore } from '@/stores/user'
import { usePermission } from '@/composables/usePermission'
import {
  TOKEN_STATUS_META,
  type McpTokenItem,
  type Project,
  type TokenStatus,
} from '@/types/domain'

const heroTitle = 'MCP Token'

const userStore = useUserStore()
const { can } = usePermission()

const keyword = ref('')
const statusFilter = ref<'all' | TokenStatus>('all')

const tokens = ref<McpTokenItem[]>([])
const permissionOptions = ref<{ value: string; label: string }[]>([])
const projectOptions = ref<Project[]>([])
const loading = ref(false)

const summary = computed(() => ({
  active: tokens.value.filter((item) => item.status === 'active').length,
  expired: tokens.value.filter((item) => item.status === 'expired').length,
  revoked: tokens.value.filter((item) => item.status === 'revoked').length,
}))

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return tokens.value.filter((item) => {
    if (text && ![item.name, item.prefix, item.projectScope].some((field) => (field ?? '').toLowerCase().includes(text))) {
      return false
    }
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) {
      return false
    }
    return true
  })
})

function scopeLabel(value: string) {
  return permissionOptions.value.find((item) => item.value === value)?.label ?? value
}

function tokenStatusMeta(status: TokenStatus) {
  return TOKEN_STATUS_META[status]
}

async function loadTokens() {
  loading.value = true
  try {
    const { data } = await tokenApi.list()
    tokens.value = data ?? []
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

async function loadPermissionOptions() {
  try {
    const { data } = await roleApi.permissionOptions()
    const owned = new Set(userStore.currentUser?.permissions ?? [])
    permissionOptions.value = (data ?? [])
      .flatMap((group) => group.items.map((item) => ({ value: item.value, label: item.label })))
      // Token 权限不能超过当前账号自身权限，避免提交后被后端拒绝
      .filter((item) => userStore.isSuperAdmin || owned.has(item.value))
  } catch {
    // 请求层已统一提示
  }
}

async function loadProjects() {
  if (!can('project:read')) {
    projectOptions.value = []
    return
  }
  try {
    const { data } = await projectApi.list({ pageSize: 200 })
    projectOptions.value = data.list ?? []
  } catch {
    // 请求层已统一提示
  }
}

/* ---------------- 创建 Token ---------------- */

interface TokenForm {
  name: string
  validity: number
  scopes: string[]
  scopeType: 'all' | 'owned' | 'specified'
  projectIds: string[]
}

const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<TokenForm>({
  name: '',
  validity: 90,
  scopes: [],
  scopeType: 'all',
  projectIds: [],
})

const rules: FormRules<TokenForm> = {
  name: [{ required: true, message: '请输入 Token 名称', trigger: 'blur' }],
}

const allScopeSelected = computed(
  () => permissionOptions.value.length > 0 && form.scopes.length === permissionOptions.value.length,
)

function toggleAllScopes() {
  form.scopes = allScopeSelected.value ? [] : permissionOptions.value.map((item) => item.value)
}

function openCreate() {
  Object.assign(form, {
    name: '',
    validity: 90,
    scopes: [],
    scopeType: 'all' as 'all' | 'owned' | 'specified',
    projectIds: [],
  })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

async function submitToken() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }
  if (!form.scopes.length) {
    ElMessage.warning('请至少选择一项授权权限')
    return
  }
  if (form.scopeType === 'specified' && !form.projectIds.length) {
    ElMessage.warning('请选择 Token 可访问的项目')
    return
  }

  try {
    const { data } = await tokenApi.create({
      name: form.name,
      expiresInDays: form.validity,
      scopes: form.scopes,
      scopeType: form.scopeType,
      projectIds: form.scopeType === 'specified' ? form.projectIds : undefined,
    })
    dialogVisible.value = false
    await loadTokens()
    ElMessageBox.alert(
      `完整 Token：${data.token}（该 Token 仅显示一次，关闭后无法再次查看，请立即复制保存）`,
      'Token 创建成功',
      { confirmButtonText: '我已复制', type: 'warning' },
    )
    ElMessage.success('Token 已创建')
  } catch {
    // 请求层已统一提示
  }
}

async function revokeToken(row: McpTokenItem) {
  try {
    await ElMessageBox.confirm(`确认撤销「${row.name}」？撤销后使用该 Token 的调用将立即失败。`, '撤销 Token', {
      type: 'warning',
      confirmButtonText: '撤销',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await tokenApi.revoke(row.id)
    ElMessage.success('Token 已撤销')
    await loadTokens()
  } catch {
    // 请求层已统一提示
  }
}

onMounted(() => {
  void Promise.all([loadTokens(), loadPermissionOptions(), loadProjects()])
})
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">MCP ACCESS</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          为共享 MCP 服务创建个人 Token，设置有效期、授权权限与项目范围。完整 Token 仅在创建成功时展示一次，服务端仅保存哈希。
        </p>
        <div class="hero-meta">
          <span class="text-success">有效 {{ summary.active }}</span>
          <span class="hero-divider"></span>
          <span>已过期 {{ summary.expired }}</span>
          <span class="hero-divider"></span>
          <span class="text-danger">已撤销 {{ summary.revoked }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button v-if="can('system:token')" type="primary" @click="openCreate">创建 Token</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索名称 / 前缀 / 项目范围" clearable />
          <el-select v-model="statusFilter" placeholder="Token 状态">
            <el-option label="全部状态" value="all" />
            <el-option label="有效" value="active" />
            <el-option label="已过期" value="expired" />
            <el-option label="已撤销" value="revoked" />
          </el-select>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">TOTAL {{ filtered.length }}</span>
        </div>
      </div>

      <el-table v-loading="loading" :data="filtered" empty-text="暂无 Token">
        <el-table-column prop="name" label="名称" min-width="140">
          <template #default="{ row }"><span class="text-strong">{{ row.name }}</span></template>
        </el-table-column>
        <el-table-column label="Token 前缀" width="190">
          <template #default="{ row }"><span class="num text-accent">{{ row.prefix }}</span></template>
        </el-table-column>
        <el-table-column label="授权权限" min-width="220">
          <template #default="{ row }">
            <div class="scope-list">
              <el-tag v-for="scope in row.scopes.slice(0, 2)" :key="scope" size="small" effect="plain">
                {{ scopeLabel(scope) }}
              </el-tag>
              <span v-if="row.scopes.length > 2" class="scope-more mono">+{{ row.scopes.length - 2 }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="projectScope" label="项目范围" min-width="150" show-overflow-tooltip />
        <el-table-column label="创建时间" width="112">
          <template #default="{ row }"><span class="num">{{ row.createdAt }}</span></template>
        </el-table-column>
        <el-table-column label="有效期至" width="112">
          <template #default="{ row }">
            <span class="num" :class="{ 'text-muted': !row.expireAt }">{{ row.expireAt || '永久有效' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="最后使用" width="150">
          <template #default="{ row }"><span class="num sub-line">{{ row.lastUsedAt }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="96">
          <template #default="{ row }">
            <el-tag :type="tokenStatusMeta(row.status).tag" size="small" effect="plain">
              {{ tokenStatusMeta(row.status).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'active' && can('system:token')" link type="danger" @click="revokeToken(row)">撤销</el-button>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
      </el-table>

      <div class="token-note">
        <el-icon><Lock /></el-icon>
        <p>
          安全说明：Token 完整值不在页面与日志中留存；调用时服务端会校验账号状态、用户权限、Token 权限与数据范围。账号禁用后 Token 立即失效。
        </p>
      </div>
    </section>

    <el-dialog v-model="dialogVisible" title="创建 MCP Token" width="620px" append-to-body destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="form-grid">
          <el-form-item label="Token 名称" prop="name">
            <el-input v-model="form.name" placeholder="例如：Claude Desktop" />
          </el-form-item>
          <el-form-item label="有效期">
            <el-select v-model="form.validity" style="width: 100%">
              <el-option label="7 天" :value="7" />
              <el-option label="30 天" :value="30" />
              <el-option label="90 天" :value="90" />
              <el-option label="365 天" :value="365" />
              <el-option label="永久有效" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item label="项目数据范围" class="span-2">
            <el-select v-model="form.scopeType" style="width: 100%">
              <el-option label="全部项目" value="all" />
              <el-option label="负责或参与的项目" value="owned" />
              <el-option label="指定项目" value="specified" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="form.scopeType === 'specified'" label="选择项目" class="span-2">
            <el-select v-model="form.projectIds" multiple filterable style="width: 100%" placeholder="选择可访问的项目">
              <el-option v-for="item in projectOptions" :key="item.id" :label="item.name" :value="item.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="授权权限" class="span-2">
            <div class="scope-toolbar">
              <span class="scope-count mono">已选 {{ form.scopes.length }} / {{ permissionOptions.length }}</span>
              <el-button link type="primary" size="small" @click="toggleAllScopes">
                {{ allScopeSelected ? '取消全选' : '全选' }}
              </el-button>
            </div>
            <el-checkbox-group v-model="form.scopes" class="scope-group">
              <el-checkbox v-for="item in permissionOptions" :key="item.value" :value="item.value">
                {{ item.label }}
                <span class="perm-code mono">{{ item.value }}</span>
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitToken">创建 Token</el-button>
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
}

.scope-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 4px;
}

.scope-count {
  font-size: 12px;
  color: var(--app-text-muted);
}

.scope-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.scope-more {
  font-size: 11px;
  color: var(--app-text-muted);
}

.sub-line {
  font-size: 12px;
  color: var(--app-text-muted);
}

.token-note {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-top: 16px;
  padding: 12px 14px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-muted);
  background: var(--app-surface-1);
  border: 1px dashed var(--app-line);
  border-radius: 4px;
}

.token-note .el-icon {
  flex: 0 0 auto;
  margin-top: 3px;
  font-size: 14px;
  color: var(--app-accent);
}

.token-note p {
  margin: 0;
}

.scope-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 12px;
  width: 100%;
}

.perm-code {
  margin-left: 6px;
  font-size: 10px;
  color: var(--app-text-muted);
}

@media (max-width: 640px) {
  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }

  .scope-group {
    grid-template-columns: 1fr;
  }
}
</style>

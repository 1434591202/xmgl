<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { userApi, type UserPayload } from '@/api/users'
import { roleApi } from '@/api/roles'
import type { DepartmentItem, RoleItem, UserItem, UserStatus } from '@/types/domain'

const heroTitle = '用户管理'

const keyword = ref('')
const statusFilter = ref<'all' | UserStatus>('all')
const roleFilter = ref('all')

const users = ref<UserItem[]>([])
const roles = ref<RoleItem[]>([])
const departments = ref<DepartmentItem[]>([])
const loading = ref(false)

const summary = computed(() => ({
  total: users.value.length,
  active: users.value.filter((item) => item.status === 'active').length,
  disabled: users.value.filter((item) => item.status === 'disabled').length,
}))

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return users.value.filter((item) => {
    if (text) {
      const hit = [item.username, item.realName, item.department, item.phone].some((field) =>
        (field ?? '').toLowerCase().includes(text),
      )
      if (!hit) {
        return false
      }
    }
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) {
      return false
    }
    if (roleFilter.value !== 'all' && !item.roleIds.includes(roleFilter.value)) {
      return false
    }
    return true
  })
})

async function loadUsers() {
  loading.value = true
  try {
    const { data } = await userApi.list({ page: 1, pageSize: 200 })
    users.value = data.list ?? []
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

async function loadRoles() {
  try {
    const { data } = await roleApi.list()
    roles.value = data ?? []
  } catch {
    // 请求层已统一提示
  }
}

async function loadDepartments() {
  try {
    const { data } = await userApi.departments()
    departments.value = data ?? []
  } catch {
    // 请求层已统一提示
  }
}

/* ---------------- 新增 / 编辑 ---------------- */

interface UserForm {
  username: string
  realName: string
  roleIds: string[]
  departmentId: string
  phone: string
  email: string
  password: string
}

const dialogVisible = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref<FormInstance>()

const form = reactive<UserForm>({
  username: '',
  realName: '',
  roleIds: [],
  departmentId: '',
  phone: '',
  email: '',
  password: '',
})

const rules = computed<FormRules<UserForm>>(() => ({
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  roleIds: [{ required: true, type: 'array', min: 1, message: '请选择角色', trigger: 'change' }],
  password: editingId.value
    ? []
    : [{ required: true, min: 6, message: '初始密码至少 6 位', trigger: 'blur' }],
}))

const dialogTitle = computed(() => (editingId.value ? '编辑用户' : '新增用户'))

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    username: '',
    realName: '',
    roleIds: [],
    departmentId: '',
    phone: '',
    email: '',
    password: '',
  })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

function openEdit(row: UserItem) {
  editingId.value = row.id
  Object.assign(form, {
    username: row.username,
    realName: row.realName,
    roleIds: [...row.roleIds],
    departmentId: row.departmentId ?? '',
    phone: row.phone,
    email: row.email,
    password: '',
  })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

async function submitForm() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  try {
    if (editingId.value) {
      const payload: UserPayload = {
        realName: form.realName,
        roleIds: form.roleIds,
        departmentId: form.departmentId,
        phone: form.phone,
        email: form.email,
      }
      await userApi.update(editingId.value, payload)
      ElMessage.success('用户信息已更新')
    } else {
      const payload: UserPayload = {
        username: form.username,
        password: form.password,
        realName: form.realName,
        roleIds: form.roleIds,
        departmentId: form.departmentId,
        phone: form.phone,
        email: form.email,
      }
      await userApi.create(payload)
      ElMessage.success('用户已创建')
    }
    dialogVisible.value = false
    await loadUsers()
  } catch {
    // 请求层已统一提示
  }
}

async function toggleStatus(row: UserItem) {
  const disabling = row.status === 'active'
  try {
    await ElMessageBox.confirm(
      disabling
        ? `禁用后「${row.realName}」将无法登录，其 MCP Token 会立即失效。确认禁用？`
        : `确认恢复「${row.realName}」的账号？`,
      disabling ? '禁用账号' : '恢复账号',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  try {
    await userApi.setStatus(row.id, disabling ? 'disabled' : 'active')
    ElMessage.success(disabling ? '账号已禁用，MCP Token 已同步失效' : '账号已恢复')
    await loadUsers()
  } catch {
    // 请求层已统一提示
  }
}

async function resetPassword(row: UserItem) {
  try {
    await ElMessageBox.confirm(`确认重置「${row.realName}」的登录密码？`, '重置密码', {
      type: 'warning',
      confirmButtonText: '重置',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    const { data } = await userApi.resetPassword(row.id)
    ElMessageBox.alert(`临时密码：${data.password}。请提示用户首次登录后立即修改。`, '密码已重置', {
      confirmButtonText: '知道了',
    })
    ElMessage.success('密码已重置')
  } catch {
    // 请求层已统一提示
  }
}

onMounted(() => {
  void Promise.all([loadUsers(), loadRoles(), loadDepartments()])
})
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">USER MANAGEMENT</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">维护内部账号、角色与联系方式。禁用账号后禁止登录，并使其 MCP Token 立即失效。</p>
        <div class="hero-meta">
          <span>用户总数 {{ summary.total }}</span>
          <span class="hero-divider"></span>
          <span class="text-success">启用 {{ summary.active }}</span>
          <span class="hero-divider"></span>
          <span class="text-danger">禁用 {{ summary.disabled }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button type="primary" @click="openCreate">新增用户</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索账号 / 姓名 / 部门" clearable />
          <el-select v-model="roleFilter" placeholder="角色">
            <el-option label="全部角色" value="all" />
            <el-option v-for="role in roles" :key="role.id" :label="role.name" :value="role.id" />
          </el-select>
          <el-select v-model="statusFilter" placeholder="账号状态">
            <el-option label="全部状态" value="all" />
            <el-option label="启用" value="active" />
            <el-option label="禁用" value="disabled" />
          </el-select>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">TOTAL {{ filtered.length }}</span>
        </div>
      </div>

      <el-table v-loading="loading" :data="filtered" empty-text="暂无用户数据">
        <el-table-column label="用户" min-width="180">
          <template #default="{ row }">
            <div class="user-cell">
              <span class="user-avatar">{{ row.realName.slice(0, 1) }}</span>
              <div>
                <div class="text-strong">{{ row.realName }}</div>
                <div class="sub-line mono">{{ row.username }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="角色" width="126">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" type="primary">{{ row.roleName }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="department" label="部门" width="130" />
        <el-table-column label="联系方式" min-width="190">
          <template #default="{ row }">
            <div class="num">{{ row.phone }}</div>
            <div class="sub-line">{{ row.email }}</div>
          </template>
        </el-table-column>
        <el-table-column label="账号状态" width="100">
          <template #default="{ row }">
            <span class="status-chip" :class="row.status === 'active' ? 'ok' : 'off'">
              <span class="status-dot"></span>
              {{ row.status === 'active' ? '启用' : '禁用' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" width="150">
          <template #default="{ row }"><span class="num sub-line">{{ row.lastLogin }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="primary" @click="resetPassword(row)">重置密码</el-button>
            <el-button
              link
              :type="row.status === 'active' ? 'danger' : 'success'"
              :disabled="row.username === 'admin' && row.status === 'active'"
              @click="toggleStatus(row)"
            >
              {{ row.status === 'active' ? '禁用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600px" append-to-body destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="form-grid">
          <el-form-item label="账号" prop="username">
            <el-input v-model="form.username" :disabled="Boolean(editingId)" placeholder="登录账号" />
          </el-form-item>
          <el-form-item label="姓名" prop="realName">
            <el-input v-model="form.realName" placeholder="真实姓名" />
          </el-form-item>
          <el-form-item label="角色" prop="roleIds">
            <el-select v-model="form.roleIds" multiple style="width: 100%">
              <el-option v-for="role in roles" :key="role.id" :label="role.name" :value="role.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="部门">
            <el-select v-model="form.departmentId" clearable style="width: 100%" placeholder="选择部门">
              <el-option v-for="item in departments" :key="item.id" :label="item.name" :value="item.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="手机号">
            <el-input v-model="form.phone" placeholder="手机号" />
          </el-form-item>
          <el-form-item label="邮箱">
            <el-input v-model="form.email" placeholder="name@projectos.local" />
          </el-form-item>
          <el-form-item v-if="!editingId" label="初始密码" prop="password" class="span-2">
            <el-input v-model="form.password" type="password" show-password placeholder="创建后请提示用户修改" />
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
}

.user-cell {
  display: flex;
  gap: 10px;
  align-items: center;
}

.user-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 13px;
  font-weight: 600;
  color: var(--app-accent);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.32);
  border-radius: 50%;
}

.sub-line {
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-text-muted);
}

.status-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-chip.ok {
  color: var(--app-success-text);
}

.status-chip.ok .status-dot {
  background: #34d399;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.8);
}

.status-chip.off {
  color: var(--app-danger-text);
}

.status-chip.off .status-dot {
  background: #f87171;
  box-shadow: 0 0 8px rgba(248, 113, 113, 0.7);
}

@media (max-width: 640px) {
  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }
}
</style>

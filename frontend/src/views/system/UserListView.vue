<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { roles, users, type UserItem, type UserStatus } from '@/mock/data'

const heroTitle = '用户管理'

const keyword = ref('')
const statusFilter = ref<'all' | UserStatus>('all')
const roleFilter = ref('all')

const roleNames = computed(() => roles.map((item) => item.name))

const summary = computed(() => ({
  total: users.length,
  active: users.filter((item) => item.status === 'active').length,
  disabled: users.filter((item) => item.status === 'disabled').length,
}))

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return users.filter((item) => {
    if (text) {
      const hit = [item.username, item.realName, item.department, item.phone].some((field) =>
        field.toLowerCase().includes(text),
      )
      if (!hit) {
        return false
      }
    }
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) {
      return false
    }
    if (roleFilter.value !== 'all' && item.roleName !== roleFilter.value) {
      return false
    }
    return true
  })
})

/* ---------------- 新增 / 编辑 ---------------- */

interface UserForm {
  username: string
  realName: string
  roleName: string
  department: string
  phone: string
  email: string
  password: string
}

const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()

const form = reactive<UserForm>({
  username: '',
  realName: '',
  roleName: roleNames.value[0] ?? '',
  department: '',
  phone: '',
  email: '',
  password: '',
})

const rules = computed<FormRules<UserForm>>(() => ({
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  roleName: [{ required: true, message: '请选择角色', trigger: 'change' }],
  password: editingId.value
    ? []
    : [{ required: true, message: '请设置初始密码', trigger: 'blur' }],
}))

const dialogTitle = computed(() => (editingId.value ? '编辑用户' : '新增用户'))

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    username: '',
    realName: '',
    roleName: roleNames.value[0] ?? '',
    department: '',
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
    roleName: row.roleName,
    department: row.department,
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

  if (editingId.value) {
    const target = users.find((item) => item.id === editingId.value)
    if (target) {
      Object.assign(target, {
        realName: form.realName,
        roleName: form.roleName,
        department: form.department,
        phone: form.phone,
        email: form.email,
      })
    }
    ElMessage.success('用户信息已更新（示例数据）')
  } else {
    if (users.some((item) => item.username === form.username)) {
      ElMessage.warning('该账号已存在')
      return
    }
    const id = users.reduce((max, item) => Math.max(max, item.id), 0) + 1
    users.unshift({
      id,
      username: form.username,
      realName: form.realName,
      roleName: form.roleName,
      department: form.department || '未分配',
      phone: form.phone,
      email: form.email,
      status: 'active',
      lastLogin: '尚未登录',
    })
    ElMessage.success('用户已创建（示例数据）')
  }
  dialogVisible.value = false
}

async function toggleStatus(row: UserItem) {
  if (row.username === 'admin') {
    ElMessage.warning('内置管理员账号不可禁用')
    return
  }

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

  row.status = disabling ? 'disabled' : 'active'
  ElMessage.success(disabling ? '账号已禁用，MCP Token 已同步失效（示例）' : '账号已恢复（示例）')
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
  const temp = `Pos@${Math.floor(100000 + Math.random() * 900000)}`
  ElMessageBox.alert(`临时密码：${temp}。请提示用户首次登录后立即修改。`, '密码已重置', {
    confirmButtonText: '知道了',
  })
  ElMessage.success('密码已重置（示例数据）')
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">USER MANAGEMENT · 示例数据</p>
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
            <el-option v-for="name in roleNames" :key="name" :label="name" :value="name" />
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

      <el-table :data="filtered" empty-text="暂无用户数据">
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
            <el-button link :type="row.status === 'active' ? 'danger' : 'success'" @click="toggleStatus(row)">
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
          <el-form-item label="角色" prop="roleName">
            <el-select v-model="form.roleName" style="width: 100%">
              <el-option v-for="name in roleNames" :key="name" :label="name" :value="name" />
            </el-select>
          </el-form-item>
          <el-form-item label="部门">
            <el-input v-model="form.department" placeholder="例如：交付一部" />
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

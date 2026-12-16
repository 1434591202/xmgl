<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { roleApi, type RolePayload } from '@/api/roles'
import { usePermission } from '@/composables/usePermission'
import { useUserStore } from '@/stores/user'
import {
  DATA_SCOPE_META,
  type DataScope,
  type PermissionGroup,
  type RoleItem,
} from '@/types/domain'

const heroTitle = '角色与权限'

const { can } = usePermission()
const userStore = useUserStore()

/** 超级管理员角色只允许超级管理员维护，且不可删除 */
function isSuperAdminRole(code?: string) {
  return code === 'super_admin'
}
const roles = ref<RoleItem[]>([])
const permissionGroups = ref<PermissionGroup[]>([])
const loading = ref(false)
const selectedId = ref('')

const emptyRole: RoleItem = {
  id: '',
  name: '',
  code: '',
  description: '',
  dataScope: 'self',
  memberCount: 0,
  builtin: false,
  permissions: [],
}

const selected = computed<RoleItem>(
  () => roles.value.find((item) => item.id === selectedId.value) ?? emptyRole,
)

const dataScopeOptions = Object.entries(DATA_SCOPE_META).map(([value, label]) => ({
  value: value as DataScope,
  label,
}))

const allPermissions = computed(() =>
  permissionGroups.value.flatMap((group) => group.items.map((item) => item.value)),
)

const summary = computed(() => ({
  total: roles.value.length,
  builtin: roles.value.filter((item) => item.builtin).length,
  permissions: allPermissions.value.length,
  members: roles.value.reduce((sum, item) => sum + item.memberCount, 0),
}))

const draft = reactive({
  name: '',
  description: '',
  dataScope: 'self' as DataScope,
  permissions: [] as string[],
})

watch(
  selected,
  (role) => {
    draft.name = role.name
    draft.description = role.description
    draft.dataScope = role.dataScope
    draft.permissions = [...role.permissions]
  },
  { immediate: true },
)

function isGroupChecked(group: PermissionGroup) {
  return group.items.every((item) => draft.permissions.includes(item.value))
}

function toggleGroup(group: PermissionGroup, checked: boolean | string | number) {
  const current = new Set(draft.permissions)
  group.items.forEach((item) => {
    if (checked) {
      current.add(item.value)
    } else {
      current.delete(item.value)
    }
  })
  draft.permissions = allPermissions.value.filter((value) => current.has(value))
}

async function loadRoles() {
  loading.value = true
  try {
    const { data } = await roleApi.list()
    roles.value = data ?? []
    if (!roles.value.some((item) => item.id === selectedId.value)) {
      selectedId.value = roles.value[0]?.id ?? ''
    }
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

async function loadPermissionGroups() {
  try {
    const { data } = await roleApi.permissionGroups()
    permissionGroups.value = data ?? []
  } catch {
    // 请求层已统一提示
  }
}

async function saveRole() {
  const role = selected.value
  if (!role.id) {
    return
  }
  if (!draft.name.trim()) {
    ElMessage.warning('角色名称不能为空')
    return
  }

  try {
    const payload: Partial<RolePayload> = {}
    if (draft.name !== role.name) {
      payload.name = draft.name
    }
    if (draft.description !== role.description) {
      payload.description = draft.description
    }
    if (draft.dataScope !== role.dataScope) {
      payload.dataScope = draft.dataScope
    }
    if (Object.keys(payload).length) {
      await roleApi.update(role.id, payload)
    }
    await roleApi.setPermissions(role.id, draft.permissions)
    ElMessage.success(`「${draft.name}」角色信息与权限已保存`)
    await loadRoles()
  } catch {
    // 请求层已统一提示
  }
}

/* ---------------- 新增角色 ---------------- */

interface RoleForm {
  name: string
  code: string
  description: string
  dataScope: DataScope
}

const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<RoleForm>({
  name: '',
  code: '',
  description: '',
  dataScope: 'self',
})

const rules: FormRules<RoleForm> = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入角色编码', trigger: 'blur' }],
}

function openCreate() {
  Object.assign(form, { name: '', code: '', description: '', dataScope: 'self' as DataScope })
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

async function submitRole() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  try {
    const { data } = await roleApi.create({
      name: form.name,
      code: form.code,
      description: form.description,
      dataScope: form.dataScope,
    })
    dialogVisible.value = false
    selectedId.value = data.id
    ElMessage.success('角色已创建')
    await loadRoles()
  } catch {
    // 请求层已统一提示
  }
}

async function removeRole() {
  const role = selected.value
  if (role.builtin) {
    ElMessage.warning('内置角色不可删除')
    return
  }
  if (roles.value.length <= 1) {
    ElMessage.warning('至少保留一个角色')
    return
  }
  try {
    await ElMessageBox.confirm(`确认删除角色「${role.name}」？`, '删除角色', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await roleApi.remove(role.id)
    ElMessage.success('角色已删除')
    selectedId.value = ''
    await loadRoles()
  } catch {
    // 请求层已统一提示
  }
}

onMounted(() => {
  void Promise.all([loadRoles(), loadPermissionGroups()])
})
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">ROLE &amp; PERMISSION</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          维护角色与权限点，配置菜单、功能与数据范围。后端接口与查询层会再次校验权限，界面隐藏不作为安全边界。
        </p>
        <div class="hero-meta">
          <span>角色 {{ summary.total }}</span>
          <span class="hero-divider"></span>
          <span>内置角色 {{ summary.builtin }}</span>
          <span class="hero-divider"></span>
          <span>权限点 {{ summary.permissions }}</span>
          <span class="hero-divider"></span>
          <span>成员 {{ summary.members }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button v-if="can('system:role')" type="primary" @click="openCreate">新增角色</el-button>
      </div>
    </section>

    <div v-loading="loading" class="role-layout">
      <section class="panel section-panel role-list-panel">
        <header class="panel-head">
          <span class="panel-title">角色列表</span>
          <span class="panel-tag mono">{{ roles.length }}</span>
        </header>
        <div class="role-list">
          <button
            v-for="role in roles"
            :key="role.id"
            type="button"
            class="role-item"
            :class="{ active: role.id === selected.id }"
            @click="selectedId = role.id"
          >
            <div class="role-item-head">
              <span class="role-name">{{ role.name }}</span>
              <span v-if="role.builtin" class="builtin-tag mono">内置</span>
            </div>
            <p class="role-code mono">{{ role.code }}</p>
            <div class="role-item-foot">
              <span>成员 {{ role.memberCount }}</span>
              <span>权限 {{ role.permissions.length }}</span>
            </div>
          </button>
        </div>
      </section>

      <section class="panel section-panel role-detail">
        <header class="panel-head">
          <span class="panel-title">角色详情</span>
          <div class="head-actions">
            <el-button
              v-if="!selected.builtin && can('system:role') && (userStore.isSuperAdmin || !isSuperAdminRole(selected.code))"
              link
              type="danger"
              @click="removeRole"
            >
              删除角色
            </el-button>
            <el-button
              v-if="can('system:role') && (userStore.isSuperAdmin || !isSuperAdminRole(selected.code))"
              type="primary"
              size="small"
              @click="saveRole"
            >
              保存权限
            </el-button>
          </div>
        </header>

        <el-form label-position="top" class="role-form">
          <div class="form-grid">
            <el-form-item label="角色名称">
              <el-input v-model="draft.name" />
            </el-form-item>
            <el-form-item label="角色编码">
              <el-input :model-value="selected.code" disabled />
            </el-form-item>
            <el-form-item label="数据范围">
              <el-select v-model="draft.dataScope" style="width: 100%">
                <el-option v-for="item in dataScopeOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="成员数量">
              <el-input :model-value="`${selected.memberCount} 人`" disabled />
            </el-form-item>
            <el-form-item label="角色说明" class="span-2">
              <el-input v-model="draft.description" type="textarea" :rows="2" />
            </el-form-item>
          </div>
        </el-form>

        <div class="permission-head">
          <h3>功能权限</h3>
          <span class="panel-tag mono">已选 {{ draft.permissions.length }} / {{ summary.permissions }}</span>
        </div>

        <div class="permission-groups">
          <article v-for="group in permissionGroups" :key="group.key" class="permission-group">
            <header class="group-head">
              <el-checkbox
                :model-value="isGroupChecked(group)"
                @change="toggleGroup(group, $event)"
              >
                {{ group.label }}
              </el-checkbox>
              <span class="panel-tag mono">{{ group.key.toUpperCase() }}</span>
            </header>
            <div class="group-items">
              <el-checkbox
                v-for="item in group.items"
                :key="item.value"
                v-model="draft.permissions"
                :value="item.value"
              >
                {{ item.label }}
                <span class="perm-code mono">{{ item.value }}</span>
              </el-checkbox>
            </div>
          </article>
        </div>
      </section>
    </div>

    <el-dialog v-model="dialogVisible" title="新增角色" width="520px" append-to-body destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" placeholder="例如：测试工程师" />
        </el-form-item>
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" placeholder="例如：qa_engineer" />
        </el-form-item>
        <el-form-item label="数据范围">
          <el-select v-model="form.dataScope" style="width: 100%">
            <el-option v-for="item in dataScopeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="角色说明">
          <el-input v-model="form.description" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRole">创建</el-button>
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

.role-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.role-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
}

.role-item {
  width: 100%;
  padding: 12px 14px;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.role-item:hover {
  border-color: rgba(34, 211, 238, 0.26);
}

.role-item.active {
  background: linear-gradient(90deg, rgba(34, 211, 238, 0.14), rgba(34, 211, 238, 0.03));
  border-color: rgba(34, 211, 238, 0.4);
  box-shadow: inset 2px 0 0 var(--app-accent);
}

.role-item-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.role-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.builtin-tag {
  padding: 0 6px;
  font-size: 10px;
  letter-spacing: 1px;
  color: var(--app-text-muted);
  background: var(--app-surface-2);
  border: 1px solid var(--app-line);
  border-radius: 2px;
}

.role-code {
  margin: 4px 0 0;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: var(--app-text-muted);
}

.role-item-foot {
  display: flex;
  gap: 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--app-text-muted);
}

.role-detail .panel-head {
  margin-bottom: 16px;
}

.head-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.role-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.permission-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0 10px;
  border-top: 1px dashed var(--app-border-soft);
}

.permission-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.permission-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.permission-group {
  padding: 12px 14px;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
}

.group-head {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--app-border-soft);
}

.group-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 8px;
}

.group-items :deep(.el-checkbox) {
  height: 28px;
}

.perm-code {
  margin-left: 6px;
  font-size: 10px;
  color: var(--app-text-muted);
}

@media (max-width: 1100px) {
  .role-layout {
    grid-template-columns: 1fr;
  }

  .role-list {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .role-item {
    flex: 1 1 220px;
  }

  .permission-groups {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }
}
</style>

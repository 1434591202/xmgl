<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { profileApi, type OwnProfile } from '@/api/profile'
import { useUserStore } from '@/stores/user'

const heroTitle = '个人资料'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const savingProfile = ref(false)
const savingPassword = ref(false)
const profile = ref<OwnProfile | null>(null)

const profileFormRef = ref<FormInstance>()
const passwordFormRef = ref<FormInstance>()

const profileForm = reactive({
  realName: '',
  phone: '',
  email: '',
})

const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const profileRules: FormRules = {
  realName: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { max: 64, message: '姓名不能超过 64 个字符', trigger: 'blur' },
  ],
  phone: [{ max: 32, message: '联系电话过长', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
}

const passwordRules: FormRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 64, message: '新密码长度需在 6-64 位之间', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) => {
        if (value !== passwordForm.newPassword) {
          callback(new Error('两次输入的新密码不一致'))
          return
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
}

const roleText = computed(() => profile.value?.roleNames.join('、') || '—')

function applyProfile(data: OwnProfile) {
  profile.value = data
  profileForm.realName = data.realName
  profileForm.phone = data.phone
  profileForm.email = data.email
}

async function loadProfile() {
  loading.value = true
  try {
    const { data } = await profileApi.get()
    applyProfile(data)
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

async function saveProfile() {
  const valid = await profileFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  savingProfile.value = true
  try {
    const { data } = await profileApi.update({
      realName: profileForm.realName,
      phone: profileForm.phone,
      email: profileForm.email,
    })
    applyProfile(data)
    await userStore.loadCurrentUser()
    ElMessage.success('个人资料已保存')
  } catch {
    // 请求层已统一提示
  } finally {
    savingProfile.value = false
  }
}

async function savePassword() {
  const valid = await passwordFormRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  savingPassword.value = true
  try {
    await profileApi.changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
    })
    ElMessage.success('密码已修改，请使用新密码重新登录')
    await userStore.logout()
    router.push('/login')
  } catch {
    // 请求层已统一提示
  } finally {
    savingPassword.value = false
  }
}

onMounted(loadProfile)
</script>

<template>
  <div class="page">
    <header class="page-hero">
      <div class="hero-kicker mono">// ACCOUNT</div>
      <h1 class="hero-title">{{ heroTitle }}</h1>
      <p class="hero-desc">维护本人的姓名、联系方式与登录密码。账号与角色由管理员统一分配。</p>
      <div class="hero-meta">
        <span class="live-dot"></span>
        <span class="mono">SELF SERVICE</span>
        <span class="hero-divider"></span>
        <span>修改密码后需要重新登录</span>
      </div>
    </header>

    <div v-loading="loading" class="profile-grid">
      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">基本资料</span>
          <span class="panel-tag mono">PROFILE</span>
        </header>

        <el-form ref="profileFormRef" :model="profileForm" :rules="profileRules" label-position="top">
          <div class="form-grid">
            <el-form-item label="登录账号">
              <el-input :model-value="profile?.username ?? ''" disabled />
            </el-form-item>
            <el-form-item label="所属部门">
              <el-input :model-value="profile?.department || '—'" disabled />
            </el-form-item>
            <el-form-item label="姓名" prop="realName">
              <el-input v-model="profileForm.realName" maxlength="64" placeholder="请输入姓名" />
            </el-form-item>
            <el-form-item label="联系电话" prop="phone">
              <el-input v-model="profileForm.phone" maxlength="32" placeholder="请输入联系电话" />
            </el-form-item>
            <el-form-item label="邮箱" prop="email" class="span-2">
              <el-input v-model="profileForm.email" maxlength="128" placeholder="请输入邮箱" />
            </el-form-item>
            <el-form-item label="角色" class="span-2">
              <el-input :model-value="roleText" disabled />
            </el-form-item>
          </div>
        </el-form>

        <div class="panel-actions">
          <el-button type="primary" :loading="savingProfile" @click="saveProfile">保存资料</el-button>
        </div>
      </section>

      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">修改密码</span>
          <span class="panel-tag mono">SECURITY</span>
        </header>

        <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-position="top">
          <el-form-item label="原密码" prop="oldPassword">
            <el-input v-model="passwordForm.oldPassword" type="password" show-password placeholder="请输入当前密码" />
          </el-form-item>
          <el-form-item label="新密码" prop="newPassword">
            <el-input v-model="passwordForm.newPassword" type="password" show-password placeholder="至少 6 位" />
          </el-form-item>
          <el-form-item label="确认新密码" prop="confirmPassword">
            <el-input
              v-model="passwordForm.confirmPassword"
              type="password"
              show-password
              placeholder="请再次输入新密码"
            />
          </el-form-item>
        </el-form>

        <p class="profile-note">密码长度 6-64 位，修改成功后当前登录状态会失效，需要使用新密码重新登录。</p>

        <div class="panel-actions">
          <el-button type="primary" :loading="savingPassword" @click="savePassword">修改密码</el-button>
        </div>
      </section>

      <section class="panel section-panel profile-meta-panel">
        <header class="panel-head">
          <span class="panel-title">账号信息</span>
          <span class="panel-tag mono">ACCOUNT</span>
        </header>
        <dl class="detail-grid">
          <div class="detail-item">
            <dt>最近登录</dt>
            <dd>{{ profile?.lastLogin || '—' }}</dd>
          </div>
          <div class="detail-item">
            <dt>账号创建时间</dt>
            <dd>{{ profile?.createdAt || '—' }}</dd>
          </div>
          <div class="detail-item">
            <dt>角色</dt>
            <dd>{{ roleText }}</dd>
          </div>
          <div class="detail-item">
            <dt>数据范围</dt>
            <dd>{{ profile?.roleNames.length ? '由角色权限决定' : '—' }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<style scoped>
.profile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.profile-grid > .profile-meta-panel {
  grid-column: 1 / -1;
}

.panel-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

.profile-note {
  margin: 4px 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-muted);
}

@media (max-width: 1100px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { systemConfigApi } from '@/api/system-config'
import { userApi } from '@/api/users'
import type { SystemConfig, UserOption } from '@/types/domain'
import { usePermission } from '@/composables/usePermission'

const heroTitle = '系统配置'

const { can } = usePermission()
const config = reactive<SystemConfig>({
  codePrefix: 'P',
  codeSeparator: '-',
  codeYear: String(new Date().getFullYear()),
  serialLength: 3,
  reminderDays: [30, 15, 7, 3, 1, 0],
  scanTime: '09:00',
  channels: ['inApp', 'desktop'],
  extraReceivers: [],
})

const loading = ref(false)
const defaults = ref<SystemConfig | null>(null)
const userOptions = ref<UserOption[]>([])

const yearOptions = ['2025', '2026', '2027']
const separatorOptions = [
  { label: '短横线 -', value: '-' },
  { label: '下划线 _', value: '_' },
  { label: '无分隔符', value: '' },
]
const channelOptions = [
  { label: '站内通知', value: 'inApp' },
  { label: 'Electron 桌面通知', value: 'desktop' },
]

function applyConfig(value: SystemConfig) {
  Object.assign(config, {
    ...value,
    reminderDays: [...value.reminderDays],
    channels: [...value.channels],
    extraReceivers: [...value.extraReceivers],
  })
}

function snapshotConfig(): SystemConfig {
  return {
    ...config,
    reminderDays: [...config.reminderDays],
    channels: [...config.channels],
    extraReceivers: [...config.extraReceivers],
  }
}

async function loadConfig() {
  loading.value = true
  try {
    const { data } = await systemConfigApi.get()
    applyConfig(data)
    defaults.value = snapshotConfig()
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

async function loadUserOptions() {
  try {
    const { data } = await userApi.options()
    userOptions.value = data ?? []
  } catch {
    // 请求层已统一提示
  }
}

const codePreview = computed(() => {
  const yearPart = config.codeYear === '无' ? '' : config.codeYear
  const serial = String(1).padStart(config.serialLength, '0')
  return `${config.codePrefix}${yearPart}${config.codeSeparator}${serial}`
})

const reminderSummary = computed(() => {
  if (!config.reminderDays.length) {
    return '未选择提醒节点'
  }
  const sorted = [...config.reminderDays].sort((a, b) => b - a)
  return `到期前 ${sorted.filter((day) => day > 0).join(' / ')} 天及到期当天各提醒一次`
})

async function saveConfig() {
  if (!config.codePrefix.trim()) {
    ElMessage.warning('项目编号前缀不能为空')
    return
  }
  if (!config.reminderDays.length) {
    ElMessage.warning('请至少选择一个到期提醒节点')
    return
  }
  if (!config.channels.length) {
    ElMessage.warning('请至少选择一个通知渠道')
    return
  }

  try {
    const { data } = await systemConfigApi.save(snapshotConfig())
    applyConfig(data)
    defaults.value = snapshotConfig()
    ElMessage.success('系统配置已保存并立即生效')
  } catch {
    // 请求层已统一提示
  }
}

function resetConfig() {
  const snapshot = defaults.value
  if (!snapshot) {
    return
  }
  applyConfig(snapshot)
  ElMessage.info('已恢复为服务器当前配置')
}

onMounted(() => {
  void Promise.all([loadConfig(), loadUserOptions()])
})
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">SYSTEM SETTINGS</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          配置项目编号生成规则与资源到期通知策略。保存后立即生效，并用于后续项目编号生成与每日到期扫描。
        </p>
        <div class="hero-meta">
          <span>项目编号规则</span>
          <span class="hero-divider"></span>
          <span>到期提醒节点</span>
          <span class="hero-divider"></span>
          <span>通知渠道与接收人</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button plain @click="resetConfig">恢复默认</el-button>
        <el-button v-if="can('system:config')" type="primary" @click="saveConfig">保存配置</el-button>
      </div>
    </section>

    <div v-loading="loading" class="config-grid">
      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">项目编号规则</span>
          <span class="panel-tag mono">PROJECT CODE</span>
        </header>

        <el-form label-position="top" class="config-form">
          <div class="form-grid">
            <el-form-item label="编号前缀">
              <el-input v-model="config.codePrefix" maxlength="4" />
            </el-form-item>
            <el-form-item label="年份">
              <el-select v-model="config.codeYear" style="width: 100%">
                <el-option v-for="year in yearOptions" :key="year" :label="year" :value="year" />
                <el-option label="无年份" value="无" />
              </el-select>
            </el-form-item>
            <el-form-item label="分隔符">
              <el-select v-model="config.codeSeparator" style="width: 100%">
                <el-option
                  v-for="item in separatorOptions"
                  :key="item.label"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="流水号位数">
              <el-input-number
                v-model="config.serialLength"
                :min="2"
                :max="6"
                controls-position="right"
                style="width: 100%"
              />
            </el-form-item>
          </div>
        </el-form>

        <div class="code-preview">
          <span class="code-preview-label">编号预览</span>
          <span class="code-preview-value num">{{ codePreview }}</span>
          <span class="code-preview-hint">系统生成且唯一，创建后不可修改</span>
        </div>
      </section>

      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">资源到期通知</span>
          <span class="panel-tag mono">EXPIRY REMINDER</span>
        </header>

        <el-form label-position="top" class="config-form">
          <el-form-item label="提醒节点（天）">
            <el-checkbox-group v-model="config.reminderDays">
              <el-checkbox :value="30">30</el-checkbox>
              <el-checkbox :value="15">15</el-checkbox>
              <el-checkbox :value="7">7</el-checkbox>
              <el-checkbox :value="3">3</el-checkbox>
              <el-checkbox :value="1">1</el-checkbox>
              <el-checkbox :value="0">当天</el-checkbox>
            </el-checkbox-group>
          </el-form-item>
          <el-form-item label="每日扫描时间">
            <el-time-select
              v-model="config.scanTime"
              start="06:00"
              step="01:00"
              end="22:00"
              placeholder="选择扫描时间"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="通知渠道">
            <el-checkbox-group v-model="config.channels">
              <el-checkbox v-for="item in channelOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>
        </el-form>

        <div class="reminder-summary">
          <el-icon><AlarmClock /></el-icon>
          <span>{{ reminderSummary }}，于每天 {{ config.scanTime }} 扫描。</span>
        </div>
      </section>

      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">通知接收人</span>
          <span class="panel-tag mono">RECEIVERS</span>
        </header>

        <el-form label-position="top" class="config-form">
          <el-form-item label="默认接收人">
            <el-input model-value="资源负责人（系统自动）" disabled />
          </el-form-item>
          <el-form-item label="额外接收人">
            <el-select v-model="config.extraReceivers" multiple filterable style="width: 100%" placeholder="选择额外接收人">
              <el-option v-for="item in userOptions" :key="item.id" :label="item.realName" :value="item.id" />
            </el-select>
          </el-form-item>
        </el-form>
        <p class="config-note">额外接收人会同时收到资源到期通知；默认仍通知资源负责人。</p>
      </section>

      <section class="panel section-panel">
        <header class="panel-head">
          <span class="panel-title">其他规则</span>
          <span class="panel-tag mono">POLICY</span>
        </header>

        <el-form label-position="top" class="config-form">
          <el-form-item label="项目删除策略">
            <el-input model-value="软删除 + 权限限制" disabled />
          </el-form-item>
          <el-form-item label="资源备注安全约束">
            <el-input model-value="禁止明文密码 / 密钥 / 完整 Token" disabled />
          </el-form-item>
          <el-form-item label="MCP Token 权限上限">
            <el-input model-value="不得超过用户当前有效权限与数据范围" disabled />
          </el-form-item>
        </el-form>
        <p class="config-note">以上规则由后端强制执行，前端仅做展示与提示。</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hero-main {
  min-width: 0;
  flex: 1 1 520px;
}

.hero-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 10px;
  align-items: center;
}

.config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.config-form {
  padding-top: 14px;
}

.config-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.code-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
  padding: 14px 16px;
  background: rgba(34, 211, 238, 0.06);
  border: 1px dashed rgba(34, 211, 238, 0.24);
  border-radius: 4px;
}

.code-preview-label {
  font-size: 12px;
  color: var(--app-text-muted);
}

.code-preview-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--app-accent);
  text-shadow: 0 0 16px rgba(34, 211, 238, 0.4);
}

.code-preview-hint {
  font-size: 12px;
  color: var(--app-text-muted);
}

.reminder-summary {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 11px 13px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-body);
  background: var(--app-surface-1);
  border: 1px dashed var(--app-line);
  border-radius: 4px;
}

.reminder-summary .el-icon {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--app-accent);
}

.config-note {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--app-text-muted);
}

@media (max-width: 1100px) {
  .config-grid {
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

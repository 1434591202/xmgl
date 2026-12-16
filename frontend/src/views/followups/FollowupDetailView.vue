<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { followupApi } from '@/api/followups'
import { usePermission } from '@/composables/usePermission'
import {
  CONTRACT_STATUS_META,
  FOLLOW_STATUS_META,
  PROJECT_CATEGORIES,
  daysUntil,
  shiftDate,
  type Followup,
} from '@/types/domain'

const route = useRoute()
const router = useRouter()
const { can } = usePermission()

const followupId = computed(() => String(route.params.id ?? ''))
const followup = ref<Followup | null>(null)
const loading = ref(false)
const converting = ref(false)
const activeTab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'customer')

const canConvert = computed(
  () =>
    !!followup.value &&
    followup.value.followStatus === 'following' &&
    followup.value.contractStatus !== 'cancelled' &&
    !followup.value.projectId,
)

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

async function loadDetail() {
  const id = followupId.value
  if (!id) {
    followup.value = null
    return
  }

  loading.value = true
  try {
    const { data } = await followupApi.detail(id)
    followup.value = data
  } catch {
    followup.value = null
  } finally {
    loading.value = false
  }
}

onMounted(loadDetail)

/* ---------------- 客户资料 ---------------- */

const customerDialogVisible = ref(false)
const customerSubmitting = ref(false)
const customerFormRef = ref<FormInstance>()
const customerForm = reactive({
  customer: '',
  contact: '',
  contactPhone: '',
  customerAddress: '',
})

const customerRules: FormRules<typeof customerForm> = {
  customer: [{ required: true, message: '请输入客户名称', trigger: 'blur' }],
}

function openCustomerDialog() {
  if (!followup.value) {
    return
  }
  Object.assign(customerForm, {
    customer: followup.value.customer,
    contact: followup.value.contact,
    contactPhone: followup.value.contactPhone,
    customerAddress: followup.value.customerAddress,
  })
  customerDialogVisible.value = true
  customerFormRef.value?.clearValidate()
}

async function submitCustomer() {
  const current = followup.value
  const valid = await customerFormRef.value?.validate().catch(() => false)
  if (!valid || !current) {
    return
  }

  customerSubmitting.value = true
  try {
    await followupApi.updateCustomer(current.id, {
      customer: customerForm.customer.trim(),
      contact: customerForm.contact.trim(),
      contactPhone: customerForm.contactPhone.trim(),
      customerAddress: customerForm.customerAddress.trim(),
    })
    customerDialogVisible.value = false
    ElMessage.success('客户资料已更新')
    await loadDetail()
  } catch {
    /* 请求层已统一提示 */
  } finally {
    customerSubmitting.value = false
  }
}

/* ---------------- 跟进记录 ---------------- */

const recordForm = reactive({
  content: '',
  feedback: '',
  nextTime: '',
  result: '',
})

const recordDialogVisible = ref(false)
const recordSubmitting = ref(false)
const recordFormRef = ref<FormInstance>()
const recordRules: FormRules<typeof recordForm> = {
  content: [{ required: true, message: '请填写跟进内容', trigger: 'blur' }],
}

function openRecordDialog() {
  Object.assign(recordForm, { content: '', feedback: '', nextTime: '', result: '' })
  recordDialogVisible.value = true
  recordFormRef.value?.clearValidate()
}

async function submitRecord() {
  const current = followup.value
  const valid = await recordFormRef.value?.validate().catch(() => false)
  if (!valid || !current) {
    return
  }

  recordSubmitting.value = true
  try {
    await followupApi.addRecord(current.id, {
      content: recordForm.content.trim(),
      feedback: recordForm.feedback.trim(),
      nextTime: recordForm.nextTime || null,
      result: recordForm.result.trim(),
    })
    recordDialogVisible.value = false
    ElMessage.success('跟进记录已添加')
    await loadDetail()
  } catch {
    /* 请求层已统一提示 */
  } finally {
    recordSubmitting.value = false
  }
}

/* ---------------- 转正式项目 ---------------- */

async function handleConvert() {
  const current = followup.value
  if (!current || !canConvert.value) {
    ElMessage.warning('当前跟进项目不可转化')
    return
  }

  try {
    await ElMessageBox.confirm(
      `将「${current.name}」转为正式项目？转化后会创建正式项目并保留全部跟进记录。`,
      '转为正式项目',
      { type: 'warning', confirmButtonText: '继续', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  converting.value = true
  try {
    const { data } = await followupApi.convert(current.id, {
      name: current.name,
      category: PROJECT_CATEGORIES[0],
      owner: current.owner,
      startDate: current.devStartDate || undefined,
      expectedDate: shiftDate(90),
      remark: `由跟进项目 ${current.code} 转化，原始跟进记录保留在跟进档案中。`,
    })
    ElMessage.success(`已转为正式项目 ${data.code}`)
    router.push(`/projects/${data.projectId}`)
  } catch {
    /* 请求层已统一提示 */
  } finally {
    converting.value = false
  }
}
</script>

<template>
  <div v-if="followup" class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">{{ followup.code }} · 跟进项目</p>
        <h1 class="hero-title">{{ followup.name }}</h1>
        <p class="hero-desc">
          客户 {{ followup.customer }} · 负责人 {{ followup.owner }} · 预计签约 {{ followup.expectedSignDate }}
        </p>
        <div class="hero-meta">
          <el-tag :type="CONTRACT_STATUS_META[followup.contractStatus].tag" size="small" effect="plain">
            {{ CONTRACT_STATUS_META[followup.contractStatus].label }}
          </el-tag>
          <el-tag :type="FOLLOW_STATUS_META[followup.followStatus].tag" size="small" effect="plain">
            {{ FOLLOW_STATUS_META[followup.followStatus].label }}
          </el-tag>
          <span class="hero-divider"></span>
          <span>跟进记录 {{ followup.records.length }} 条</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button plain @click="router.push('/followups')">返回列表</el-button>
        <el-button v-if="canConvert && can('followup:convert')" type="primary" :loading="converting" @click="handleConvert">
          转为正式项目
        </el-button>
        <el-button
          v-else-if="followup.projectId"
          type="primary"
          @click="router.push(`/projects/${followup.projectId}`)"
        >
          已转正式项目<template v-if="followup.projectCode"> {{ followup.projectCode }}</template>
        </el-button>
      </div>
    </section>

    <section class="panel summary-panel">
      <div class="summary-grid">
        <div class="summary-item">
          <span class="summary-label">预计签约</span>
          <span class="summary-value" :class="{ danger: signHint(followup.expectedSignDate).danger }">
            {{ signHint(followup.expectedSignDate).text }}
          </span>
          <span class="summary-hint text-soft">{{ followup.expectedSignDate }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">开发进度</span>
          <span class="summary-value num">{{ followup.progress }}%</span>
          <span class="summary-hint text-soft">开发开始 {{ followup.devStartDate }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">合同状态</span>
          <span class="summary-value">{{ CONTRACT_STATUS_META[followup.contractStatus].label }}</span>
          <span class="summary-hint text-soft">跟进负责人 {{ followup.owner }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">跟进状态</span>
          <span class="summary-value">{{ FOLLOW_STATUS_META[followup.followStatus].label }}</span>
          <span class="summary-hint text-soft">
            {{ followup.projectCode ? `已关联 ${followup.projectCode}` : '尚未转正式项目' }}
          </span>
        </div>
      </div>
    </section>

    <section class="panel section-panel detail-panel">
      <el-tabs v-model="activeTab" class="detail-tabs">
        <el-tab-pane label="客户资料" name="customer">
          <div class="tab-toolbar">
            <span class="text-soft">客户资料独立维护，不与跟进字段混填</span>
            <el-button v-if="can('followup:update')" type="primary" size="small" @click="openCustomerDialog">编辑客户资料</el-button>
          </div>
          <dl class="detail-grid detail-block">
            <div class="detail-item"><dt>客户名称</dt><dd>{{ followup.customer }}</dd></div>
            <div class="detail-item"><dt>客户联系人</dt><dd>{{ followup.contact || '未填写' }}</dd></div>
            <div class="detail-item"><dt>联系方式</dt><dd class="num">{{ followup.contactPhone || '未填写' }}</dd></div>
            <div class="detail-item span-2"><dt>客户地址</dt><dd>{{ followup.customerAddress || '未填写' }}</dd></div>
          </dl>
        </el-tab-pane>

        <el-tab-pane label="跟进信息" name="info">
          <dl class="detail-grid detail-block">
            <div class="detail-item"><dt>跟进编号</dt><dd class="num text-accent">{{ followup.code }}</dd></div>
            <div class="detail-item"><dt>项目名称</dt><dd>{{ followup.name }}</dd></div>
            <div class="detail-item"><dt>跟进负责人</dt><dd>{{ followup.owner }}</dd></div>
            <div class="detail-item"><dt>开发开始</dt><dd class="num">{{ followup.devStartDate }}</dd></div>
            <div class="detail-item"><dt>预计签约</dt><dd class="num">{{ followup.expectedSignDate }}</dd></div>
            <div class="detail-item"><dt>开发进度</dt><dd class="num">{{ followup.progress }}%</dd></div>
            <div class="detail-item span-2"><dt>禅道地址</dt><dd class="break">{{ followup.zentaoUrl || '未配置' }}</dd></div>
            <div class="detail-item span-2"><dt>备注</dt><dd>{{ followup.remark || '暂无备注' }}</dd></div>
          </dl>
        </el-tab-pane>

        <el-tab-pane :label="`跟进记录 (${followup.records.length})`" name="records">
          <div class="tab-toolbar">
            <span class="text-soft">按时间倒序展示每次跟进沟通</span>
            <el-button
              v-if="followup.followStatus === 'following' && can('followup:update')"
              type="primary"
              size="small"
              @click="openRecordDialog"
            >
              添加跟进记录
            </el-button>
          </div>
          <el-timeline v-if="followup.records.length" class="record-timeline">
            <el-timeline-item
              v-for="record in followup.records"
              :key="record.id"
              :timestamp="record.time"
              placement="top"
              color="#22d3ee"
            >
              <div class="record-card">
                <p class="text-strong">{{ record.content }}</p>
                <p class="record-meta">客户反馈：{{ record.feedback }}</p>
                <p class="record-meta">
                  跟进人 {{ record.person }} · 结果 {{ record.result }}
                  <template v-if="record.nextTime"> · 下次 {{ record.nextTime }}</template>
                </p>
              </div>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="暂无跟进记录" :image-size="72" />
        </el-tab-pane>
      </el-tabs>
    </section>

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
            <el-input v-model="customerForm.contact" placeholder="选填" />
          </el-form-item>
          <el-form-item label="联系方式">
            <el-input v-model="customerForm.contactPhone" placeholder="电话或邮箱，选填" />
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

    <el-dialog
      v-model="recordDialogVisible"
      title="添加跟进记录"
      width="520px"
      append-to-body
      destroy-on-close
    >
      <el-form ref="recordFormRef" :model="recordForm" :rules="recordRules" label-position="top">
        <div class="form-grid">
          <el-form-item label="跟进内容" prop="content" class="span-2">
            <el-input v-model="recordForm.content" type="textarea" :rows="3" placeholder="本次沟通内容" />
          </el-form-item>
          <el-form-item label="客户反馈">
            <el-input v-model="recordForm.feedback" placeholder="客户的意见或结论" />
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
          <el-form-item label="跟进结果" class="span-2">
            <el-input v-model="recordForm.result" placeholder="例如：待客户评审" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="recordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="recordSubmitting" @click="submitRecord">保存</el-button>
      </template>
    </el-dialog>
  </div>

  <el-skeleton v-else-if="loading" class="panel" :rows="8" animated />

  <el-result v-else icon="warning" title="跟进项目不存在" sub-title="该记录可能已被删除">
    <template #extra>
      <el-button type="primary" @click="router.push('/followups')">返回跟进列表</el-button>
    </template>
  </el-result>
</template>

<style scoped>
.summary-panel {
  padding: 16px 20px;
  margin-top: 16px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-left: 14px;
  border-left: 1px solid var(--app-border-soft);
}

.summary-item:first-child {
  padding-left: 0;
  border-left: none;
}

.summary-label {
  font-size: 12px;
  color: var(--app-text-muted);
}

.summary-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--app-text-strong);
}

.summary-value.danger {
  color: var(--app-danger-text);
}

.summary-hint {
  font-size: 12px;
}

.detail-panel {
  padding: 6px 18px 18px;
  margin-top: 16px;
}

.detail-tabs :deep(.el-tabs__header) {
  margin-bottom: 14px;
}

.detail-tabs :deep(.el-tabs__item) {
  font-size: 13px;
}

.detail-block {
  margin: 0;
  padding: 4px 0;
}

.detail-item.span-2 {
  grid-column: span 2;
}

.tab-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px dashed var(--app-border-soft);
}

.tab-toolbar .text-soft {
  font-size: 12px;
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

@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .summary-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .summary-item {
    padding-left: 0;
    border-left: none;
  }
}
</style>

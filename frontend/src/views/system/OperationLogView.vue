<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { logApi } from '@/api/logs'
import AppPagination from '@/components/AppPagination.vue'
import type { LogCategory, LogResult, OperationLog } from '@/types/domain'

const heroTitle = '操作日志'

const category = ref<LogCategory>('business')
const keyword = ref('')
const moduleFilter = ref('all')
const resultFilter = ref<'all' | LogResult>('all')
const page = ref(1)
const pageSize = ref(10)

const logs = ref<OperationLog[]>([])
const total = ref(0)
const loading = ref(false)
const moduleOptions = ref<string[]>([])

const stats = reactive({ business: 0, mcp: 0, failed: 0 })

const totalCount = computed(() => stats.business + stats.mcp)

async function loadStats() {
  try {
    const [business, mcp, businessFailed, mcpFailed] = await Promise.all([
      logApi.operation({ page: 1, pageSize: 1 }),
      logApi.mcpCall({ page: 1, pageSize: 1 }),
      logApi.operation({ result: 'failed', page: 1, pageSize: 1 }),
      logApi.mcpCall({ result: 'failed', page: 1, pageSize: 1 }),
    ])
    stats.business = business.data.total ?? 0
    stats.mcp = mcp.data.total ?? 0
    stats.failed = (businessFailed.data.total ?? 0) + (mcpFailed.data.total ?? 0)
  } catch {
    // 请求层已统一提示
  }
}

function mergeModules(list: OperationLog[]) {
  const merged = new Set(moduleOptions.value)
  list.forEach((item) => {
    if (item.category === 'business' && item.module) {
      merged.add(item.module)
    }
  })
  moduleOptions.value = Array.from(merged)
}

async function loadLogs() {
  loading.value = true
  try {
    const params = {
      keyword: keyword.value.trim() || undefined,
      result: resultFilter.value === 'all' ? undefined : resultFilter.value,
      page: page.value,
      pageSize: pageSize.value,
    }
    if (category.value === 'business') {
      const { data } = await logApi.operation({
        ...params,
        module: moduleFilter.value === 'all' ? undefined : moduleFilter.value,
      })
      logs.value = data.list ?? []
      total.value = data.total ?? 0
      mergeModules(data.list ?? [])
    } else {
      const { data } = await logApi.mcpCall(params)
      logs.value = data.list ?? []
      total.value = data.total ?? 0
    }
  } catch {
    // 请求层已统一提示
  } finally {
    loading.value = false
  }
}

watch(category, () => {
  moduleFilter.value = 'all'
})

watch([category, keyword, moduleFilter, resultFilter], () => {
  if (page.value !== 1) {
    page.value = 1
  } else {
    loadLogs()
  }
})

watch(page, loadLogs)

watch(pageSize, () => {
  if (page.value !== 1) {
    page.value = 1
  } else {
    loadLogs()
  }
})

function resetFilters() {
  keyword.value = ''
  moduleFilter.value = 'all'
  resultFilter.value = 'all'
}

onMounted(() => {
  void Promise.all([loadStats(), loadLogs()])
})
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">AUDIT TRAIL</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          查询关键业务操作与 MCP 工具调用记录。日志不包含密码、密钥或完整 Token；删除、合同转化与权限变更均保留审计信息。
        </p>
        <div class="hero-meta">
          <span>日志总数 {{ totalCount }}</span>
          <span class="hero-divider"></span>
          <span>业务操作 {{ stats.business }}</span>
          <span class="hero-divider"></span>
          <span>MCP 调用 {{ stats.mcp }}</span>
          <span class="hero-divider"></span>
          <span class="text-danger">失败 {{ stats.failed }}</span>
        </div>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-radio-group v-model="category">
            <el-radio-button value="business">业务操作</el-radio-button>
            <el-radio-button value="mcp">MCP 调用</el-radio-button>
          </el-radio-group>
          <el-input v-model="keyword" class="toolbar-search" placeholder="搜索操作人 / 对象 / 详情" clearable />
          <el-select v-model="moduleFilter" placeholder="模块">
            <el-option label="全部模块" value="all" />
            <el-option v-for="item in moduleOptions" :key="item" :label="item" :value="item" />
          </el-select>
          <el-select v-model="resultFilter" placeholder="结果">
            <el-option label="全部结果" value="all" />
            <el-option label="成功" value="success" />
            <el-option label="失败" value="failed" />
          </el-select>
          <el-button text @click="resetFilters">重置</el-button>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">{{ category === 'business' ? 'BUSINESS' : 'MCP' }} / {{ total }}</span>
        </div>
      </div>

      <el-table v-if="category === 'business'" v-loading="loading" :data="logs" empty-text="暂无业务操作日志">
        <el-table-column prop="time" label="时间" width="150">
          <template #default="{ row }"><span class="num">{{ row.time }}</span></template>
        </el-table-column>
        <el-table-column prop="user" label="操作人" width="100" />
        <el-table-column prop="module" label="模块" width="110" />
        <el-table-column prop="action" label="动作" width="140" />
        <el-table-column prop="target" label="操作对象" min-width="220" show-overflow-tooltip />
        <el-table-column label="结果" width="86">
          <template #default="{ row }">
            <el-tag :type="row.result === 'success' ? 'success' : 'danger'" size="small" effect="plain">
              {{ row.result === 'success' ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="IP" width="110">
          <template #default="{ row }"><span class="num">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column prop="detail" label="详情" min-width="260" show-overflow-tooltip />
      </el-table>

      <el-table v-else v-loading="loading" :data="logs" empty-text="暂无 MCP 调用日志">
        <el-table-column prop="time" label="时间" width="150">
          <template #default="{ row }"><span class="num">{{ row.time }}</span></template>
        </el-table-column>
        <el-table-column prop="user" label="用户" width="100" />
        <el-table-column label="工具" width="190">
          <template #default="{ row }"><span class="num text-accent">{{ row.tool }}</span></template>
        </el-table-column>
        <el-table-column prop="target" label="调用对象" min-width="170" show-overflow-tooltip />
        <el-table-column label="结果" width="86">
          <template #default="{ row }">
            <el-tag :type="row.result === 'success' ? 'success' : 'danger'" size="small" effect="plain">
              {{ row.result === 'success' ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="耗时" width="90">
          <template #default="{ row }">
            <span class="num">{{ row.duration != null ? `${row.duration} ms` : '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="Token 前缀" width="170">
          <template #default="{ row }"><span class="num">{{ row.tokenPrefix }}</span></template>
        </el-table-column>
        <el-table-column prop="detail" label="详情" min-width="240" show-overflow-tooltip />
      </el-table>

      <div class="table-foot">
        <AppPagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero-main {
  min-width: 0;
  flex: 1 1 560px;
}
</style>

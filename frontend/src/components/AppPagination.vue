<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'

interface Props {
  /** 数据总条数 */
  total: number
  /** 当前页码 */
  page: number
  /** 每页条数 */
  pageSize: number
  /** 可选每页条数 */
  pageSizes?: number[]
}

const props = withDefaults(defineProps<Props>(), {
  pageSizes: () => [10, 20, 50, 100],
})

const emit = defineEmits<{
  (event: 'update:page', value: number): void
  (event: 'update:pageSize', value: number): void
  (event: 'change', payload: { page: number; pageSize: number }): void
}>()

const sizeModel = ref<number | string>(props.pageSize)

watch(
  () => props.pageSize,
  (value) => {
    sizeModel.value = value
  },
)

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / Math.max(1, props.pageSize))))

type PageItem = number | 'dots'

/** 最多展示 7 个页码，超出用省略号折叠 */
const pageItems = computed<PageItem[]>(() => {
  const count = pageCount.value
  const current = props.page
  if (count <= 7) {
    return Array.from({ length: count }, (_, index) => index + 1)
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 'dots', count]
  }
  if (current >= count - 3) {
    return [1, 'dots', count - 4, count - 3, count - 2, count - 1, count]
  }
  return [1, 'dots', current - 1, current, current + 1, 'dots', count]
})

function go(target: number) {
  const next = Math.min(Math.max(1, target), pageCount.value)
  if (next === props.page) {
    return
  }
  emit('update:page', next)
  emit('change', { page: next, pageSize: props.pageSize })
}

function applySize(size: number) {
  const next = Math.min(Math.max(1, Math.round(size)), 500)
  sizeModel.value = next
  emit('update:pageSize', next)
  emit('update:page', 1)
  emit('change', { page: 1, pageSize: next })
}

async function handleSizeChange(value: number | string) {
  if (value === 'custom') {
    const result = await ElMessageBox.prompt(`请输入每页条数（1-500）`, '自定义每页条数', {
      inputValue: String(props.pageSize),
      inputPattern: /^\d+$/,
      inputErrorMessage: '请输入 1-500 的整数',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    }).catch(() => null)

    if (!result) {
      sizeModel.value = props.pageSize
      return
    }
    const parsed = Number(result.value)
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 500) {
      sizeModel.value = props.pageSize
      return
    }
    applySize(parsed)
    return
  }

  applySize(Number(value))
}
</script>

<template>
  <div class="app-pagination">
    <span class="pg-total">共 {{ total }} 条</span>

    <button class="pg-btn pg-nav" type="button" :disabled="page <= 1" @click="go(page - 1)">
      <span class="pg-arrow">‹</span>
    </button>

    <template v-for="(item, index) in pageItems" :key="`${item}-${index}`">
      <span v-if="item === 'dots'" class="pg-dots">…</span>
      <button
        v-else
        class="pg-btn"
        type="button"
        :class="{ 'is-active': item === page }"
        @click="go(item)"
      >
        {{ item }}
      </button>
    </template>

    <button class="pg-btn pg-nav" type="button" :disabled="page >= pageCount" @click="go(page + 1)">
      <span class="pg-arrow">›</span>
    </button>

    <el-select
      v-model="sizeModel"
      class="pg-size"
      size="small"
      @change="handleSizeChange"
    >
      <el-option v-for="size in pageSizes" :key="size" :label="`${size} 条/页`" :value="size" />
      <el-option label="自定义" value="custom" />
    </el-select>
  </div>
</template>

<style scoped>
.app-pagination {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pg-total {
  margin-right: 6px;
  font-size: 12px;
  color: var(--app-text-muted);
  white-space: nowrap;
}

.pg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: 1px solid var(--app-border-soft);
  border-radius: 6px;
  background: var(--app-surface-1);
  color: var(--app-text-body);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.pg-btn:hover:not(.is-active) {
  background: var(--app-surface-2);
  color: var(--app-text-strong);
}

.pg-btn.is-active {
  border-color: transparent;
  background: linear-gradient(135deg, #22d3ee, #0ea5e9);
  color: #04141f;
  font-weight: 600;
  cursor: default;
}

.pg-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.pg-nav {
  color: var(--app-text-muted);
}

.pg-arrow {
  font-size: 16px;
  line-height: 1;
}

.pg-dots {
  min-width: 18px;
  text-align: center;
  font-size: 12px;
  color: var(--app-text-muted);
}

.pg-size {
  width: 104px;
  margin-left: 4px;
}
</style>

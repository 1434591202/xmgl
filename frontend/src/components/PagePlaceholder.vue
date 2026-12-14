<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <div class="panel module-panel">
    <header class="module-head">
      <span class="module-tag mono">MODULE</span>
      <h2>{{ title }}</h2>
      <p v-if="description" class="module-desc">{{ description }}</p>
    </header>
    <el-empty description="页面骨架已就绪，业务功能待实现" />
  </div>
</template>

<style scoped>
.module-panel {
  padding: 22px 24px 12px;
}

.module-tag {
  display: inline-block;
  margin-bottom: 10px;
  padding: 2px 8px;
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--app-accent);
  background: rgba(34, 211, 238, 0.08);
  border: 1px solid rgba(34, 211, 238, 0.25);
  border-radius: 2px;
}

.module-head h2 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #eaf6ff;
}

.module-desc {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--app-text-muted);
}

.module-panel :deep(.el-empty__description p) {
  color: var(--app-text-muted);
}
</style>

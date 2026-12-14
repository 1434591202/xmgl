<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PagePlaceholder from '@/components/PagePlaceholder.vue'

const route = useRoute()

const mode = computed(() => (route.path.endsWith('/maintenance') ? 'maintenance' : 'development'))

const title = computed(() => (mode.value === 'maintenance' ? '维护中项目' : '开发中项目'))

const description = computed(() =>
  mode.value === 'maintenance'
    ? '维护负责人、维护开始与截止时间、维护说明，并提供禅道跳转入口。'
    : '项目编号、名称、客户、负责人、开发人员、开始与预计交付时间、当前进度、延期标记与禅道跳转入口。',
)
</script>

<template>
  <PagePlaceholder :title="title" :description="description" />
</template>

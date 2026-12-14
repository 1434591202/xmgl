<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  NOTIFICATION_TYPE_META,
  notifications,
  type NotificationItem,
  type NotificationType,
} from '@/mock/data'

const heroTitle = '站内通知'

const readFilter = ref<'all' | 'unread' | 'read'>('all')
const typeFilter = ref<'all' | NotificationType>('all')

const typeOptions = Object.entries(NOTIFICATION_TYPE_META).map(([value, meta]) => ({
  value: value as NotificationType,
  label: meta.label,
}))

const unreadCount = computed(() => notifications.filter((item) => !item.read).length)
const resourceCount = computed(() => notifications.filter((item) => item.type === 'resource').length)
const projectCount = computed(() => notifications.filter((item) => item.type === 'project').length)

const filtered = computed(() =>
  notifications.filter((item) => {
    if (readFilter.value === 'unread' && item.read) {
      return false
    }
    if (readFilter.value === 'read' && !item.read) {
      return false
    }
    if (typeFilter.value !== 'all' && item.type !== typeFilter.value) {
      return false
    }
    return true
  }),
)

const iconMap: Record<NotificationType, string> = {
  resource: 'AlarmClock',
  project: 'Folder',
  followup: 'Promotion',
  system: 'Bell',
}

function markRead(item: NotificationItem) {
  if (item.read) {
    return
  }
  item.read = true
  ElMessage.success('已标记为已读（示例数据）')
}

function removeItem(item: NotificationItem) {
  const index = notifications.findIndex((row) => row.id === item.id)
  if (index >= 0) {
    notifications.splice(index, 1)
  }
  ElMessage.success('通知已删除（示例数据）')
}

function markAllRead() {
  if (!unreadCount.value) {
    ElMessage.info('当前没有未读通知')
    return
  }
  notifications.forEach((item) => {
    item.read = true
  })
  ElMessage.success('全部通知已标记为已读（示例数据）')
}
</script>

<template>
  <div class="page">
    <section class="panel page-hero">
      <div class="hero-main">
        <p class="hero-kicker mono">NOTIFICATION CENTER · 示例数据</p>
        <h1 class="hero-title">{{ heroTitle }}</h1>
        <p class="hero-desc">
          查看与当前用户相关的项目动态、跟进提醒与资源到期通知。一期渠道为站内通知与 Electron 桌面通知。
        </p>
        <div class="hero-meta">
          <span>全部 {{ notifications.length }}</span>
          <span class="hero-divider"></span>
          <span class="text-warn">未读 {{ unreadCount }}</span>
          <span class="hero-divider"></span>
          <span>资源提醒 {{ resourceCount }}</span>
          <span class="hero-divider"></span>
          <span>项目动态 {{ projectCount }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <el-button type="primary" plain :disabled="!unreadCount" @click="markAllRead">全部已读</el-button>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-radio-group v-model="readFilter">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="unread">未读</el-radio-button>
            <el-radio-button value="read">已读</el-radio-button>
          </el-radio-group>
          <el-select v-model="typeFilter" placeholder="通知类型">
            <el-option label="全部类型" value="all" />
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="toolbar-right">
          <span class="panel-tag mono">SHOWING {{ filtered.length }}</span>
        </div>
      </div>

      <div v-if="filtered.length" class="notify-list">
        <article
          v-for="item in filtered"
          :key="item.id"
          class="notify-card"
          :class="{ unread: !item.read }"
          @click="markRead(item)"
        >
          <span class="notify-icon" :class="`type-${item.type}`">
            <el-icon><component :is="iconMap[item.type]" /></el-icon>
          </span>

          <div class="notify-body">
            <div class="notify-head">
              <h3>{{ item.title }}</h3>
              <el-tag :type="NOTIFICATION_TYPE_META[item.type].tag" size="small" effect="plain">
                {{ NOTIFICATION_TYPE_META[item.type].label }}
              </el-tag>
              <span v-if="!item.read" class="unread-badge mono">UNREAD</span>
            </div>
            <p class="notify-content">{{ item.content }}</p>
            <p class="notify-meta">
              关联对象 {{ item.target }}
              <span class="meta-divider"></span>
              <span class="num">{{ item.createdAt }}</span>
            </p>
          </div>

          <div class="notify-actions">
            <el-button v-if="!item.read" link type="primary" @click.stop="markRead(item)">标记已读</el-button>
            <el-button link type="danger" @click.stop="removeItem(item)">删除</el-button>
          </div>
        </article>
      </div>
      <el-empty v-else description="暂无符合条件的通知" />
    </section>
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
  align-items: center;
}

.notify-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.notify-card {
  position: relative;
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 14px 16px;
  background: var(--app-surface-1);
  border: 1px solid var(--app-border-soft);
  border-radius: 4px;
  cursor: pointer;
  transition:
    border-color 0.25s ease,
    background-color 0.25s ease;
}

.notify-card:hover {
  border-color: rgba(34, 211, 238, 0.28);
  background: rgba(34, 211, 238, 0.045);
}

.notify-card.unread {
  background: linear-gradient(90deg, rgba(34, 211, 238, 0.08), rgba(34, 211, 238, 0.02) 46%, transparent);
  border-color: rgba(34, 211, 238, 0.24);
}

.notify-icon {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 17px;
  border-radius: 4px;
}

.type-resource {
  color: var(--app-warn-text);
  background: rgba(245, 165, 36, 0.12);
  border: 1px solid rgba(245, 165, 36, 0.3);
}

.type-project {
  color: var(--app-accent-text);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.28);
}

.type-followup {
  color: var(--app-success-text);
  background: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.28);
}

.type-system {
  color: var(--app-text-body);
  background: var(--app-surface-2);
  border: 1px solid var(--app-line);
}

.notify-body {
  flex: 1;
  min-width: 0;
}

.notify-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.notify-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--app-text-strong);
}

.notify-card.unread .notify-head h3 {
  color: var(--app-text-strong);
}

.unread-badge {
  padding: 0 6px;
  font-size: 10px;
  letter-spacing: 1px;
  color: var(--app-accent);
  background: rgba(34, 211, 238, 0.1);
  border: 1px solid rgba(34, 211, 238, 0.3);
  border-radius: 2px;
}

.notify-content {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--app-text-body);
}

.notify-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--app-text-muted);
}

.meta-divider {
  width: 1px;
  height: 10px;
  background: var(--app-line);
}

.notify-actions {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 2px;
  align-items: flex-end;
}

@media (max-width: 700px) {
  .notify-card {
    flex-wrap: wrap;
  }

  .notify-actions {
    flex-direction: row;
    gap: 10px;
    align-items: center;
    width: 100%;
    padding-left: 50px;
  }

  .hero-actions,
  .hero-actions .el-button {
    width: 100%;
  }
}
</style>

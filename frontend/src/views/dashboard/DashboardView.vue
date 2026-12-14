<script setup lang="ts">
const stats = [
  { label: '项目总数', value: '--' },
  { label: '开发中项目', value: '--' },
  { label: '维护中项目', value: '--' },
  { label: '未签合同跟进', value: '--' },
  { label: '30 天内到期资源', value: '--' },
  { label: '已过期资源', value: '--' },
]

const panels = [
  { title: '我的项目', tag: 'PROJECTS', desc: '统计数据接口待接入' },
  { title: '待处理跟进事项', tag: 'FOLLOWUPS', desc: '跟进事项接口待接入' },
  { title: '最近项目通知', tag: 'NOTIFICATIONS', desc: '通知接口待接入' },
]
</script>

<template>
  <div class="dashboard">
    <el-row :gutter="16">
      <el-col v-for="(item, index) in stats" :key="item.label" :xs="12" :sm="8" :lg="4">
        <div class="panel stat-card">
          <span class="stat-index mono">{{ String(index + 1).padStart(2, '0') }}</span>
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value mono">{{ item.value }}</div>
          <div class="stat-bar"></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="dashboard-panels">
      <el-col :sm="24" :lg="12">
        <div class="panel panel-block">
          <header class="block-head">
            <span class="block-title">{{ panels[0].title }}</span>
            <span class="block-tag mono">{{ panels[0].tag }}</span>
          </header>
          <el-empty :description="panels[0].desc" />
        </div>
      </el-col>
      <el-col :sm="24" :lg="12">
        <div class="panel panel-block">
          <header class="block-head">
            <span class="block-title">{{ panels[1].title }}</span>
            <span class="block-tag mono">{{ panels[1].tag }}</span>
          </header>
          <el-empty :description="panels[1].desc" />
        </div>
      </el-col>
      <el-col :span="24">
        <div class="panel panel-block">
          <header class="block-head">
            <span class="block-title">{{ panels[2].title }}</span>
            <span class="block-tag mono">{{ panels[2].tag }}</span>
          </header>
          <el-empty :description="panels[2].desc" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.stat-card {
  position: relative;
  margin-bottom: 16px;
  padding: 18px 18px 16px;
  overflow: hidden;
}

.stat-card::after {
  position: absolute;
  top: 0;
  left: 0;
  width: 60%;
  height: 1px;
  background: linear-gradient(90deg, var(--app-accent), transparent);
  content: '';
  opacity: 0.7;
}

.stat-index {
  position: absolute;
  top: 14px;
  right: 16px;
  font-size: 10px;
  letter-spacing: 1px;
  color: rgba(125, 144, 168, 0.55);
}

.stat-label {
  font-size: 12.5px;
  letter-spacing: 0.5px;
  color: var(--app-text-muted);
}

.stat-value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.1;
  color: #eafcff;
  text-shadow: 0 0 18px rgba(34, 211, 238, 0.35);
}

.stat-bar {
  width: 28px;
  height: 2px;
  margin-top: 12px;
  background: linear-gradient(90deg, var(--app-accent), var(--app-accent-2));
  border-radius: 1px;
  opacity: 0.8;
}

.dashboard-panels {
  row-gap: 16px;
}

.panel-block {
  padding: 18px 20px 8px;
}

.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px dashed rgba(120, 200, 235, 0.12);
}

.block-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #e7f1fb;
}

.block-tag {
  font-size: 10px;
  letter-spacing: 1.5px;
  color: rgba(125, 144, 168, 0.7);
}

.panel-block :deep(.el-empty__description p) {
  color: var(--app-text-muted);
}
</style>

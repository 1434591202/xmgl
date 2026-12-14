<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { useClock } from '@/composables/useClock'
import ParticleField from '@/components/ParticleField.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const { time: clock } = useClock()

const formRef = ref<FormInstance>()
const loading = ref(false)
const errorMessage = ref('')

const form = reactive({
  username: '',
  password: '',
})

const rules: FormRules<typeof form> = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const accentSource = '数字化管控中枢'
const accentText = ref(accentSource)
const glyphs = '01ABCDEF#/*+<>[]{}—='
let decodeTimer: number | undefined

onMounted(() => {
  let frame = 0
  decodeTimer = window.setInterval(() => {
    frame += 1
    accentText.value = accentSource
      .split('')
      .map((char, index) => {
        const revealFrame = (index / accentSource.length) * 14 + 5
        return frame >= revealFrame ? char : glyphs[Math.floor(Math.random() * glyphs.length)]
      })
      .join('')

    if (frame > 21) {
      window.clearInterval(decodeTimer)
      accentText.value = accentSource
    }
  }, 70)
})

onBeforeUnmount(() => {
  window.clearInterval(decodeTimer)
})

function clearError() {
  errorMessage.value = ''
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) {
    return
  }

  loading.value = true
  errorMessage.value = ''
  try {
    await userStore.login({ username: form.username, password: form.password })
    const redirect = route.query.redirect as string | undefined
    router.push(redirect || '/dashboard')
  } catch (error) {
    errorMessage.value =
      error instanceof Error && error.message ? error.message : '登录失败，请检查账号或密码'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <ParticleField class="bg-particles" />
    <div class="bg-grid" aria-hidden="true"></div>
    <div class="bg-floor" aria-hidden="true"></div>
    <div class="bg-glow bg-glow--cyan" aria-hidden="true"></div>
    <div class="bg-glow bg-glow--blue" aria-hidden="true"></div>
    <div class="bg-scan" aria-hidden="true"></div>
    <div class="data-streams" aria-hidden="true">
      <span></span>
      <span></span>
      <span></span>
      <span></span>
    </div>

    <main class="login-shell">
      <section class="brand">
        <div class="brand-logo">
          <span class="brand-mark">P</span>
          <div class="brand-name">
            <strong>PROJECT<b>OS</b></strong>
            <small class="mono">PROJECT OPERATION SYSTEM</small>
          </div>
        </div>

        <h1>
          项目全周期
          <br />
          <em>{{ accentText }}</em>
        </h1>

        <p class="brand-desc">
          Web、桌面端与 AI 助手共用同一套业务规则，项目、跟进、资源与到期提醒在一处闭环。
        </p>

        <ul class="brand-points">
          <li><span class="idx mono">01</span>项目台账、进度与成员统一维护</li>
          <li><span class="idx mono">02</span>未签合同项目跟进与转正式项目</li>
          <li><span class="idx mono">03</span>资源到期自动扫描与站内提醒</li>
        </ul>

        <div class="brand-status mono">
          <span class="pulse"></span>
          <span>SYSTEM ONLINE</span>
          <span class="divide"></span>
          <span>{{ clock }}</span>
        </div>
      </section>

      <div class="panel-slot">
        <span class="panel-halo" aria-hidden="true"></span>
        <section class="panel login-panel">
          <span class="panel-scan" aria-hidden="true"></span>
          <span class="panel-edge" aria-hidden="true"></span>

        <header class="panel-head">
          <p class="eyebrow mono">SECURE ACCESS</p>
          <h2>登录控制台</h2>
          <p class="panel-sub">使用内部账号接入 ProjectOS</p>
        </header>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          class="login-form"
          @keyup.enter="handleSubmit"
        >
          <el-form-item label="账号" prop="username">
            <el-input
              v-model="form.username"
              placeholder="请输入账号"
              :prefix-icon="'User'"
              autocomplete="username"
              @input="clearError"
            />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              show-password
              :prefix-icon="'Lock'"
              autocomplete="current-password"
              @input="clearError"
            />
          </el-form-item>

          <div v-if="errorMessage" class="login-error" role="alert">
            <el-icon><WarningFilled /></el-icon>
            <span>{{ errorMessage }}</span>
          </div>

          <el-button type="primary" class="login-button" :loading="loading" @click="handleSubmit">
            {{ loading ? '正在验证' : '登录' }}
          </el-button>
        </el-form>

        <footer class="panel-foot mono">
          <span>TOKEN · 12H</span>
          <span>账号由系统管理员分配</span>
        </footer>
        </section>
      </div>
    </main>

    <footer class="login-footer mono">PROJECTOS / INTERNAL USE ONLY</footer>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 48px 0 80px;
  overflow: hidden;
  color-scheme: dark;

  /* 登录页固定暗色视觉，不随系统主题切换 */
  --app-panel-bg: linear-gradient(160deg, rgba(14, 26, 43, 0.92), rgba(7, 13, 24, 0.94));
  --app-panel-shadow:
    0 24px 60px -32px rgba(0, 0, 0, 0.9),
    inset 0 1px 0 rgba(255, 255, 255, 0.03);
  --app-bg: #050a13;
  --app-line: rgba(120, 200, 235, 0.14);
  --app-text: #e7f1fb;
  --app-text-muted: #93a8bf;
  --el-bg-color: #0b1523;
  --el-bg-color-overlay: #0e1a2b;
  --el-fill-color-blank: #0b1523;
  --el-text-color-primary: #e7f1fb;
  --el-text-color-regular: #b7c6d8;
  --el-text-color-secondary: #93a8bf;
  --el-border-color: rgba(120, 200, 235, 0.18);
  --el-border-color-light: rgba(120, 200, 235, 0.14);
  --el-border-color-lighter: rgba(120, 200, 235, 0.1);
  --el-fill-color-light: rgba(120, 200, 235, 0.06);
  --el-fill-color: rgba(120, 200, 235, 0.08);
  --el-mask-color: rgba(3, 8, 15, 0.75);

  background:
    radial-gradient(1100px 560px at 12% 8%, rgba(34, 211, 238, 0.1), transparent 62%),
    radial-gradient(900px 520px at 88% 92%, rgba(59, 130, 246, 0.12), transparent 62%),
    var(--app-bg);
}

.bg-particles {
  position: absolute;
  inset: 0;
  opacity: 0.85;
}

/* 四周压暗，让画面收拢、不生硬 */
.login-page::after {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 46%, transparent 32%, rgba(3, 7, 13, 0.6) 100%);
  content: '';
  pointer-events: none;
  z-index: 1;
}

.bg-grid {
  position: absolute;
  inset: -60px;
  background-image:
    linear-gradient(rgba(34, 211, 238, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(34, 211, 238, 0.06) 1px, transparent 1px);
  background-size: 56px 56px;
  -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 42%, #000 25%, transparent 78%);
  mask-image: radial-gradient(ellipse 75% 70% at 50% 42%, #000 25%, transparent 78%);
  animation: grid-drift 26s linear infinite;
  will-change: transform;
}

.bg-floor {
  position: absolute;
  right: -25%;
  bottom: -12%;
  left: -25%;
  height: 62vh;
  background-image:
    linear-gradient(rgba(34, 211, 238, 0.22) 1px, transparent 1px),
    linear-gradient(90deg, rgba(34, 211, 238, 0.16) 1px, transparent 1px);
  background-size: 72px 72px;
  transform: perspective(460px) rotateX(74deg);
  transform-origin: bottom center;
  -webkit-mask-image: linear-gradient(180deg, transparent 4%, #000 55%);
  mask-image: linear-gradient(180deg, transparent 4%, #000 55%);
  animation: floor-flow 4.5s linear infinite;
  opacity: 0.62;
}

.bg-glow {
  position: absolute;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  filter: blur(120px);
  opacity: 0.5;
  animation: glow-breathe 12s ease-in-out infinite alternate;
}

.bg-glow--cyan {
  top: -180px;
  left: -120px;
  background: rgba(34, 211, 238, 0.35);
}

.bg-glow--blue {
  right: -160px;
  bottom: -200px;
  background: rgba(59, 130, 246, 0.32);
  animation-delay: -6s;
}

.bg-scan {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 160px;
  background: linear-gradient(180deg, transparent, rgba(34, 211, 238, 0.09), transparent);
  animation: scan 9s linear infinite;
  pointer-events: none;
}

/* 纵向数据流，制造持续的下落感 */
.data-streams {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.data-streams span {
  position: absolute;
  top: -220px;
  width: 1px;
  height: 220px;
  background: linear-gradient(180deg, transparent, rgba(34, 211, 238, 0.5), transparent);
  animation: stream-fall 7s linear infinite;
}

.data-streams span:nth-child(1) {
  left: 14%;
  animation-duration: 8.5s;
}

.data-streams span:nth-child(2) {
  left: 34%;
  animation-duration: 6.2s;
  animation-delay: -2s;
}

.data-streams span:nth-child(3) {
  left: 68%;
  animation-duration: 7.4s;
  animation-delay: -4s;
}

.data-streams span:nth-child(4) {
  left: 86%;
  animation-duration: 9s;
  animation-delay: -1s;
}

.login-shell {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 412px;
  gap: 72px;
  align-items: center;
  width: min(1100px, calc(100% - 64px));
  max-width: 100%;
}

.brand {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.panel-slot {
  position: relative;
  z-index: 1;
  min-width: 0;
}

/* 大范围模糊铺开的光晕，避免出现可见的矩形边界 */
.panel-halo {
  position: absolute;
  inset: -130px -100px;
  background: radial-gradient(closest-side, rgba(34, 211, 238, 0.2), rgba(59, 130, 246, 0.09) 55%, transparent 78%);
  filter: blur(48px);
  pointer-events: none;
  z-index: 0;
  animation: halo-breathe 9s ease-in-out infinite alternate;
}

.login-panel {
  z-index: 1;
  width: 100%;
}

.brand-logo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 18px;
  font-weight: 700;
  color: #04121f;
  background: linear-gradient(135deg, #22d3ee, #3b82f6);
  border-radius: 3px;
  box-shadow: 0 0 24px -4px rgba(34, 211, 238, 0.8);
}

.brand-mark::after {
  position: absolute;
  inset: -5px;
  border: 1px solid rgba(34, 211, 238, 0.45);
  border-radius: 5px;
  content: '';
  animation: mark-ping 2.6s ease-out infinite;
}

.brand-name strong {
  display: block;
  font-size: 17px;
  letter-spacing: 3px;
  color: #eaf6ff;
}

.brand-name strong b {
  color: var(--app-accent);
  font-weight: 700;
}

.brand-name small {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  letter-spacing: 1px;
  color: #a3b5c9;
}

.brand h1 {
  margin: 36px 0 18px;
  font-size: clamp(30px, 3.2vw, 44px);
  line-height: 1.28;
  font-weight: 600;
  letter-spacing: 1px;
  color: #f0f8ff;
}

.brand h1 em {
  font-style: normal;
  background: linear-gradient(100deg, #22d3ee 0%, #7dd3fc 28%, #e8fbff 44%, #7dd3fc 58%, #3b82f6 100%);
  background-size: 260% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: title-sheen 5.5s ease-in-out infinite;
}

.brand-desc {
  max-width: 460px;
  margin: 0 0 28px;
  font-size: 14px;
  line-height: 1.85;
  color: #aebfd2;
}

.brand-points {
  margin: 0;
  padding: 0;
  list-style: none;
  max-width: 460px;
  border-top: 1px solid rgba(120, 200, 235, 0.12);
}

.brand-points li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  font-size: 13px;
  color: #b9c8da;
  border-bottom: 1px dashed rgba(120, 200, 235, 0.1);
}

.brand-points .idx {
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--app-accent);
  opacity: 0.75;
}

.brand-status {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 28px;
  font-size: 11px;
  letter-spacing: 1px;
  color: #9cafc4;
}

.brand-status .pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.6);
  animation: pulse 2.4s ease-out infinite;
}

.brand-status .divide {
  width: 1px;
  height: 10px;
  background: rgba(120, 200, 235, 0.25);
}

.login-panel {
  position: relative;
  padding: 36px 34px 26px;
  border: 1px solid rgba(120, 200, 235, 0.1);
  border-radius: 16px;
  background:
    radial-gradient(140% 110% at 50% -20%, rgba(34, 211, 238, 0.1), transparent 62%),
    linear-gradient(165deg, rgba(13, 24, 38, 0.7), rgba(5, 11, 20, 0.82));
  backdrop-filter: blur(20px) saturate(115%);
  box-shadow:
    0 40px 90px -50px rgba(0, 0, 0, 0.95),
    0 0 70px -24px rgba(34, 211, 238, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.login-panel::before {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(125, 200, 235, 0.16) 0.6px, transparent 0.6px);
  background-size: 14px 14px;
  border-radius: inherit;
  content: '';
  opacity: 0.18;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(180deg, #000, transparent 45%);
  mask-image: linear-gradient(180deg, #000, transparent 45%);
}

/* 顶部柔光边缘，替代整圈硬光带 */
.login-panel::after {
  position: absolute;
  top: 0;
  right: 14%;
  left: 14%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.5), transparent);
  content: '';
  opacity: 0.6;
  animation: edge-shimmer 7s ease-in-out infinite alternate;
}

.panel-scan {
  position: absolute;
  right: 0;
  left: 0;
  top: 0;
  height: 45%;
  background: linear-gradient(180deg, transparent, rgba(34, 211, 238, 0.075), transparent);
  border-radius: inherit;
  pointer-events: none;
  animation: panel-scan 6.5s ease-in-out infinite;
}

/* 沿卡片顶边往返的扫描光 */
.panel-edge {
  position: absolute;
  top: -1px;
  right: 12%;
  left: 12%;
  height: 1px;
  overflow: hidden;
  pointer-events: none;
}

.panel-edge::after {
  position: absolute;
  top: 0;
  left: -40%;
  width: 40%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.95), transparent);
  content: '';
  animation: edge-travel 5.5s ease-in-out infinite;
}

.eyebrow {
  margin: 0 0 10px;
  font-size: 11px;
  letter-spacing: 2px;
  color: #4ddbf0;
}

.panel-head h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #f0f8ff;
}

.panel-sub {
  margin: 8px 0 26px;
  font-size: 13px;
  color: #aebfd2;
}

.login-form :deep(.el-form-item__label) {
  padding-bottom: 4px;
  font-size: 13px;
  letter-spacing: 0;
  color: #b6c6d8;
}

.login-form :deep(.el-form-item) {
  margin-bottom: 20px;
}

.login-form :deep(.el-input__wrapper) {
  padding: 2px 12px;
  background: rgba(6, 13, 22, 0.62);
  border-radius: 7px;
  box-shadow: inset 0 0 0 1px rgba(120, 200, 235, 0.14);
  transition: box-shadow 0.2s ease;
}

.login-form :deep(.el-input__wrapper:hover) {
  box-shadow: inset 0 0 0 1px rgba(34, 211, 238, 0.4);
}

.login-form :deep(.el-input__wrapper.is-focus) {
  box-shadow:
    inset 0 0 0 1px var(--app-accent),
    0 0 0 3px rgba(34, 211, 238, 0.12);
}

.login-form :deep(.el-input__inner) {
  height: 40px;
  font-size: 14px;
  color: #f0f8ff;
}

.login-form :deep(.el-input__inner::placeholder) {
  color: rgba(160, 180, 202, 0.9);
}

.login-form :deep(.el-input__prefix) {
  color: rgba(125, 144, 168, 0.9);
}

.login-error {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 2px 0 10px;
  padding: 9px 12px;
  font-size: 13px;
  line-height: 1.6;
  color: #ffb4a8;
  background: rgba(248, 113, 113, 0.1);
  border: 1px solid rgba(248, 113, 113, 0.42);
  border-radius: 6px;
}

.login-error .el-icon {
  flex: 0 0 auto;
  margin-top: 2px;
  font-size: 14px;
  color: #f87171;
}

.login-button {
  position: relative;
  width: 100%;
  height: 46px;
  margin-top: 6px;
  overflow: hidden;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 4px;
  color: #04121f;
  background: linear-gradient(120deg, #22d3ee 0%, #3b82f6 100%);
  box-shadow: 0 10px 26px -14px rgba(34, 211, 238, 0.85);
  transition:
    filter 0.2s ease,
    box-shadow 0.2s ease;
}

.login-button::after {
  position: absolute;
  top: 0;
  left: -60%;
  width: 45%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  transform: skewX(-18deg);
  content: '';
  transition: left 0.5s ease;
}

.login-button:hover::after {
  left: 115%;
}

.login-button:hover,
.login-button:focus {
  color: #04121f;
  background: linear-gradient(120deg, #22d3ee 0%, #3b82f6 100%);
  filter: brightness(1.08);
  box-shadow: 0 12px 34px -10px rgba(34, 211, 238, 1);
}

.panel-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  margin-top: 26px;
  padding-top: 16px;
  font-size: 11px;
  letter-spacing: 0;
  color: #9cafc4;
  border-top: 1px dashed rgba(120, 200, 235, 0.14);
}

.login-footer {
  position: absolute;
  bottom: 22px;
  left: 0;
  right: 0;
  z-index: 2;
  font-size: 11px;
  letter-spacing: 2px;
  text-align: center;
  color: rgba(174, 191, 210, 0.72);
}

@keyframes stream-fall {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(calc(100vh + 240px));
  }
}

@keyframes halo-breathe {
  from {
    opacity: 0.55;
    transform: scale(0.94);
  }
  to {
    opacity: 0.95;
    transform: scale(1.06);
  }
}

@keyframes edge-travel {
  0% {
    left: -40%;
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  70% {
    opacity: 1;
  }
  100% {
    left: 100%;
    opacity: 0;
  }
}

@keyframes title-sheen {
  0%,
  100% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
}

@keyframes edge-shimmer {
  from {
    opacity: 0.25;
    transform: translateX(-6%);
  }
  to {
    opacity: 0.65;
    transform: translateX(6%);
  }
}

@keyframes grid-drift {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(-56px, -56px, 0);
  }
}

@keyframes floor-flow {
  from {
    background-position: 0 0;
  }
  to {
    background-position: 0 72px;
  }
}

@keyframes glow-breathe {
  from {
    opacity: 0.32;
    transform: scale(0.95);
  }
  to {
    opacity: 0.55;
    transform: scale(1.06);
  }
}

@keyframes scan {
  from {
    transform: translateY(-180px);
  }
  to {
    transform: translateY(100vh);
  }
}

@keyframes panel-scan {
  0%,
  100% {
    transform: translateY(-40%);
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  70% {
    opacity: 1;
  }
  90% {
    transform: translateY(230%);
    opacity: 0;
  }
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(52, 211, 153, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(52, 211, 153, 0);
  }
}

@keyframes mark-ping {
  0% {
    opacity: 0.7;
    transform: scale(0.9);
  }
  70% {
    opacity: 0;
    transform: scale(1.35);
  }
  100% {
    opacity: 0;
    transform: scale(1.35);
  }
}

@media (max-width: 960px) {
  .login-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
    width: 100%;
    max-width: 440px;
    padding: 0 20px;
  }

  .brand h1 {
    margin: 24px 0 12px;
    font-size: 26px;
    letter-spacing: 0;
  }

  .brand-name small {
    font-size: 11px;
    letter-spacing: 1px;
  }

  .brand-desc,
  .brand-points,
  .brand-status {
    display: none;
  }

  /* 移动端关闭 backdrop-filter，避免合成层把文字栅格化得更糊 */
  .login-panel {
    padding: 28px 22px 20px;
    background: linear-gradient(165deg, rgba(12, 23, 37, 0.97), rgba(5, 11, 20, 0.99));
    backdrop-filter: none;
  }

  .eyebrow {
    font-size: 11px;
    letter-spacing: 1px;
  }

  .panel-sub,
  .login-form :deep(.el-form-item__label) {
    font-size: 14px;
  }

  .login-form :deep(.el-input__inner) {
    font-size: 15px;
  }

  .panel-foot {
    font-size: 12px;
  }

  .login-footer {
    font-size: 12px;
    letter-spacing: 1.5px;
  }

  .bg-glow {
    filter: blur(80px);
  }

  .panel-halo {
    inset: -90px -40px;
    filter: blur(28px);
  }

  .bg-floor {
    height: 46vh;
    opacity: 0.55;
  }
}
</style>

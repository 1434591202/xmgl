<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

interface NodePoint {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  blue: boolean
}

const canvasRef = ref<HTMLCanvasElement>()

const LINK_DISTANCE = 150
const POINTER_DISTANCE = 180

let context: CanvasRenderingContext2D | null = null
let frameId = 0
let width = 0
let height = 0
let nodes: NodePoint[] = []
let reduceMotion = false
const pointer = { x: -9999, y: -9999 }

function createNodes() {
  const count = Math.min(88, Math.max(34, Math.round((width * height) / 24000)))
  nodes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.42,
    vy: (Math.random() - 0.5) * 0.42,
    radius: Math.random() * 1.2 + 0.6,
    blue: Math.random() > 0.78,
  }))
}

function render() {
  if (!context) {
    return
  }

  context.clearRect(0, 0, width, height)

  for (const node of nodes) {
    node.x += node.vx
    node.y += node.vy

    if (node.x <= 0 || node.x >= width) {
      node.vx *= -1
      node.x = Math.min(width, Math.max(0, node.x))
    }
    if (node.y <= 0 || node.y >= height) {
      node.vy *= -1
      node.y = Math.min(height, Math.max(0, node.y))
    }
  }

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const dx = nodes[i].x - nodes[j].x
      const dy = nodes[i].y - nodes[j].y
      const distance = Math.hypot(dx, dy)

      if (distance > LINK_DISTANCE) {
        continue
      }

      context.strokeStyle = `rgba(34, 211, 238, ${(1 - distance / LINK_DISTANCE) * 0.22})`
      context.lineWidth = 0.6
      context.beginPath()
      context.moveTo(nodes[i].x, nodes[i].y)
      context.lineTo(nodes[j].x, nodes[j].y)
      context.stroke()
    }
  }

  for (const node of nodes) {
    const distance = Math.hypot(node.x - pointer.x, node.y - pointer.y)

    if (distance < POINTER_DISTANCE) {
      context.strokeStyle = `rgba(125, 211, 252, ${(1 - distance / POINTER_DISTANCE) * 0.3})`
      context.lineWidth = 0.7
      context.beginPath()
      context.moveTo(node.x, node.y)
      context.lineTo(pointer.x, pointer.y)
      context.stroke()
    }

    context.beginPath()
    context.arc(node.x, node.y, node.radius, 0, Math.PI * 2)
    context.fillStyle = node.blue ? 'rgba(96, 165, 250, 0.8)' : 'rgba(34, 211, 238, 0.85)'
    context.fill()
  }
}

function loop() {
  render()
  frameId = window.requestAnimationFrame(loop)
}

function startLoop() {
  if (frameId) {
    return
  }
  frameId = window.requestAnimationFrame(loop)
}

function stopLoop() {
  window.cancelAnimationFrame(frameId)
  frameId = 0
}

function resize() {
  const canvas = canvasRef.value
  if (!canvas) {
    return
  }

  const ratio = Math.min(window.devicePixelRatio || 1, 3)
  width = canvas.clientWidth
  height = canvas.clientHeight
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)

  context = canvas.getContext('2d')
  context?.setTransform(ratio, 0, 0, ratio, 0, 0)

  createNodes()

  if (reduceMotion) {
    render()
  }
}

function handlePointerMove(event: PointerEvent) {
  const canvas = canvasRef.value
  if (!canvas) {
    return
  }
  const rect = canvas.getBoundingClientRect()
  pointer.x = event.clientX - rect.left
  pointer.y = event.clientY - rect.top
}

function handlePointerLeave() {
  pointer.x = -9999
  pointer.y = -9999
}

function handleVisibilityChange() {
  if (document.hidden) {
    stopLoop()
  } else if (!reduceMotion) {
    startLoop()
  }
}

function handleResize() {
  resize()
}

onMounted(() => {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  resize()

  const canvas = canvasRef.value
  canvas?.addEventListener('pointermove', handlePointerMove)
  canvas?.addEventListener('pointerleave', handlePointerLeave)
  window.addEventListener('resize', handleResize)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  if (!reduceMotion) {
    startLoop()
  }
})

onBeforeUnmount(() => {
  stopLoop()
  const canvas = canvasRef.value
  canvas?.removeEventListener('pointermove', handlePointerMove)
  canvas?.removeEventListener('pointerleave', handlePointerLeave)
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<template>
  <canvas ref="canvasRef" class="particle-field" aria-hidden="true"></canvas>
</template>

<style scoped>
.particle-field {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: auto;
}
</style>

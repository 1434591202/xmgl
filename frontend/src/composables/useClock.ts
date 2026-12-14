import { onBeforeUnmount, onMounted, ref } from 'vue'

export function useClock() {
  const time = ref('')
  let timer: number | undefined

  function pad(value: number) {
    return String(value).padStart(2, '0')
  }

  function update() {
    const now = new Date()
    time.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  }

  onMounted(() => {
    update()
    timer = window.setInterval(update, 1000)
  })

  onBeforeUnmount(() => {
    window.clearInterval(timer)
  })

  return { time }
}

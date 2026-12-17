<template>
  <div class="code-panel" :data-testid="testid">
    <div class="code-panel__bar">
      <span class="code-panel__label">{{ label || lang || 'code' }}</span>
      <span class="code-panel__meta">{{ lines.length }} 行 · {{ bytes }} 字节</span>
      <span class="code-panel__actions">
        <button type="button" class="code-panel__btn" :data-testid="`${testid}-copy`" @click="copy">
          {{ copied ? '已复制' : '复制' }}
        </button>
        <button type="button" class="code-panel__btn" :data-testid="`${testid}-download`" @click="download">下载</button>
      </span>
    </div>
    <pre class="code-panel__pre" :data-testid="`${testid}-code`" tabindex="0"><code><span
      v-for="(line, i) in lines"
      :key="i"
      class="code-panel__line"
    ><span class="code-panel__no" aria-hidden="true">{{ i + 1 }}</span>{{ line }}</span></code></pre>
  </div>
</template>

<script setup lang="ts">
/**
 * 代码/JSON 展示块：行号 + 复制 + 下载。只读展示真实文件/值；不手改内容。
 * 复制/下载都作用于传入的原始字符串（与页面 import 的 ?raw / 生成物字节一致）。
 */
import { computed, onUnmounted, ref } from 'vue'

const props = defineProps<{
  code: string
  lang?: string
  label?: string
  downloadName?: string
  testid?: string
}>()

const testid = computed(() => props.testid || 'code')
const lines = computed(() => String(props.code ?? '').split('\n'))
const bytes = computed(() => new TextEncoder().encode(String(props.code ?? '')).length)
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  const text = String(props.code ?? '')
  const legacyCopy = () => {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  }
  try {
    let done = false
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text)
        done = true
      } catch {
        done = false
      }
    }
    if (!done) done = legacyCopy()
    copied.value = done
    if (done) {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => (copied.value = false), 1600)
    }
  } catch {
    copied.value = false
  }
}

function download() {
  const name = props.downloadName || `${props.testid || 'code'}.txt`
  const url = URL.createObjectURL(new Blob([String(props.code ?? '')], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

onUnmounted(() => {
  if (timer) clearTimeout(timer)
})
</script>

<style scoped>
.code-panel {
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  overflow: hidden;
}
.code-panel__bar {
  display: flex;
  align-items: center;
  gap: var(--es-space-3);
  flex-wrap: wrap;
  padding: var(--es-space-2) var(--es-space-3);
  border-bottom: 1px solid var(--es-border-light);
  background: var(--es-bg-subtle);
}
.code-panel__label {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  color: var(--es-text-primary);
  font-weight: 600;
}
.code-panel__meta {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.code-panel__actions {
  margin-left: auto;
  display: flex;
  gap: var(--es-space-2);
}
.code-panel__btn {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.code-panel__btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.code-panel__pre {
  margin: 0;
  padding: var(--es-space-3);
  max-height: 520px;
  overflow: auto;
  background: var(--es-code-bg);
  color: var(--es-text-primary);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  line-height: 1.7;
  tab-size: 2;
}
.code-panel__line {
  display: block;
  white-space: pre;
}
.code-panel__no {
  display: inline-block;
  width: 3ch;
  margin-right: var(--es-space-3);
  text-align: right;
  color: var(--es-text-tertiary);
  user-select: none;
}
</style>

<template>
  <div class="case-chart" @click="onClick">
    <div class="case-chart__head">
      <strong>{{ title }}</strong>
      <span>刷新 {{ count }} 次</span>
    </div>
    <div class="case-chart__bars" aria-hidden="true">
      <span v-for="(bar, index) in bars" :key="index" class="case-chart__bar" :style="{ height: `${bar}%` }" />
    </div>
    <p class="case-chart__hint">点击图表向页面发送 point-click；宿主可据此刷新或记录事件。</p>
    <slot name="extra" />
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineProps({ title: { type: String, default: '工单趋势' } })
const emit = defineEmits(['point-click'])

const count = ref(0)
const bars = ref([42, 64, 52, 78, 58, 86, 68])

const refresh = () => {
  count.value += 1
  bars.value = bars.value.map((bar, index) => ((bar + count.value * (index + 1)) % 72) + 24)
}

const onClick = () => {
  emit('point-click', { count: count.value })
}

defineExpose({ refresh })
</script>

<style scoped>
.case-chart {
  border: 1px solid var(--border-color-light);
  border-radius: var(--es-radius-md);
  padding: var(--es-space-4);
  background: var(--bg-color);
}

.case-chart__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--es-space-3);
  margin-bottom: var(--es-space-3);
  color: var(--text-color-primary);
}

.case-chart__bars {
  display: flex;
  align-items: flex-end;
  gap: var(--es-space-2);
  height: 112px;
}

.case-chart__bar {
  flex: 1;
  min-width: 16px;
  border-radius: var(--es-radius-sm);
  background: var(--primary-color-light);
}

.case-chart__hint {
  margin: var(--es-space-2) 0 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>

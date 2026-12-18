<template>
  <header class="ops-head" data-testid="eui-comp-slot-header">
    <div class="ops-head__main">
      <p class="ops-head__eyebrow">运营工作台 · OrderOps</p>
      <h2 class="ops-head__title">订单运营</h2>
      <p class="ops-head__desc">
        查询、编辑、图表与页头都在同一张组合页里；页头由宿主经 <code>#header</code> 注入生成页的 slot 节点。
      </p>
    </div>
    <div class="ops-head__chips">
      <span class="ops-head__chip">slot · header</span>
      <span class="ops-head__chip ops-head__chip--muted">本地 mock · 不连真实网络</span>
    </div>
  </header>
</template>

<script>
/**
 * 页头内容 —— 生成页里它经 `<template #header>` 填进 `<slot name="header" />`（slot 节点）；
 * slot 节点没有任何通道、不参与 wires。es-eui 版本用 Options API（Vue 2.6 原生支持 #header 语法）。
 */
export default {
  name: 'OrderOpsHeader'
}
</script>

<style scoped>
.ops-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--es-space-4);
  flex-wrap: wrap;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}
.ops-head__main {
  min-width: 0;
}
.ops-head__eyebrow {
  margin: 0;
  font-size: var(--es-text-sm);
  color: var(--es-info-text);
  font-weight: 600;
  letter-spacing: 0.02em;
}
.ops-head__title {
  margin: var(--es-space-1) 0;
  font-size: var(--es-text-xl);
  color: var(--es-text-primary);
}
.ops-head__desc {
  margin: 0;
  font-size: var(--es-text-sm);
  line-height: 1.7;
  color: var(--es-text-secondary);
}
.ops-head__chips {
  display: flex;
  gap: var(--es-space-2);
  flex-wrap: wrap;
}
.ops-head__chip {
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  color: var(--es-info-text);
  background: var(--es-info-tint);
  white-space: nowrap;
}
.ops-head__chip--muted {
  color: var(--es-text-secondary);
  background: var(--es-bg);
  border: 1px solid var(--es-border-light);
}
</style>

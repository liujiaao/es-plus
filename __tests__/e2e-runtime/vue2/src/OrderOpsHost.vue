<template>
  <div class="order-ops-host" data-testid="generated-page-host">
    <!-- 真实 generate_composition 产出（scripts/gen-composition-page.mjs 落盘，不手抄）。 -->
    <Page ref="page" @chart-point-click="$emit('chart-point-click', $event)" @save="$emit('save', $event)" />
  </div>
</template>

<script>
/**
 * OrderOps 宿主：把生成的组合页挂进 Vue 2.7 + Element UI 应用，并在挂载周期里
 * 管理全局 `httpRequest` 请求栈。
 *
 * 为什么在 `created` 里装 mock、在 `destroyed` 里卸：
 *   - 子组件（Page → 片段表格）的 `mounted` 早于本组件的 `mounted`；若在 `mounted`
 *     才压栈，首屏自动 GET 会打到基线。`created` 是父先于子的最早时机。
 *   - `destroyed` 晚于全部子孙的 `beforeDestroy/destroyed`，避免销毁期间还发请求时栈已被清空。
 */
import Page from './generated-composition/Page.vue'
import host from './order-ops-backend'

export default {
  name: 'OrderOpsHost',
  components: { Page },
  created() {
    this.uninstallMock = host.installMock()
  },
  destroyed() {
    if (this.uninstallMock) this.uninstallMock()
    this.uninstallMock = null
  },
}
</script>

<style scoped>
.order-ops-host {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  background: #fafafa;
}
</style>

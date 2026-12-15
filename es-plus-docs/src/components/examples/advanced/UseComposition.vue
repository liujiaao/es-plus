<template>
  <div class="example-use-composition">
    <filter-form-fragment
      ref="filterRef"
      @query="page.onQuery"
      @submit="page.onSubmit"
      @reset="page.onReset"
    />
    <users-table-fragment ref="usersRef" @row-action="page.rowActionHandlers['users']" />
    <edit-dialog-fragment ref="editRef" />
    <p class="example-use-composition__event">页面事件：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import FilterFormFragment from '@/components/composition-demo/FilterFormFragment.vue'
import UsersTableFragment from '@/components/composition-demo/UsersTableFragment.vue'
import EditDialogFragment from '@/components/composition-demo/EditDialogFragment.vue'

/**
 * P0-3：手写组合页 = 三个片段 + 一次 `useComposition`，接线区没有任何跨组件实例读取。
 *
 * 这里**不写 wires**：运行时按 ARTIFACT_RUNTIME 与生成器同一套规则派生：
 *   - filter.query / filter.reset → users.reload（新搜索回第 1 页）
 *   - users.row-action#edit → edit.open（标题取节点 title）
 *   - filter.submit → 页面事件 save（由宿主 emit 回调接收）
 *   - edit.onSuccess → users.refresh（保留当前筛选条件重取）
 */
const filterRef = ref(null)
const usersRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('（点「保存条件」触发 save；点行「编辑」→ 弹窗保存后自动刷新表格）')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    users: { artifact: 'table', ref: usersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑用户' },
  },
  // 页面事件必须由宿主接收；useComposition 缺 emit 会在 setup 期直接报错
  emit: (event, payload) => {
    lastEvent.value = `${event}：${JSON.stringify(payload)}`
  },
})
</script>

<style scoped>
.example-use-composition {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}
.example-use-composition__event {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}
</style>

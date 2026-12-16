<template>
  <div class="fixture parity">
    <h2 class="parity__title">三端行为矩阵 · 操作列（D1）</h2>

    <!-- D1 回归：AI 契约（CrudPage schema 模式）与生成器（SFC 模式）对操作列用的是
         两个不同的 prop 名 —— `action` 与 `operate`。渲染器必须两种写法都认，
         否则「按 AI 契约生成的页面」行内按钮一个都不渲染，而且没有任何报错。 -->
    <section class="parity__case" id="case-operate">
      <h3>prop: 'operate' + btns</h3>
      <es-table :columns="columnsOperate" :options="options" :data-source="rows" />
    </section>

    <section class="parity__case" id="case-action">
      <h3>prop: 'action' + btns</h3>
      <es-table :columns="columnsAction" :options="options" :data-source="rows" />
    </section>

    <section class="parity__case" id="case-plain-action">
      <h3>prop: 'action' 无 btns（审计日志式业务字段）</h3>
      <es-table :columns="columnsPlainAction" :options="options" :data-source="rows" />
    </section>

    <!-- D3：三层多级表头。默认引擎此前只递归一层，第三层被静默丢弃。 -->
    <section class="parity__case" id="case-header-3level">
      <h3>三层多级表头</h3>
      <es-table :columns="columns3Level" :options="options" :data-source="rows3" />
    </section>

    <!-- D4：函数式 spanMethod。antdv 此前**静默忽略**它（只实现了声明式 mergeConfig）。 -->
    <section class="parity__case" id="case-span-method">
      <h3>函数式 spanMethod 合并单元格</h3>
      <es-table :columns="columnsSpan" :options="optionsSpan" :data-source="rowsSpan" />
    </section>

    <!-- P1-2d-2b：行按钮条件显隐（visibleWhen JSONLogic + 旧 hidden 布尔/函数）真实浏览器回归。 -->
    <section class="parity__case" id="case-visible-when">
      <h3>visibleWhen / hidden 行按钮条件显隐</h3>
      <es-table :columns="columnsVisibleWhen" :options="options" :data-source="rowsVisibleWhen" />
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * 三端行为矩阵（WP-C1）第一批：操作列的两种写法。
 *
 * 为什么必须有浏览器级断言：`isOperationColumn` 的单测只能证明「判据函数返回 true」，
 * 证明不了「行内按钮真的进了 DOM」。D1 之所以能长期存活，正是因为三层断言都止步于
 * 「列对象上有 btns」——组件把 btns 转成单元格 render 的那一步没人看。
 *
 * 宿主由 `?lib=vue3|antdv` 决定（main.ts 里换掉 UI 库与渲染器包），
 * 因此**同一份 spec 在两套真实组件库上各跑一遍**；vue2 有等价的 fixture。
 */
import { makeRows } from './data'

const rows = makeRows(3)
const options = { border: true, rowkey: 'id' }

const btns = [
  { name: '处理', type: 'primary', clickEvent: () => {} },
  { name: '删除', type: 'danger', clickEvent: () => {} },
]

const columnsOperate = [
  { prop: 'name', label: '姓名' },
  { prop: 'operate', label: '操作', btns },
]

const columnsAction = [
  { prop: 'name', label: '姓名' },
  { prop: 'action', label: '操作', btns },
]

// `action` 同时是常见业务字段名（审计日志的「操作类型」）：没有 btns 时必须
// 仍按普通数据列渲染 —— 否则会把用户的业务字段吃掉。
const columnsPlainAction = [
  { prop: 'name', label: '姓名' },
  { prop: 'action', label: '操作类型' },
]

// D3：三层（分组 → 分组 → 叶子）。README 的示例就是这个形状，
// 而默认引擎此前只渲染两层 —— 第三层静默消失。
// D4：把 dept 相同的前两行合并成一个跨 2 行的单元格。
const rowsSpan = [
  { id: 1, dept: '研发部', name: '张三' },
  { id: 2, dept: '研发部', name: '李四' },
  { id: 3, dept: '市场部', name: '王五' },
]
const columnsSpan = [
  { prop: 'dept', label: '部门' },
  { prop: 'name', label: '姓名' },
]
const optionsSpan = {
  border: true,
  rowkey: 'id',
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  spanMethod: ({ rowIndex, columnIndex }: any) => {
    if (columnIndex !== 0) return [1, 1]
    if (rowIndex === 0) return [2, 1]
    if (rowIndex === 1) return [0, 0]
    return [1, 1]
  },
}

// P1-2d-2b：行按钮条件显隐。visibleWhen（真值 = 可见；模型 { ...row, row }）与旧 hidden（布尔 / 函数）并存。
const rowsVisibleWhen = [
  { id: 1, name: '待审行', status: 'pending' },
  { id: 2, name: '已批行', status: 'approved' },
  { id: 3, name: '已关行', status: 'closed' },
]
const visibleWhenBtns = [
  { name: '审批', type: 'primary', key: 'approve', visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] }, clickEvent: () => {} },
  { name: '查看', type: 'primary', key: 'view', visibleWhen: { '!=': [{ var: 'status' }, 'closed'] }, clickEvent: () => {} },
  { name: '编辑', type: 'primary', key: 'edit', hidden: (row: { status: string }) => row.status === 'closed', clickEvent: () => {} },
  { name: '删除', type: 'danger', key: 'delete', hidden: true, clickEvent: () => {} },
]
const columnsVisibleWhen = [
  { prop: 'name', label: '姓名' },
  { prop: 'operate', label: '操作', btns: visibleWhenBtns },
]

const rows3 = [{ name: '张三', province: '浙江', city: '杭州' }]
const columns3Level = [
  {
    label: '基本信息',
    groups: [
      { prop: 'name', label: '姓名' },
      {
        label: '地址',
        groups: [
          { prop: 'province', label: '省份' },
          { prop: 'city', label: '城市' },
        ],
      },
    ],
  },
]
</script>

<style scoped>
.parity {
  padding: 16px;
}
.parity__title {
  font-size: 16px;
  margin: 0 0 12px;
}
.parity__case {
  margin-bottom: 24px;
}
.parity__case h3 {
  font-size: 13px;
  margin: 0 0 8px;
  color: #666;
}
</style>

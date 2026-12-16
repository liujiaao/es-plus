<template>
  <div class="parity-fixture" style="padding: 16px">
    <h2 style="font-size: 16px; margin: 0 0 12px">三端行为矩阵 · 操作列（D1）</h2>

    <!-- 与 vue3/antdv 的 ParityApp 同一份配置：两种 prop 写法都必须渲染出行内按钮。
         vue2 单独一个 fixture（Vue 2 运行时），但断言与 spec 是同一套。 -->
    <section id="case-operate" style="margin-bottom: 24px">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">prop: 'operate' + btns</h3>
      <es-table :columns="columnsOperate" :options="options" :data-source="rows" />
    </section>

    <section id="case-action" style="margin-bottom: 24px">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">prop: 'action' + btns</h3>
      <es-table :columns="columnsAction" :options="options" :data-source="rows" />
    </section>

    <section id="case-plain-action">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">
        prop: 'action' 无 btns（审计日志式业务字段）
      </h3>
      <es-table :columns="columnsPlainAction" :options="options" :data-source="rows" />
    </section>

    <!-- D3：三层多级表头（与 table/src/ParityApp.vue 同形） -->
    <section id="case-header-3level" style="margin-top: 24px">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">三层多级表头</h3>
      <es-table :columns="columns3Level" :options="options" :data-source="rows3" />
    </section>

    <!-- D4：函数式 spanMethod（与 table/src/ParityApp.vue 同形） -->
    <section id="case-span-method" style="margin-top: 24px">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">函数式 spanMethod 合并单元格</h3>
      <es-table :columns="columnsSpan" :options="optionsSpan" :data-source="rowsSpan" />
    </section>

    <!-- P1-2d-2b：行按钮条件显隐（visibleWhen JSONLogic + 旧 hidden 布尔/函数）真实浏览器回归。 -->
    <section id="case-visible-when" style="margin-top: 24px">
      <h3 style="font-size: 13px; margin: 0 0 8px; color: #666">visibleWhen / hidden 行按钮条件显隐</h3>
      <es-table :columns="columnsVisibleWhen" :options="options" :data-source="rowsVisibleWhen" />
    </section>
  </div>
</template>

<script>
// 三端行为矩阵（WP-C1）第 1 批：操作列的两种写法，在 vue2 + Element UI 上跑一遍。
// 与 table/src/ParityApp.vue 逐字段同构 —— 差异只允许来自 UI 库与渲染器包。
export default {
  name: 'ParityApp',
  data() {
    const rows = [
      { id: 1, name: '用户1', action: '登录' },
      { id: 2, name: '用户2', action: '新增' },
      { id: 3, name: '用户3', action: '删除' },
    ]
    const btns = [
      { name: '处理', type: 'primary', clickEvent: () => {} },
      { name: '删除', type: 'danger', clickEvent: () => {} },
    ]
    return {
      rows,
      options: { border: true, rowkey: 'id' },
      columnsOperate: [{ prop: 'name', label: '姓名' }, { prop: 'operate', label: '操作', btns }],
      columnsAction: [{ prop: 'name', label: '姓名' }, { prop: 'action', label: '操作', btns }],
      columnsPlainAction: [
        { prop: 'name', label: '姓名' },
        { prop: 'action', label: '操作类型' },
      ],
      // D4：把 dept 相同的前两行合并成一个跨 2 行的单元格。
      rowsSpan: [
        { id: 1, dept: '研发部', name: '张三' },
        { id: 2, dept: '研发部', name: '李四' },
        { id: 3, dept: '市场部', name: '王五' },
      ],
      columnsSpan: [
        { prop: 'dept', label: '部门' },
        { prop: 'name', label: '姓名' },
      ],
      optionsSpan: {
        border: true,
        rowkey: 'id',
        spanMethod: ({ rowIndex, columnIndex }) => {
          if (columnIndex !== 0) return [1, 1]
          if (rowIndex === 0) return [2, 1]
          if (rowIndex === 1) return [0, 0]
          return [1, 1]
        },
      },
      // P1-2d-2b：行按钮条件显隐。visibleWhen（真值 = 可见；模型 { ...row, row }）与旧 hidden（布尔 / 函数）并存。
      rowsVisibleWhen: [
        { id: 1, name: '待审行', status: 'pending' },
        { id: 2, name: '已批行', status: 'approved' },
        { id: 3, name: '已关行', status: 'closed' },
      ],
      visibleWhenBtns: [
        { name: '审批', type: 'primary', key: 'approve', visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] } },
        { name: '查看', type: 'primary', key: 'view', visibleWhen: { '!=': [{ var: 'status' }, 'closed'] } },
        { name: '编辑', type: 'primary', key: 'edit', hidden: (row) => row.status === 'closed' },
        { name: '删除', type: 'danger', key: 'delete', hidden: true },
      ],
      columnsVisibleWhen: [
        { prop: 'name', label: '姓名' },
        { prop: 'operate', label: '操作', btns: [] },
      ],
      // D3：三层（分组 → 分组 → 叶子）。
      rows3: [{ name: '张三', province: '浙江', city: '杭州' }],
      columns3Level: [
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
      ],
    }
  },
  created() {
    // visibleWhenBtns 依赖 data 初始化后的引用；在 created 里绑定给 columnsVisibleWhen。
    this.columnsVisibleWhen[1].btns = this.visibleWhenBtns
  },
  mounted() {
    window.__fixtureReady = true
  },
}
</script>

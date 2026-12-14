// 本文件由 scripts/gen-component-boundaries.mjs 生成，请勿手改。
// 源：scripts/renderer-contract.mjs 的 deviation / knownGaps（三端契约单源）
export default {
  "generatedFrom": "scripts/renderer-contract.mjs",
  "total": 15,
  "unmapped": [],
  "byComponent": {
    "es-form": [
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "FORM_RENDER",
        "key": "ColorPicker",
        "renderer": "antdv",
        "reason": "Ant Design Vue 无 ColorPicker，降级为原生 <input type=\"color\">（丢失 alpha/predefine/history，且不触发 a-form-item 校验）"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "FORM_RENDER",
        "key": "TreeSelect",
        "renderer": "vue2",
        "reason": "Element UI 无树选择器：降级为 el-cascader + props.checkStrictly/emitPath:false —— 同一份「树形数据 + 可选任意层级 + 值是该节点 value」语义由 el-cascader 提供；差异是展开交互按级联列而非树节点展示（数据结构与 v-model 语义一致）。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "FORM_RENDER",
        "key": "Autocomplete",
        "renderer": "vue3",
        "reason": "Autocomplete 的语义是「在选项集上边输边筛、model 存选中项的 value」——与 Select 完全一致，故复用 ElSelect + filterable，而不是 ElAutocomplete（后者的 model 是显示文本，会让 dataOptions 的 value 语义在三端分叉）。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "FORM_RENDER",
        "key": "Autocomplete",
        "renderer": "vue2",
        "reason": "同 vue3：复用 el-select + filterable（Element UI 2.x 没有 el-autocomplete，而 el-select 的过滤语义与 dataOptions 的 value 契约一致）。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "FORM_RENDER",
        "key": "Autocomplete",
        "renderer": "antdv",
        "reason": "同 vue3：复用 a-select + showSearch（a-auto-complete 的 model 是输入文本，与 dataOptions 的 value 契约冲突）。"
      }
    ],
    "es-table": [
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "groups:default",
        "renderer": "antdv",
        "reason": "antdv 默认列适配器递归任意层 groups；vue3/vue2 默认只展 1 层（孙列被丢弃）。跨端给 <2 级表头才三端一致。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "expandConfig:column",
        "renderer": "antdv",
        "reason": "antdv 默认引擎只取其**第一个** type:'expand' 列的 expandConfig 作为整表展开内容；vue3/vue2 逐列消费。多展开列时 antdv 只认首个。"
      },
      {
        "kind": "knownGap",
        "kindLabel": "已知限制",
        "contract": "COLUMN",
        "key": "permissionValue:column",
        "renderer": "vue3",
        "reason": "权限过滤只作用于顶层 columns；groups 的子列从不被 hidCol/permissionValue 过滤（三端一致，非跨端差异）。"
      },
      {
        "kind": "knownGap",
        "kindLabel": "已知限制",
        "contract": "COLUMN",
        "key": "permissionValue:column",
        "renderer": "vue2",
        "reason": "权限过滤只作用于顶层 columns；groups 的子列从不被 hidCol/permissionValue 过滤（三端一致，非跨端差异）。"
      },
      {
        "kind": "knownGap",
        "kindLabel": "已知限制",
        "contract": "COLUMN",
        "key": "permissionValue:column",
        "renderer": "antdv",
        "reason": "权限过滤只作用于顶层 columns；groups 的子列从不被 hidCol/permissionValue 过滤（三端一致，非跨端差异）。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "merge:rows",
        "renderer": "antdv",
        "reason": "a-table **没有** span-method 通道，antdv 默认引擎把 mergeConfig 翻成**列级 customCell**（`(record, rowIndex) => ({ rowSpan, colSpan })`，rowSpan:0 = 该格被合并掉）；vue3/vue2 走 el-table 的 `span-method`。机制不同但语义同源 —— 三端都由 core 求值，跨端一致。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "merge:rows-engines",
        "renderer": "vue2",
        "reason": "vxe v3 的合并回调键名是 `spanMethod`（v4 改名为 `mergeMethod`）；vue2 的 vxe-engine 按 v3 键名发射，vue3/antdv 按 v4 键名 `mergeMethod`。三端都复用 core 的 buildRowSpanMethod，语义一致。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "column:ellipsis",
        "renderer": "antdv",
        "reason": "a-table 的列 ellipsis 是 CSS 省略 + 浏览器原生 title 提示；el-table 的 show-overflow-tooltip 与 vxe 的 showOverflow:'tooltip' 是带浮层的 tooltip。**可见效果等价**（截断 + 悬停看全文），但浮层组件不同 —— 这是 a-table 没有对应 prop 导致的机制差异，非语义差异。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "COLUMN",
        "key": "column:defaultSort",
        "renderer": "antdv",
        "reason": "a-table 没有整表 default-sort，默认排序状态只能落在列上的 `defaultSortOrder`（ascend/descend）；el-table 走 `default-sort`（ascending/descending）。同样地，antd 在列无 sorter 时忽略 defaultSortOrder，与 el-table 的「列需 sortable」同构 —— 组件不硬塞 sorter，保持三端「只对可排序列生效」一致。"
      },
      {
        "kind": "deviation",
        "kindLabel": "有意差异",
        "contract": "EMIT",
        "key": "es-table",
        "renderer": "vue2",
        "reason": "Vue 2 引擎有意移除 update:dataSource 回传：httpRequest 模式下数据落在内部 tableData，props.dataSource 恒为空（component.vue 注释自述）。保留单向 :data-source 输入；片段/SFC 生成器同步改发单向绑定（F7）。（涉及：update:dataSource）"
      }
    ]
  }
}

<template>
  <div class="playground-page">
    <div class="playground-header">
      <h1 class="playground-title">{{ t('playground.title') }}</h1>
      <p class="playground-desc">{{ t('playground.description') }}</p>
      <!--
        来自子站的 iframe 会带 ?renderer=antdv|vue2（S15）：明确告诉读者
        「你在看的是 Element Plus 运行时，但配置三端通用」，避免误以为本站教程只适用一端。
      -->
      <p v-if="rendererFrom" class="playground-from">
        {{ rendererFrom }}
      </p>
    </div>
    
    <div class="playground-container">
      <div class="playground-toolbar">
        <!-- EP 3.0 起 el-radio-button 的 `label` 不再充当 value（会打印弃用告警），改用 value -->
        <el-radio-group v-model="activeComponent" size="large">
          <el-radio-button value="es-form">EsForm</el-radio-button>
          <el-radio-button value="es-table">EsTable</el-radio-button>
          <el-radio-button value="use-dialog">useDialog</el-radio-button>
          <!-- S15：整页 CRUD 演练 —— 表单 + 表格 + 弹窗三件套在同一份配置里联动，
               单独看三个组件永远看不出「联动」这件事。 -->
          <el-radio-button value="es-crud-page">EsCrudPage</el-radio-button>
        </el-radio-group>
      </div>
      
      <div class="playground-content">
        <!-- EsForm Playground -->
        <div v-if="activeComponent === 'es-form'" class="playground-panel">
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.configPanel') }}</h3>
            <div class="config-area">
              <el-form label-position="top">
                <el-form-item :label="t('playground.formItems')">
                  <div class="monaco-wrapper">
                    <VueMonacoEditor
                      v-model:value="formConfigCode"
                      language="json"
                      :options="monacoOptions"
                      :theme="monacoTheme"
                      path="form-items.json"
                      height="360px"
                    />
                  </div>
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" @click="applyFormConfig">{{ t('playground.applyConfig') }}</el-button>
                  <el-button @click="resetFormConfig">{{ t('playground.reset') }}</el-button>
                </el-form-item>
                <!-- 校验未通过时内联给出**具体哪个字段错**，而不是只弹一句"应用成功" -->
                <div v-if="formConfigError" class="invalid-hint">{{ formConfigError }}</div>
              </el-form>
            </div>
          </div>
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.previewPanel') }}</h3>
            <div class="preview-area">
              <es-form
                :model="formModel"
                :form-item-list="formItems"
                :layout-form-props="formLayout"
                :config-btn="formBtns"
              />
              <div v-if="formResult" class="result-box">
                <h4>{{ t('playground.submitResult') }}</h4>
                <pre>{{ JSON.stringify(formResult, null, 2) }}</pre>
              </div>
            </div>
          </div>
        </div>
        
        <!-- EsTable Playground -->
        <div v-if="activeComponent === 'es-table'" class="playground-panel">
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.configPanel') }}</h3>
            <div class="config-area">
              <el-form label-position="top">
                <el-form-item :label="t('playground.tableColumns')">
                  <div class="monaco-wrapper">
                    <VueMonacoEditor
                      v-model:value="tableConfigCode"
                      language="json"
                      :options="monacoOptions"
                      :theme="monacoTheme"
                      path="table-columns.json"
                      height="280px"
                    />
                  </div>
                </el-form-item>
                <el-form-item :label="t('playground.tableData')">
                  <div class="monaco-wrapper">
                    <VueMonacoEditor
                      v-model:value="tableDataCode"
                      language="json"
                      :options="monacoOptions"
                      :theme="monacoTheme"
                      path="table-data.json"
                      height="200px"
                    />
                  </div>
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" @click="applyTableConfig">{{ t('playground.applyConfig') }}</el-button>
                  <el-button @click="resetTableConfig">{{ t('playground.reset') }}</el-button>
                </el-form-item>
                <div v-if="tableConfigError" class="invalid-hint">{{ tableConfigError }}</div>
              </el-form>
            </div>
          </div>
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.previewPanel') }}</h3>
            <div class="preview-area">
              <es-table
                :data-source="tableData"
                :columns="tableColumns"
                :options="{ border: true }"
              />
            </div>
          </div>
        </div>
        
        <!-- useDialog Playground -->
        <!--
          EsCrudPage 演练（S15）：查询表单 + 表格 + 弹窗共用一份配置。
          这是本库最核心的「联动」卖点 —— 三个组件单独看都简单，难点在它们之间
          的 query/table/form 契约，所以这一档给的是**整页配置**而不是单组件配置。
        -->
        <div v-if="activeComponent === 'es-crud-page'" class="playground-panel">
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.configPanel') }}</h3>
            <div class="config-area">
              <el-form label-position="top">
                <el-form-item :label="t('playground.crudConfig')">
                  <div class="monaco-wrapper">
                    <VueMonacoEditor
                      v-model:value="crudConfigCode"
                      language="json"
                      :options="monacoOptions"
                      :theme="monacoTheme"
                      path="crud-config.json"
                      height="420px"
                    />
                  </div>
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" @click="applyCrudConfig">{{ t('playground.applyConfig') }}</el-button>
                  <el-button @click="resetCrudConfig">{{ t('playground.reset') }}</el-button>
                </el-form-item>
                <div v-if="crudConfigError" class="invalid-hint">{{ crudConfigError }}</div>
              </el-form>
            </div>
          </div>
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.previewPanel') }}</h3>
            <div class="preview-area">
              <es-crud-page
                :schema="crudSchema"
                :http-request="crudHttpRequest"
                @query="onCrudQuery"
              />
            </div>
          </div>
        </div>

        <div v-if="activeComponent === 'use-dialog'" class="playground-panel">
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.configPanel') }}</h3>
            <div class="config-area">
              <el-form label-position="top">
                <el-form-item :label="t('playground.dialogConfig')">
                  <div class="js-mode-hint">
                    <el-icon><InfoFilled /></el-icon>
                    <span>{{ t('playground.dialogHint') }}</span>
                  </div>
                  <div class="monaco-wrapper">
                    <VueMonacoEditor
                      v-model:value="dialogConfigCode"
                      language="javascript"
                      :options="monacoOptions"
                      :theme="monacoTheme"
                      path="dialog-config.js"
                      height="280px"
                    />
                  </div>
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" @click="openPlaygroundDialog">{{ t('playground.openDialog') }}</el-button>
                  <el-button @click="resetDialogConfig">{{ t('playground.reset') }}</el-button>
                </el-form-item>
              </el-form>
            </div>
          </div>
          <div class="panel-section">
            <h3 class="panel-title">{{ t('playground.codePreview') }}</h3>
            <div class="preview-area code-preview">
              <div v-if="!dialogConfigValid" class="invalid-hint">{{ t('playground.syntaxError') }}：{{ dialogParseError }}</div>
              <pre class="hljs"><code class="language-javascript">{{ dialogPreviewCode }}</code></pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, h, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { InfoFilled } from '@element-plus/icons-vue'
import { EsForm, EsTable, EsCrudPage, useDialog } from 'es-plus'

const { t } = useI18n()

// S15：来自子站 iframe 的 ?renderer=（主站是 hash 路由，query 在 hash 里 → 用 route.query）
const PLAYGROUND_RENDERER_LABEL = {
  antdv: 'Ant Design Vue',
  vue2: 'Vue 2 + Element UI',
  vue3: 'Vue 3 + Element Plus',
}
const playgroundRoute = useRoute()
const rendererFrom = computed(() => {
  const r = String(playgroundRoute.query.renderer ?? '')
  const label = PLAYGROUND_RENDERER_LABEL[r]
  return label
    ? `你从 ${label} 端过来 —— 本演练场运行在 Vue 3 + Element Plus 上，` +
        `但配置与你在 ${label} 端写的完全一致（三端通用）。`
    : ''
})

// ─── EsCrudPage 演练（S15）───────────────────────────────────────────────
// 这是整页配置：查询表单 + 表格列 + 弹窗，共用一份 schema。
// 三个组件单独演示永远看不出「联动」，所以这一档给的是**整页**。
const CRUD_DEFAULT_SCHEMA = {
  // 查询表单
  formItems: [
    { prop: 'keyword', label: '关键字', formtype: 'Input', span: 8, placeholder: '订单号 / 客户名' },
    {
      prop: 'status',
      label: '状态',
      formtype: 'Select',
      span: 8,
      dataOptions: [
        { label: '待处理', value: 0 },
        { label: '进行中', value: 1 },
        { label: '已完成', value: 2 },
      ],
    },
    { prop: 'owner', label: '负责人', formtype: 'Input', span: 8 },
  ],
  // 表格列（含操作列由 schema.tableBtns 驱动）
  columns: [
    { prop: 'orderNo', label: '订单号', width: 160 },
    { prop: 'customer', label: '客户', width: 120 },
    { prop: 'amount', label: '金额', width: 110, formatter: (row) => '¥' + Number(row.amount).toFixed(2) },
    {
      prop: 'status',
      label: '状态',
      width: 110,
      dataOptions: [
        { label: '待处理', value: 0, tagType: 'info' },
        { label: '进行中', value: 1, tagType: 'warning' },
        { label: '已完成', value: 2, tagType: 'success' },
      ],
    },
    { prop: 'owner', label: '负责人', width: 120 },
  ],
  // 行操作 + 工具栏按钮（点新增/编辑会走弹窗，弹窗表单项来自 formItems 的约定）
  tableOptions: {
    border: true,
    stripe: true,
    /**
     * 响应字段映射（D8 的 configTableOut）：不配它，EsTable **不会猜**响应里哪个是数组 ——
     * 直接返回空。所以 Playground 里显式映射 { data → 表格, total → 总数 }，
     * 读者换自己接口时改这两行即可。这也是上线检查清单里「必须配」的一项。
     */
    configTableOut: { tableData: 'data', total: 'total' },
  },
}

const crudConfigCode = ref(JSON.stringify(CRUD_DEFAULT_SCHEMA, null, 2))
const crudConfig = ref(JSON.parse(crudConfigCode.value))
const crudConfigError = ref('')

/** 应用配置：解析失败时给出**具体**错误位置，而不是只提示"格式错误" */
const applyCrudConfig = () => {
  try {
    crudConfig.value = JSON.parse(crudConfigCode.value)
    crudConfigError.value = ''
  } catch (e) {
    crudConfigError.value = '配置不是合法 JSON：' + e.message
  }
}
const resetCrudConfig = () => {
  crudConfigCode.value = JSON.stringify(CRUD_DEFAULT_SCHEMA, null, 2)
  crudConfig.value = JSON.parse(crudConfigCode.value)
  crudConfigError.value = ''
}

/**
 * Playground 用内存数据充当接口（不接后端）：
 * 这样「查询表单 → 表格」的联动能完整跑通，且演示的是**同一个 httpRequest 契约**，
 * 读者把自己的接口换成这个函数即可。
 */
const CRUD_ROWS = [
  { id: 1, orderNo: 'ORD-1001', customer: '张三', amount: 6999, status: 2, owner: '李雷' },
  { id: 2, orderNo: 'ORD-1002', customer: '李四', amount: 1299, status: 1, owner: '韩梅梅' },
  { id: 3, orderNo: 'ORD-1003', customer: '王五', amount: 458, status: 0, owner: '李雷' },
  { id: 4, orderNo: 'ORD-1004', customer: '赵六', amount: 8899, status: 2, owner: '张伟' },
]

/**
 * EsCrudPage 的 schema 真实键名（见 packages/vue3/.../es-crud-page/src/types.ts）：
 * `formItems` / `columns`（**必填**）/ `tableOptions` / `operationColumn`。
 * 第一版写成 `tableOpts` 且 columns 兜底为空 —— 结果表格渲染 0 行，
 * 而 vite 构建不报错（模板只引用变量名），只有浏览器里才看得出来。
 */
const crudSchema = computed(() => ({
  ...crudConfig.value,
  formItems: crudConfig.value.formItems ?? [],
  columns: crudConfig.value.columns ?? [],
  tableOptions: {
    border: true,
    stripe: true,
    configTableOut: { tableData: 'data', total: 'total' },
    ...(crudConfig.value.tableOptions ?? {}),
  },
}))

const crudHttpRequest = async (params) => {
  const kw = String(params?.keyword ?? '').trim()
  const status = params?.status
  const owner = String(params?.owner ?? '').trim()
  let rows = CRUD_ROWS
  if (kw) rows = rows.filter((r) => r.orderNo.includes(kw) || r.customer.includes(kw))
  if (status !== undefined && status !== '' && status !== null) {
    rows = rows.filter((r) => r.status === Number(status))
  }
  if (owner) rows = rows.filter((r) => r.owner.includes(owner))
  return { data: rows, total: rows.length }
}

const onCrudQuery = (model) => {
  // 只做提示，实际查询由 httpRequest 完成 —— 演示「事件可用」而不改变数据流
  void model
}

import { VueMonacoEditor, loader } from '@guolao/vue-monaco-editor'
import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker'
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker'
import { useThemeStore } from '@/stores/theme'
import esFormSchema from '@/schemas/es-form.schema.json'
import esTableColumnsSchema from '@/schemas/es-table-columns.schema.json'
import esTableDataSchema from '@/schemas/es-table-data.schema.json'
import { validateTableColumns } from '@/utils/validate-table-columns'

// Wire monaco-editor to a Vite-bundled worker and feed the local instance
// to @guolao/vue-monaco-editor's loader. Without this, the loader pulls
// monaco from a CDN at runtime — which silently fails behind GFW and
// leaves the editor blank.
self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new JsonWorker()
    // 'javascript' / 'typescript' both route through the TS worker — without
    // it Monaco fires `getSyntacticDiagnostics` / `provideInlayHints` etc and
    // gets back "Missing requestHandler" errors that flood the console.
    if (label === 'javascript' || label === 'typescript') return new TsWorker()
    return new EditorWorker()
  },
}
loader.config({ monaco })

const themeStore = useThemeStore()
const monacoTheme = computed(() => (themeStore.isDark ? 'vs-dark' : 'vs'))
const monacoOptions = {
  minimap: { enabled: false },
  fontSize: 13,
  tabSize: 2,
  scrollBeyondLastLine: false,
  formatOnPaste: true,
  automaticLayout: true,
}

onMounted(() => {
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    allowComments: false,
    schemas: [
      {
        uri: 'https://main.esplus-ai.com/schemas/es-form.schema.json',
        fileMatch: ['form-items.json'],
        schema: esFormSchema,
      },
      {
        uri: 'https://main.esplus-ai.com/schemas/es-table-columns.schema.json',
        fileMatch: ['table-columns.json'],
        schema: esTableColumnsSchema,
      },
      {
        uri: 'https://main.esplus-ai.com/schemas/es-table-data.schema.json',
        fileMatch: ['table-data.json'],
        schema: esTableDataSchema,
      },
    ],
  })
})

const activeComponent = ref('es-form')

// EsForm Playground
const defaultFormItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 12 },
  { prop: 'age', label: '年龄', formtype: 'Input', span: 12, attrs: { type: 'number' } },
  { prop: 'email', label: '邮箱', formtype: 'Input', span: 24 }
]

const formModel = ref({ name: '', age: '', email: '' })
const formItems = ref([...defaultFormItems])
const formLayout = ref({ formLayProps: { labelWidth: '80px' } })
const formResult = ref(null)
const formConfigCode = ref(JSON.stringify(defaultFormItems, null, 2))
/** 应用配置时的校验问题（非空则内联提示，且不应用） */
const formConfigError = ref('')

/**
 * 「应用配置」前的校验。
 *
 * 此前三条 apply 路径只做 `JSON.parse` —— 于是「**语法合法但 schema 非法**」的配置
 * 会弹出绿色「配置已应用」，然后**静默出错**：例如 formtype 写成不存在的值，
 * 三端渲染器里 vue3 / vue2 的 use-form-inputs 会把未知 formtype 映射成 `() => null`
 * （什么都不渲染、零告警），用户看到的是"应用成功了，但那个字段不见了"。
 *
 * 这里用两个来源做校验，不引入任何新的校验器、也不手写控件清单：
 *  1. **从单源 schema 推导**：monaco 之所以能画红波浪线，是因为编辑器的 schema 已经
 *     接的是本站生成的 es-form.schema.json。表单字段的 `items.properties.formtype.enum`
 *     就是那 14 种合法控件 —— 直接读它做同步校验，正好覆盖"静默不渲染"这个失效模式。
 *  2. **monaco 已算好的 markers**：schema/语法层面的其余问题（类型、未知字段…）由
 *     JSON 语言服务给出，这里只读取，不重复实现。
 *
 * 注意 markers 由 worker 异步计算，刚粘贴就立刻点「应用」的极端情况下可能还没算完；
 * 所以同步的 formtype 校验是必需的兜底，而不是冗余。
 */
const formTypeEnum = () => esFormSchema?.items?.properties?.formtype?.enum ?? []

/** 同步校验：返回人类可读的问题列表（空 = 通过） */
function validateFormItems(items) {
  if (!Array.isArray(items)) return [`配置必须是数组，当前是 ${typeof items}`]
  const allowed = formTypeEnum()
  const problems = []
  items.forEach((it, i) => {
    const where = `第 ${i + 1} 个字段（${it?.label || it?.prop || '未命名'}）`
    if (!it || typeof it !== 'object') {
      problems.push(`${where}：不是对象`)
      return
    }
    if (!it.prop) problems.push(`${where}：缺少 prop`)
    if (!it.formtype) {
      problems.push(`${where}：缺少 formtype`)
    } else if (!allowed.includes(it.formtype)) {
      problems.push(
        `${where}：formtype「${it.formtype}」不是合法控件类型（合法值：${allowed.join('、')}）`,
      )
    }
  })
  return problems
}

/** 读取 monaco 已计算出的错误 marker（schema / 语法），用于补充 formtype 之外的校验 */
function editorErrors(pathSuffix) {
  const model = monaco.editor.getModels().find((m) => m.uri.path.endsWith(pathSuffix))
  if (!model) return []
  return monaco.editor
    .getModelMarkers({ resource: model.uri })
    .filter((m) => m.severity === 8 /* MarkerSeverity.Error */)
    .map((m) => m.message)
}

const applyFormConfig = () => {
  let parsed
  try {
    parsed = JSON.parse(formConfigCode.value)
  } catch (e) {
    formConfigError.value = t('playground.jsonError')
    ElMessage.error(t('playground.jsonError'))
    return
  }
  const problems = [...validateFormItems(parsed), ...editorErrors('form-items.json')]
  if (problems.length) {
    formConfigError.value = problems.join('；')
    ElMessage.error(t('playground.configInvalid'))
    return
  }
  formConfigError.value = ''
  formItems.value = parsed
  ElMessage.success(t('playground.configApplied'))
}

const resetFormConfig = () => {
  formConfigCode.value = JSON.stringify(defaultFormItems, null, 2)
  formItems.value = [...defaultFormItems]
  formModel.value = { name: '', age: '', email: '' }
  formResult.value = null
}

// EsForm 不对外派发 confirm / reset 事件 —— 按钮动作写在 configBtn 的 click 里。
// 此前这里绑的是 @confirm / @reset，永远不会触发，「提交结果」面板从未出现过。
const formBtns = computed(() => [
  {
    name: t('playground.submit'),
    type: 'primary',
    key: 'submit',
    click: async (model, formRef) => {
      try {
        await formRef?.validate?.()
      } catch {
        return
      }
      formResult.value = { ...model }
    },
  },
  {
    name: t('playground.reset'),
    key: 'reset-form',
    click: (_model, formRef) => {
      formRef?.resetFields?.()
      formResult.value = null
    },
  },
])

// EsTable Playground
const defaultTableColumns = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'age', label: '年龄', width: 100 },
  { prop: 'address', label: '地址' }
]

const defaultTableData = [
  { name: '张三', age: 28, address: '北京市' },
  { name: '李四', age: 32, address: '上海市' },
  { name: '王五', age: 24, address: '广州市' }
]

const tableColumns = ref([...defaultTableColumns])
const tableData = ref([...defaultTableData])
const tableConfigCode = ref(JSON.stringify(defaultTableColumns, null, 2))
const tableConfigError = ref('')
const tableDataCode = ref(JSON.stringify(defaultTableData, null, 2))

/** 合法列键来自本站生成的 schema（与 monaco 语言服务同源，不手写清单）。 */
const tableColumnKeys = Object.keys(esTableColumnsSchema?.items?.properties ?? {})

const applyTableConfig = () => {
  let cols
  let rows
  try {
    cols = JSON.parse(tableConfigCode.value)
    rows = JSON.parse(tableDataCode.value)
  } catch (e) {
    tableConfigError.value = t('playground.jsonError')
    ElMessage.error(t('playground.jsonError'))
    return
  }
  // 同步兜底：拼错的列键 / 缺 prop-key 会静默渲染出异常列（与 formtype 同类失效），
  // 不能只等 monaco 的异步 markers。其余类型/嵌套问题仍由 markers 覆盖。
  const problems = validateTableColumns(cols, tableColumnKeys)
  if (!Array.isArray(rows)) problems.push('数据必须是数组')
  problems.push(...editorErrors('table-columns.json'), ...editorErrors('table-data.json'))
  if (problems.length) {
    tableConfigError.value = problems.join('；')
    ElMessage.error(t('playground.configInvalid'))
    return
  }
  tableConfigError.value = ''
  tableColumns.value = cols
  tableData.value = rows
  ElMessage.success(t('playground.configApplied'))
}

const resetTableConfig = () => {
  tableConfigCode.value = JSON.stringify(defaultTableColumns, null, 2)
  tableDataCode.value = JSON.stringify(defaultTableData, null, 2)
  tableColumns.value = [...defaultTableColumns]
  tableData.value = [...defaultTableData]
}

// useDialog Playground — JS 模式
// 用户直接写一个对象字面量（不带外层括号），Playground 用 new Function 求值
const defaultDialogCode = `{
  title: '提示',
  width: '400px',
  render: (h) => h('div', { style: 'padding: 20px' }, '这是一个弹窗内容'),
  configBtn: [
    { name: '取消', click: (_, { close }) => close() },
    { name: '确定', type: 'primary', click: (_, { close }) => {
      ElMessage.success('点击了确认')
      close()
    } }
  ]
}`

const dialogConfigCode = ref(defaultDialogCode)
const dialogParseError = ref('')

// 把字符串求值成对象。注入 ElMessage 让 configBtn 的 click 之类能直接用提示。
const evalDialogConfig = (code) => {
  try {
    const fn = new Function('ElMessage', 'return (' + code + ')')
    const obj = fn(ElMessage)
    if (!obj || typeof obj !== 'object') {
      throw new Error('表达式必须求值为对象')
    }
    dialogParseError.value = ''
    return obj
  } catch (e) {
    dialogParseError.value = (e && e.message) || String(e)
    return null
  }
}

const parsedDialogConfig = computed(() => evalDialogConfig(dialogConfigCode.value))
const dialogConfigValid = computed(() => parsedDialogConfig.value !== null)

const resetDialogConfig = () => {
  dialogConfigCode.value = defaultDialogCode
}

const openPlaygroundDialog = () => {
  const config = parsedDialogConfig.value
  if (!config) {
    ElMessage.error(t('playground.syntaxError') + '：' + dialogParseError.value)
    return
  }
  const dialog = useDialog()
  dialog(config)
}

// 代码预览：把用户写的对象字面量直接拼到 dialog(...) 里
const dialogPreviewCode = computed(() => {
  return `import { useDialog } from '@es-plus/vue3'

const dialog = useDialog()

dialog(${dialogConfigCode.value})`
})
// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
// 放在脚本末尾不影响求值 —— ESM 的 import 声明会被提升，这样文件级注释与 import 分组都不被打断。
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('playground')
</script>

<style lang="scss" scoped>
.playground-page {
  padding: 24px;
  max-width: 1600px;
  margin: 80px auto;
}

/* 与 AiCrud 页头同一套语言：浅色卡 + 顶部品牌雾面 + 圆角描边。
   此前是一条居中的大字 + 一条分隔线，和下面的工作区没有「页头 / 工具」之分。 */
.playground-header {
  position: relative;
  margin-bottom: var(--es-space-6);
  padding: var(--es-space-6);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-lg);
  text-align: center;
  background:
    radial-gradient(720px 220px at 50% 0%, rgba(59, 130, 246, 0.12), rgba(59, 130, 246, 0) 70%),
    var(--es-bg);
}

.playground-title {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-4xl);
  line-height: var(--es-leading-tight);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--es-text-primary);
}

.playground-desc {
  margin: 0;
  font-size: var(--es-text-md);
  color: var(--es-text-secondary);
}

.playground-toolbar {
  display: flex;
  justify-content: center;
  margin-bottom: 24px;
}

.playground-content {
  background-color: var(--bg-color);
  border-radius: 8px;
  border: 1px solid var(--border-color-lighter);
  overflow: hidden;
}

.playground-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 600px;
}

.panel-section {
  padding: 24px;
  
  &:first-child {
    border-right: 1px solid var(--border-color-lighter);
    background-color: var(--fill-color-light);
  }
}

.panel-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 20px;
  color: var(--text-color-primary);
}

.config-area {
  .monaco-wrapper {
    width: 100%;
    border: 1px solid var(--el-border-color, var(--border-color-lighter));
    border-radius: 4px;
    overflow: hidden;
  }

  :deep(.el-form-item__content) {
    width: 100%;
    display: block;
  }

  :deep(.monaco-editor) {
    .overflow-guard {
      border-radius: 4px;
    }
  }
}

.preview-area {
  min-height: 400px;

  &.code-preview {
    background-color: var(--es-code-bg);
    border-radius: 4px;
    padding: 16px;
  }
}

.invalid-hint {
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--es-warning-text);
  background-color: var(--es-warning-tint);
  border: 1px solid #fec84b;
  border-radius: 4px;
  word-break: break-all;
}

.js-mode-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 8px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-color-regular);
  background-color: var(--fill-color-light);
  border-left: 3px solid var(--primary-color);
  border-radius: 4px;

  .el-icon {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--primary-color);
  }

  code {
    padding: 1px 4px;
    font-size: 11px;
    background-color: var(--fill-color);
    border-radius: 3px;
    font-family: 'SFMono-Regular', Consolas, monospace;
  }
}

.result-box {
  margin-top: 24px;
  padding: 16px;
  background-color: var(--es-bg-subtle);
  border-radius: 4px;
  
  h4 {
    margin-bottom: 12px;
    color: var(--es-text-regular);
  }
  
  pre {
    margin: 0;
    font-size: 13px;
    color: var(--es-brand-strong);
  }
}

@media (max-width: 1200px) {
  .playground-panel {
    grid-template-columns: 1fr;
  }
  
  .panel-section:first-child {
    border-right: none;
    border-bottom: 1px solid var(--border-color-lighter);
  }
}
</style>

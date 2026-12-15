<!--
  ADV 适配器：EsCrudPage CRUD 编排组件（对齐 @es-plus/vue3 es-crud-page.vue）

  - 查询/重置由 EsForm 内部 triggerEvent 联动表格（单次请求），EsCrudPage 不监听 @confirm/@reset
  - 弹窗 render 接收 inst 参数，用 inst.registerRef 注册表单到 dialog refs 存储
  - validateAndConfirm 用 dialog 的 getRefs('dialogForm') 取表单 + 透传原生 validate Promise
  - emits 对齐 vue3（无 page-change/sort-change/add-confirm/edit-confirm）
  - formLayoutProps 对齐 vue3（labelWidth 键落到查询字段 + 始终 gutter:16）；onOpen 时序对齐
  - 操作列行按钮不透传 icon/hidden（对齐 vue3）
-->
<template>
  <div class="es-crud-page">
    <es-error-boundary @error="onCrudError">
      <es-table
        ref="tableRef"
        :columns="mergedColumns"
        :options="mergedOptions"
        v-model:dataSource="tableData"
        v-model:pagination="paginationState"
        v-bind="$attrs"
        @row-click="onRowClick"
        @cell-edit="(payload) => emit('cell-edit', payload)"
      >
        <es-form
          v-if="activeSchema.formItems && activeSchema.formItems.length"
          ref="formRef"
          :model="queryModel"
          :form-item-list="activeSchema.formItems"
          :config-btn="mergedFormBtns"
          :layout-form-props="formLayoutProps"
        />
        <template v-for="(_, name) in $slots" #[name]="slotData">
          <slot :name="name" v-bind="slotData || {}" />
        </template>
      </es-table>
    </es-error-boundary>
  </div>
</template>

<script lang="ts">
export default { name: 'EsCrudPage' }
</script>

<script setup lang="ts">
import { ref, reactive, computed, watch, h, getCurrentInstance } from 'vue'
import { Modal, message } from 'ant-design-vue'
import { ExclamationCircleOutlined } from '@ant-design/icons-vue'
import EsForm from '../../es-form/src/es-form.vue'
import EsTable from '../../es-table/src/component.vue'
import EsErrorBoundary from '../../es-error-boundary/src/es-error-boundary.vue'
import { useDialog } from '../../es-dialog/src/use-dialog'
import { getNestedValue, setNestedValue } from '../../../utils/shared'
import { bindCrudIrSchema, httpRequest as globalHttpRequest, resolveCrudActions } from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../../locale'
import type { CellEditPayload, CrudPageIR } from '@es-plus/core'
import type {
  CrudPageSchema,
  CrudBtnConfig,
  TableBtnConfig,
  OperationColumnConfig,
  RowBtnConfig,
  CrudDialogConfig,
  DialogActionContext,
} from './types'
import type { BtnConfig, TableColumn } from '../../../types'

/**
 * AI-27：弹窗底座键的**显式白名单**（逐键转发给 `dialog()`）。
 *
 * 此前是硬编码 9 键、不 spread `dialogConfig` —— AI 契约放行的 `showClose`/`modal`/… 即便
 * 被宿主 LLM 写进 `pageSchema.dialogs[k]`，到这里仍被静默丢弃（第二道闸门）。
 *
 * 必须与「AI 契约键 − 特殊装配键」逐字相等（特殊装配：title 支持函数式、formItems/formLayout
 * 参与构造 render、configBtn 由 resolveDialogBtns 装配 click、hasCustomRender 是 AI-only 注解键、
 * render/onOpen/onConfirm/onClose 是函数值）。三端各存一份，`check-schema-contract.mjs` 断言
 * 三份 + AI 契约等价 —— 加键却忘转发，立刻红。
 *
 * 注意：`cacheKey` 与 vue3/vue2 同义 —— antdv 的 use-dialog 已实现实例缓存（关闭后
 * TTL 10 分钟回收），本键在三端均真生效。它不在组件模板里消费，而是由 `dialog()` 读取。
 */
const DIALOG_PASSTHROUGH_KEYS = [
  'width',
  'isDraggable',
  'maxHeight',
  'fullscreen',
  'isHiddenFooter',
  'showClose',
  'destroyOnClose',
  'modal',
  'closeOnClickModal',
  'closeOnPressEscape',
  'hiddenFullBtn',
  'appendTo',
  'cacheKey',
] as const

/** 按白名单抽底座数据键；未声明的不下发（避免用 undefined 覆盖弹窗自身的默认值）。 */
function pickDialogBaseProps(config: CrudDialogConfig): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of DIALOG_PASSTHROUGH_KEYS) {
    const v = (config as Record<string, unknown>)[k]
    if (v !== undefined) out[k] = v
  }
  return out
}

const props = withDefaults(
  defineProps<{
    schema?: CrudPageSchema
    /** P1-1b：单一 CrudPageIR（与 schema 二选一；IR 模式自动执行 data.write 写请求）。 */
    ir?: CrudPageIR
    httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
    autoLoad?: boolean
  }>(),
  { autoLoad: true },
)

const emit = defineEmits<{
  'query': [model: Record<string, unknown>]
  'add': []
  'edit': [row: Record<string, unknown>]
  'delete': [row: Record<string, unknown>]
  'view': [row: Record<string, unknown>]
  'export': [model: Record<string, unknown>]
  'import': [model: Record<string, unknown>]
  'row-click': [row: Record<string, unknown>]
  'btn-click': [key: string, payload?: Record<string, unknown>]
  'dialog-confirm': [dialogKey: string, data: Record<string, unknown>]
  'dialog-cancel': [dialogKey: string]
  'dialog-open': [dialogKey: string, row?: Record<string, unknown>]
  // 行内编辑提交（仅 vxe 引擎）：与 es-table 同形。声明了就必须显式转出 ——
  // Vue 3 会把已声明事件从 attrs 里摘掉，直接 v-bind 到不了内层 es-table。
  'cell-edit': [payload: CellEditPayload]
}>()

/**
 * 生效 schema（P1-1b）：`:schema` 与 `:ir` 二选一，IR 模式由 `bindCrudIrSchema` 投影成同一份
 * `CrudPageSchema` 并把 `data.write` 挂到既有扩展点（弹窗 onConfirm / 按钮 click）—— 与 `:schema`
 * 共用同一条渲染路径，不另写一套模板。
 */
const activeSchema = computed<CrudPageSchema>(() => {
  if (props.schema && props.ir) throw new Error('EsCrudPage: schema 与 ir 只能传一个（二选一）')
  if (!props.schema && !props.ir) throw new Error('EsCrudPage: 必须传 schema 或 ir 之一')
  if (props.schema) return props.schema
  return bindCrudIrSchema(props.ir!, {
    httpRequest: props.httpRequest ?? globalHttpRequest,
    refresh,
    reload,
    onError: showActionError,
  }) as unknown as CrudPageSchema
})

const tableRef = ref<any>(null)
const formRef = ref<any>(null)
const tableData = ref<Record<string, unknown>[]>([])

const instance = getCurrentInstance()

/** 宿主是否监听了某个事件（Vue 3 已声明事件不在 attrs 里，只能看 vnode.props）。 */
function hasHostListener(name: string) {
  const prop = 'on' + name.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase())
  return typeof (instance?.vnode.props as Record<string, unknown> | null | undefined)?.[prop] === 'function'
}

const queryModel = reactive<Record<string, unknown>>({})

watch(
  () => activeSchema.value.formItems,
  (items) => {
    if (items) {
      items.forEach((item) => {
        // prop 支持 'a.b' / 'a[0].b' 嵌套路径（见 core parsePathSegments）。
        // 必须经 setNestedValue 建出嵌套结构、经 getNestedValue 判存在：
        // 扁平键 queryModel['a.b']='' 在 getNestedValue(model,'a.b') 下取不到，
        // 且 {...queryModel} 会把悬空的 'a.b' 键一并带进查询/导出负载。
        if (item.prop && getNestedValue(queryModel, item.prop) === undefined) {
          setNestedValue(queryModel, item.prop, '')
        }
      })
    }
  },
  { immediate: true },
)

const paginationState = ref({
  current: 1,
  pageSize: 10,
  total: 0,
  ...(activeSchema.value.pagination || {}),
})

// ─── 向后兼容：归一化配置 ───

/**
 * 生效的 action 集（AN-06）。推导规则见 core 的 `resolveCrudActions`：显式 `actions`
 * （含 `[]` = 只读）→ `dialogs` key 推导 → `dialogFormItems` 旧兼容 → `[]`。
 * 不再用 `activeSchema.value.actions || ['add','edit','delete']` —— 那会让只读的新模式
 * 页面凭空多出「删除」并真的发 DELETE。
 */
const resolvedActions = computed(() => resolveCrudActions(activeSchema.value))

const normalizedDialogs = computed<Record<string, CrudDialogConfig>>(() => {
  if (activeSchema.value.dialogs) return activeSchema.value.dialogs

  if (!activeSchema.value.dialogFormItems?.length) return {}

  const dialogBase = {
    width: activeSchema.value.dialogOptions?.width || '600px',
    formItems: activeSchema.value.dialogFormItems,
    ...(activeSchema.value.dialogOptions || {}),
  } as CrudDialogConfig

  const result: Record<string, CrudDialogConfig> = {}
  const actions = resolvedActions.value

  if (actions.includes('add')) {
    result.add = { ...dialogBase, title: resolveBuiltinText('add') }
  }
  if (actions.includes('edit')) {
    result.edit = { ...dialogBase, title: resolveBuiltinText('edit') }
  }
  if (actions.includes('view')) {
    result.view = { ...dialogBase, title: resolveBuiltinText('view'), isHiddenFooter: true }
  }

  return result
})

const normalizedToolbarBtns = computed<CrudBtnConfig[]>(() => {
  if (activeSchema.value.toolbarBtns) return activeSchema.value.toolbarBtns

  // 只有显式声明 operationColumn 才是「按钮面交给用户」；dialogs 不参与按钮派生
  // （AI-35：旧写法把 dialogs 也算作显式模式 → `dialogs: { add }` 无「新增」入口）
  if (activeSchema.value.operationColumn !== undefined) return []

  const actions = resolvedActions.value
  const btns: CrudBtnConfig[] = []

  if (actions.includes('add')) {
    btns.push({ name: resolveBuiltinText('add'), type: 'primary', key: 'add', icon: 'Plus', dialogKey: 'add' })
  }
  if (actions.includes('export')) {
    btns.push({ name: resolveBuiltinText('export'), key: 'export', icon: 'Download', actionType: 'export' })
  }
  if (actions.includes('import')) {
    btns.push({ name: resolveBuiltinText('import'), key: 'import', icon: 'Upload', actionType: 'import' })
  }

  return btns
})

const normalizedOperationColumn = computed<OperationColumnConfig | false | undefined>(() => {
  if (activeSchema.value.operationColumn !== undefined) return activeSchema.value.operationColumn

  const actions = resolvedActions.value
  const hasActionCol = activeSchema.value.columns?.some((c) => c.prop === 'action' || c.prop === 'operate' || c.btns)
  if (hasActionCol) return undefined

  const rowActions = actions.filter((a) => ['edit', 'delete', 'view'].includes(a))
  if (rowActions.length === 0) return false

  const btns: RowBtnConfig[] = []
  if (actions.includes('view')) {
    btns.push({ name: resolveBuiltinText('view'), type: 'primary', key: 'view', dialogKey: 'view' })
  }
  if (actions.includes('edit')) {
    btns.push({ name: resolveBuiltinText('edit'), type: 'primary', key: 'edit', dialogKey: 'edit' })
  }
  if (actions.includes('delete')) {
    btns.push({ name: resolveBuiltinText('delete'), type: 'danger', key: 'delete', confirm: resolveBuiltinText('deleteConfirm') })
  }

  return {
    label: resolveBuiltinText('operation'),
    width: btns.length * 80 + 20,
    fixed: 'right',
    btns,
  }
})

// ─── 表单按钮合并 ───

const mergedFormBtns = computed<BtnConfig[]>(() => {
  if (activeSchema.value.queryBtns) return activeSchema.value.queryBtns

  const baseBtns: BtnConfig[] = [
    // AN-11⑥：`query` 事件此前只声明、从未 emit。它不能挂在 `triggerEvent` 上 ——
    // 那条分支由 EsForm 独占（只用注入的表格实例发起请求，不回调这里的 click）。
    // 故查询键自己发起一次「新搜索」（回到第 1 页，与 EsForm 的 queryTableRequest 同口径），
    // 再带着当前查询模型派发事件；重置键仍交给 EsForm 的 triggerEvent（重置表单 + 刷新）。
    {
      name: resolveBuiltinText('query'), type: 'primary', key: 'query',
      click: () => {
        ;(tableRef.value as any)?.httpRequestInstance?.(queryModel, { keepPage: false })?.catch?.(() => {})
        emit('query', { ...queryModel })
      },
    },
    { name: resolveBuiltinText('reset'), key: 'rest', triggerEvent: true },
  ]

  const toolbarBtns = normalizedToolbarBtns.value.map((btn) => {
    const resolvedBtn: BtnConfig = { ...btn }
    if (!resolvedBtn.click) {
      resolvedBtn.click = () => handleToolbarBtnClick(btn)
    }
    return resolvedBtn
  })

  return [...baseBtns, ...toolbarBtns]
})

// ─── 表格列合并（操作列行按钮不透传 icon/hidden，对齐 vue3）──

const mergedColumns = computed<TableColumn[]>(() => {
  const cols = [...(activeSchema.value.columns || [])]
  const opCol = normalizedOperationColumn.value

  if (opCol === false || opCol === undefined) return cols

  // 保留用户声明的其余键（hidden / icon / confirm …），只覆盖四个运行时键。
  // `hidden` 由 es-table 的 operate 列渲染器读取（文档化契约，见 docs/crud-page.md）；
  // 此前按三键重建按钮对象会静默丢掉它 —— 行内动态隐藏永远不生效且零报错。
  const actionBtns = opCol.btns.map((btn) => ({
    ...btn,
    name: btn.name,
    type: btn.type,
    permissionValue: btn.permissionValue,
    clickEvent: (row: Record<string, unknown>) => handleRowBtnClick(btn, row),
  }))

  cols.push({
    prop: 'operate',
    label: opCol.label || resolveBuiltinText('operation'),
    width: opCol.width || actionBtns.length * 80 + 20,
    // `??` 而不是 `||`：契约允许 `fixed: false`（= 不固定）；`||` 会把它静默改成 'right'。
    fixed: opCol.fixed ?? 'right',
    btns: actionBtns,
  })

  return cols
})

// ─── 表格工具栏按钮 ───

const normalizedTableBtns = computed(() => {
  if (!activeSchema.value.tableBtns?.length) return []
  return activeSchema.value.tableBtns.map((btn: TableBtnConfig) => ({
    name: btn.name,
    type: btn.type,
    size: btn.size || 'small',
    icon: btn.icon,
    position: btn.position || (btn.code === 2 ? 'right' : 'left') as 'left' | 'right',
    code: btn.code,
    permissionValue: btn.permissionValue,
    loading: btn.loading,
    disabled: btn.disabled,
    click: () => handleToolbarBtnClick(btn),
  }))
})

// ─── 表格选项 ───

const mergedOptions = computed(() => {
  const base: Record<string, unknown> = {
    border: true,
    isInitRun: props.autoLoad,
    ...(activeSchema.value.tableOptions || {}),
  }
  if (props.httpRequest) {
    base.httpRequest = props.httpRequest
  }
  const tBtns = normalizedTableBtns.value
  if (tBtns.length > 0) {
    const existing = (base.configBtn as any[]) || []
    base.configBtn = [...existing, ...tBtns]
  }
  return base
})

// ─── 表单布局（对齐 vue3：labelWidth 是查询表单字段的宽度，始终 gutter:16）──

const formLayoutProps = computed(() => {
  const layout = activeSchema.value.formLayout
  if (!layout) return undefined
  return {
    rowLayProps: { gutter: 16 },
    ...(layout.layout ? { layout: layout.layout } : {}),
    formLayProps: {
      // 与 vue3/vue2 同口径：顶层 labelWidth 落到**查询表单**（formLayProps.labelWidth），
      // 不是按钮行的 labelBtnWidth。
      labelWidth: layout.labelWidth,
      ...(layout.minFoldRows ? { minFoldRows: layout.minFoldRows } : {}),
    },
  } as any
})

// ─── 工具栏按钮处理 ───

/**
 * 行点击转发（AN-11⑥）。
 *
 * `row-click` 此前只写在 `defineEmits` 里、三个端**从未 emit** —— 而 Vue 3 会把
 * 已声明的事件从 `$attrs` 摘掉，宿主的 `@row-click` 既收不到事件、也不会经
 * `v-bind="$attrs"` 落到内层 es-table 上，是彻底的静默失效。这里显式接线：
 * es-table 的 row-click（a-table 经 customRow 翻译 / vxe 引擎原生）→ 本组件 emit。
 */
function onRowClick(row: Record<string, unknown>) {
  emit('row-click', row)
}

async function handleToolbarBtnClick(btn: CrudBtnConfig) {
  // 没有 key / actionType 时退回按钮名：否则 emit 出去的是空串，宿主无法分辨点的是哪个
  // 按钮（AI 生成的声明式按钮经常只给 name + permissionValue/dialogKey）。
  const key = btn.key || btn.actionType || btn.name || ''

  // 确认逻辑（对齐 vue3 ElMessageBox.confirm，ADV 用 Modal.confirm 近似 warning）
  if (btn.confirm) {
    const msg = typeof btn.confirm === 'string' ? btn.confirm : resolveBuiltinText('confirmAction')
    try {
      await new Promise((resolve, reject) => {
        Modal.confirm({
          title: resolveBuiltinText('tip'),
          icon: h(ExclamationCircleOutlined),
          content: msg,
          okText: resolveBuiltinText('ok'),
          cancelText: resolveBuiltinText('cancel'),
          okType: btn.type === 'danger' ? 'danger' : 'primary',
          onOk: () => resolve(true),
          onCancel: () => reject(new Error('cancel')),
        } as any)
      })
    } catch {
      return
    }
  }

  // P1-1b：按钮自带 click（:ir 模式由 bindCrudIrSchema 挂写请求执行；宿主也可直接传 click）
  if (btn.click) {
    await btn.click({ ...queryModel }, { refresh, reload, getSelectedRows, openDialog })
    return
  }

  // 打开弹窗
  if (btn.dialogKey) {
    if (key === 'add') emit('add')
    openDialog(btn.dialogKey)
    return
  }

  // 非弹窗按钮的事件
  if (key === 'export' || btn.actionType === 'export') {
    emit('export', { ...queryModel })
    // P2-2：宿主既没监听 @export、也没监听 @btn-click 时，导出按钮就是空壳 ——
    // 用表格内置导出兜底；监听 @btn-click 的老用法（按 key 分派导出）同样视为
    // 已接管，否则会双份下载。
    if (!hasHostListener('export') && !hasHostListener('btn-click')) tableRef.value?.exportData?.()
  } else if (key === 'import' || btn.actionType === 'import') {
    // P0-3：专用 emit，对齐 export 的设计；宿主监听 @import 实现文件选取与上传
    emit('import', { ...queryModel })
  } else if (key === 'add') {
    emit('add')
  }

  emit('btn-click', key, { ...queryModel })
}

// ─── 行按钮处理 ───

async function handleRowBtnClick(btn: RowBtnConfig, row: Record<string, unknown>) {
  // 同上：显式 operationColumn.btns 未声明 key 时用按钮名兜底，宿主才能按名分派
  // （「通过」/「驳回」这类无弹窗按钮若都 emit 空串，点击等于没有身份）。
  const key = btn.key || btn.name || ''

  // 确认逻辑
  if (btn.confirm) {
    const msg = typeof btn.confirm === 'string' ? btn.confirm : resolveBuiltinText('confirmAction')
    try {
      await new Promise((resolve, reject) => {
        Modal.confirm({
          title: resolveBuiltinText('tip'),
          icon: h(ExclamationCircleOutlined),
          content: msg,
          okText: resolveBuiltinText('ok'),
          cancelText: resolveBuiltinText('cancel'),
          okType: btn.type === 'danger' ? 'danger' : 'primary',
          onOk: () => resolve(true),
          onCancel: () => reject(new Error('cancel')),
        } as any)
      })
    } catch {
      return
    }
  }

  // 自定义 click（:ir 模式的写请求也走这里；await 保证同步/异步 click 都被等待）
  if (btn.click) {
    await btn.click(row, {
      refresh,
      reload,
      getSelectedRows,
      openDialog,
    })
    return
  }

  // 打开弹窗
  if (btn.dialogKey) {
    openDialog(btn.dialogKey, row)
    return
  }

  // 向后兼容事件
  if (key === 'edit') emit('edit', row)
  else if (key === 'delete') emit('delete', row)
  else if (key === 'view') emit('view', row)

  emit('btn-click', key, row)
}

// ─── 弹窗管理 ───

// 错误边界回调：子树（表格/表单/单元格 render）抛错被 EsErrorBoundary 拦截后在此记录，
// 故障被隔离在边界内、不再冒泡为整页崩溃。
function onCrudError(err: unknown, info: string) {
  console.error('[EsCrudPage] 子树渲染错误已被错误边界拦截：', info, err)
}

interface DialogInstanceEntry {
  /** useDialog 返回的可调用对象（带 destroy / destroyCurrent） */
  hook: any
  /** 该弹窗配置的 cacheKey（无则 undefined）——决定关闭时的回收策略 */
  cacheKey?: string
}

const dialogInstances = new Map<string, DialogInstanceEntry>()

// useDialog() 必须在 setup 顶层调用：它在【调用时刻】通过 getCurrentInstance() 捕获 appContext。
// 若放在 openDialog（DOM 事件回调）内调用，此刻无活动组件实例 → getCurrentInstance() 为 null →
// appContext 为 null，命令式弹窗将丢失 app 级 provide/inject、globalProperties、i18n，以及用户
// render 中按全局名解析的组件。提到 setup 顶层后 appContext 被正确捕获，单例回调跨 key 复用。
const dialog = useDialog()

function openDialog(key: string, row?: Record<string, unknown>) {
  const dialogConfig = normalizedDialogs.value[key]
  if (!dialogConfig) return

  emit('dialog-open', key, row)

  // 只有显式配置了非空 cacheKey 才走缓存通道；否则关闭即销毁本次实例
  const cacheKey =
    typeof dialogConfig.cacheKey === 'string' && dialogConfig.cacheKey ? dialogConfig.cacheKey : undefined
  dialogInstances.set(key, { hook: dialog, cacheKey })

  const formData = reactive<Record<string, unknown>>({})
  if (dialogConfig.formItems) {
    dialogConfig.formItems.forEach((item) => {
      if (item.prop) {
        // 按路径回填：prop 支持 'a.b' / 'a[0].b'。必须经 setNestedValue 建出嵌套结构、
        // 经 getNestedValue 从 row 读同名路径 —— 否则编辑态下表单经 getNestedValue(model,'a.b')
        // 取到 undefined（此处只落了扁平键 'a.b'），嵌套字段永远不回填。
        setNestedValue(formData, item.prop, getNestedValue(row ?? {}, item.prop) ?? '')
      }
    })
  }

  const title = typeof dialogConfig.title === 'function'
    ? dialogConfig.title(row)
    : dialogConfig.title || ''

  // onOpen 在 formData 构建后调用（对齐 vue3 时序）
  dialogConfig.onOpen?.(row)

  const configBtn = resolveDialogBtns(key, dialogConfig, formData, row || {})

  const dialogBaseProps = pickDialogBaseProps(dialogConfig)
  if (dialogBaseProps.width === undefined) dialogBaseProps.width = '600px'

  dialog({
    ...dialogBaseProps,
    title,
    // render 接收 inst 参数，用 inst.registerRef 注册表单到 dialog 的 refs 存储（对齐 vue3）
    render: (dialogConfig.render
      ? (hFn: typeof h, inst: any) => {
          return dialogConfig.render!(hFn, {
            row: row || {},
            model: formData,
            registerRef: inst.registerRef,
            close: () => closeDialog(key),
            refresh,
          } as any)
        }
      : dialogConfig.formItems
        ? (hFn: typeof h, inst: any) => {
            // `layout` 是 EsForm 顶层 prop，不是 el-form 的 formLayProps 键（同 vue3）。
            const { layout: dialogGroupLayout, ...dialogFormLayProps } = dialogConfig.formLayout || {}
            return hFn(EsForm, {
              ref: (el: any) => el && inst.registerRef('dialogForm', el),
              model: formData,
              formItemList: dialogConfig.formItems,
              layoutFormProps: {
                rowLayProps: { gutter: 16 },
                ...(dialogGroupLayout ? { layout: dialogGroupLayout } : {}),
                formLayProps: {
                  isBtnHidden: true,
                  ...dialogFormLayProps,
                },
              },
            } as any)
          }
        : undefined) as any,
    configBtn,
    onClosed: () => {
      const entry = dialogInstances.get(key)
      dialogInstances.delete(key)
      // cacheKey 弹窗关闭时保留缓存实例（由 useDialog 的 TTL 回收）；
      // 无 cacheKey 时只销毁当前实例，不能调 destroy() 无参（会清空全部缓存）。
      if (entry && !entry.cacheKey) entry.hook?.destroyCurrent?.()
      dialogConfig.onClose?.()
    },
  })
}

function closeDialog(key: string) {
  const entry = dialogInstances.get(key)
  if (entry) {
    dialogInstances.delete(key)
    // 显式关闭 = 丢弃该弹窗：有 cacheKey 只清自己那条缓存，无 cacheKey 只销毁当前实例。
    if (entry.cacheKey) entry.hook?.destroy?.(entry.cacheKey)
    else entry.hook?.destroyCurrent?.()
  }
}

function resolveDialogBtns(
  key: string,
  config: CrudDialogConfig,
  formData: Record<string, unknown>,
  row: Record<string, unknown>,
): any[] | undefined {
  if (config.isHiddenFooter) return undefined

  if (config.configBtn) {
    return config.configBtn.map((btn) => {
      if ((btn as any).action === 'cancel') {
        return {
          ...btn,
          click: (_: any, { close }: any) => {
            emit('dialog-cancel', key)
            close()
          },
        }
      }
      if ((btn as any).action === 'confirm') {
        return {
          ...btn,
          click: async (_: any, { close, getRefs }: any) => {
            // 校验失败会 reject（表单已高亮错误）、onConfirm 抛错各自路径已处理；
            // 吞掉以防 EsDialog 未捕获 click() 返回的 promise → unhandled rejection（对齐 F2）
            try {
              await validateAndConfirm(key, config, formData, row, close, getRefs)
            } catch { /* 已在 validate/onConfirm 内暴露，忽略 */ }
          },
        }
      }
      return btn
    })
  }

  return [
    {
      name: resolveBuiltinText('cancel'),
      click: (_: any, { close }: any) => {
        emit('dialog-cancel', key)
        close()
      },
    },
    {
      name: resolveBuiltinText('ok'),
      type: 'primary',
      click: async (_: any, { close, getRefs }: any) => {
        // 校验失败会 reject（表单已高亮错误）、onConfirm 抛错各自路径已处理；
        // 吞掉以防 EsDialog 未捕获 click() 返回的 promise → unhandled rejection（对齐 F2）
        try {
          await validateAndConfirm(key, config, formData, row, close, getRefs)
        } catch { /* 已在 validate/onConfirm 内暴露，忽略 */ }
      },
    },
  ]
}

// 防重复提交：记录确认在途的弹窗 key（同一弹窗确认未结束前忽略再次点击），
// 避免异步 onConfirm 未返回时二次点击「确定」导致新增/编辑被提交两次。（对齐 vue3）
const confirmingKeys = new Set<string>()

async function validateAndConfirm(
  key: string,
  config: CrudDialogConfig,
  formData: Record<string, unknown>,
  row: Record<string, unknown>,
  close: () => void,
  getRefs: (name?: string) => any,
) {
  if (confirmingKeys.has(key)) return
  confirmingKeys.add(key)
  try {
    // 有表单时先校验（透传原生 Promise，让校验失败抛错，对齐 vue3）
    if (config.formItems?.length) {
      const dialogForm = getRefs('dialogForm')
      if (dialogForm?.validate) {
        await dialogForm.validate()
      }
    }

    const context: DialogActionContext = { close, refresh, reload, getRefs, row }

    if (config.onConfirm) {
      await config.onConfirm(formData, context)
    } else {
      const legacyKey = key === 'add' ? 'add-confirm' : key === 'edit' ? 'edit-confirm' : `${key}-confirm`
      emit('btn-click', legacyKey, formData)
      close()
      // P1-1c：宿主监听 btn-click / dialog-confirm 时由宿主负责写与刷新（generated wrapper 两者都挂）；
      // 组件这里再 refresh 会多打一次列表请求（生成物与 :ir 的请求次数对不上）。
      if (!hasHostListener('btn-click') && !hasHostListener('dialog-confirm')) refresh()
    }

    emit('dialog-confirm', key, formData)
  } finally {
    confirmingKeys.delete(key)
  }
}

// ─── 公共方法 ───

function refresh() {
  // 刷新**当前页**：表格 refresh() 内部 keepPage:true；httpRequestInstance 默认
  // keepPage:false（会跳回第 1 页，对齐 vue3/vue2）。
  // 失败已由 es-table 内部 surfaceRequestError + emit('request-error') 暴露，
  // 这里吞掉 rejection 避免 unhandled promise rejection（对齐 vue3）。
  const t = tableRef.value
  const req = typeof t?.refresh === 'function' ? t.refresh() : t?.httpRequestInstance?.()
  return req && typeof req.catch === 'function' ? req.catch(() => {}) : Promise.resolve()
}

function reload() {
  // 回第 1 页重取（onSuccess:'reload'）：httpRequestInstance 默认 keepPage:false；
  // 失败已由 es-table 内部 surfaceRequestError 暴露，这里吞掉 rejection 避免 unhandled。
  const t = tableRef.value
  const req = t?.httpRequestInstance?.()
  return req && typeof req.catch === 'function' ? req.catch(() => {}) : Promise.resolve()
}

function showActionError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  message.error(msg)
}

function getSelectedRows(): Record<string, unknown>[] {
  return tableRef.value?.getSelectionRows?.() || []
}

defineExpose({
  refresh,
  getSelectedRows,
  tableRef,
  formRef,
  queryModel,
  openDialog,
  closeDialog,
})
</script>

<style scoped>
.es-crud-page {
  width: 100%;
}
</style>

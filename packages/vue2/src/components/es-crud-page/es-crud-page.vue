<template>
  <div class="es-crud-page">
    <!--
      Vue 3 → Vue 2 关键差异：
        - v-model:data-source → :data-source（**单向**：vue2 es-table 从不 emit
          update:dataSource，`.sync` 会承诺一个永不触发的方向）
        - v-model:pagination → :pagination.sync（该事件真的会 emit）
    -->
    <es-error-boundary @error="onCrudError">
      <es-table
        ref="tableRef"
        :columns="mergedColumns"
        :options="mergedOptions"
        :data-source="tableData"
        :pagination.sync="paginationState"
        v-bind="$attrs"
        @row-click="onRowClick"
        @cell-edit="onCellEdit"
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
/**
 * EsCrudPage —— Vue 2 版本
 *
 * 与 Vue 3 版本的关键差异：
 *   1. <script setup> + defineProps/defineEmits/defineExpose → defineComponent + setup()
 *   2. v-model:* → .sync 修饰符（例外：data-source 只能单向 —— 组件从不 emit update:dataSource）
 *   3. ElMessageBox 替换为：
 *      a) Element UI 的 MessageBox.confirm（兼容 Vue.use(ElementUI) 全局注册）
 *      b) 或通过 Vue.prototype.$confirm（同样由 Element UI 全局注册）
 *      此处直接取 MessageBox 服务以避免依赖原型方法
 *
 *      **必须走 `element-ui/lib/message-box` 子路径，不能 `import { MessageBox } from 'element-ui'`**：
 *      Element UI 2.x 的主入口是 `lib/element-ui.common.js`（CommonJS，216 KB gz，
 *      全站 80 个组件），一行具名导入就会把这整包塞进使用方的首屏 —— 而且它
 *      tree-shake 不掉（CJS 没有可摇的静态结构）。子路径是同一个服务对象，
 *      支持按需引入后消费方才能真正只付自己用得到的那几个组件。
 *   4. useDialog 来自 Vue 2 版本（Vue.extend + $mount）
 *
 * 业务逻辑（schema 归一化、按钮处理、弹窗管理）100% 与 Vue 3 版本一致。
 */
import { defineComponent, ref, reactive, computed, watch, set, getCurrentInstance } from '../../vue-compat'
import MessageBox from 'element-ui/lib/message-box'
import EsForm from '../es-form/es-form.vue'
import EsTable from '../es-table/component.vue'
import EsErrorBoundary from '../es-error-boundary/es-error-boundary.vue'
import useDialog from '../es-dialog/use-dialog'
import type {
  CrudPageSchema,
  CrudBtnConfig,
  TableBtnConfig,
  OperationColumnConfig,
  RowBtnConfig,
  CrudDialogConfig,
  DialogActionContext,
} from './types'
import type { BtnConfig, CellEditPayload, CrudPageIR, TableColumn } from '@es-plus/core'
import { bindCrudIrSchema, getNestedValue, httpRequest as globalHttpRequest, setNestedValue, parsePathSegments, resolveCrudActions } from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../locale'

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

export default defineComponent({
  name: 'EsCrudPage',
  components: { EsForm, EsTable, EsErrorBoundary },
  inheritAttrs: false,
  props: {
    /** 与 ir 二选一 */
    schema: { type: Object as () => CrudPageSchema, default: undefined },
    /** P1-1b：单一 CrudPageIR（与 schema 二选一；IR 模式自动执行 data.write 写请求） */
    ir: { type: Object as () => CrudPageIR, default: undefined },
    httpRequest: {
      type: Function as unknown as () => (params: Record<string, unknown>) => Promise<unknown>,
      default: undefined,
    },
    autoLoad: { type: Boolean, default: true },
  },
  emits: [
    'query',
    'add',
    'edit',
    'delete',
    'view',
    'export',
    'import',
    'row-click',
    'btn-click',
    'dialog-confirm',
    'dialog-cancel',
    'dialog-open',
    // 行内编辑提交（仅 vxe 引擎）：与 es-table 同形。Vue 2 的 attrs 不含监听器
    // （那些在 listeners 里），故这里必须显式接一次再转出。
    'cell-edit',
  ],
  methods: {
    // 错误边界回调：子树（表格/表单/单元格 render）抛错被 EsErrorBoundary 拦截后在此记录，
    // 故障被隔离在边界内、不再冒泡为整页崩溃。
    onCrudError(err: unknown, info: string) {
      // eslint-disable-next-line no-console
      console.error('[EsCrudPage] 子树渲染错误已被错误边界拦截：', info, err)
    },
  },
  setup(props, { emit, expose }) {
    /**
     * 生效 schema（P1-1b）：`:schema` 与 `:ir` 二选一。IR 模式由 `bindCrudIrSchema` 投影成同一份
     * `CrudPageSchema` 并把 `data.write` 挂到既有扩展点（弹窗 onConfirm / 按钮 click），与 `:schema`
     * 共用同一条渲染路径。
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

    /**
     * 宿主是否监听了某个事件。
     *
     * Vue 2 和 Vue 3 不一样：已声明事件仍会出现在 `$listeners` 里（Vue 3 会从 attrs 摘掉）。
     * `$listeners` 不是响应式字段，所以要用函数而非 computed（父组件换监听器时也要重新读）。
     */
    function hasHostListener(name: string) {
      const listeners = ((instance as unknown as { proxy?: { $listeners?: Record<string, unknown> } } | null)?.proxy?.$listeners) || {}
      return typeof listeners[name] === 'function'
    }
    const queryModel = reactive<Record<string, unknown>>({})

    // 同步 schema.formItems → queryModel 默认字段
    // 用 set() 而非直接赋值：Vue 2.7 reactive({}) 后新增的键需经 set 才响应式，
    // 否则带校验规则的查询字段会复现「校验重渲染回补陈旧空值清空输入」的问题（同弹窗 formData 修复）。
    //
    // 嵌套 prop（'a.b' / 'a[0].b'，schema 明确支持）必须【逐层 set】建响应式结构：
    // 直接 set(queryModel, 'a.b', '') 只会落一个名为 'a.b' 的扁平响应式键，而表单经
    // getNestedValue(model, 'a.b') 读的是 queryModel.a.b —— 取不到、输入也不响应式。
    const reactiveSetPath = (
      target: Record<string, unknown>,
      path: string,
      value: unknown
    ) => {
      const keys = parsePathSegments(path)
      // 防原型污染，与 core setNestedValue 的拒绝名单一致。
      if (keys.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return
      let cur: Record<string, unknown> = target
      for (let i = 0; i < keys.length - 1; i++) {
        const k = keys[i]
        if (cur[k] == null || typeof cur[k] !== 'object') {
          // 下一段是纯数字索引 → 该层建数组，否则建普通对象（对齐 core setNestedValue）。
          set(cur, k, /^\d+$/.test(keys[i + 1]) ? [] : {})
        }
        cur = cur[k] as Record<string, unknown>
      }
      const last = keys[keys.length - 1]
      // 叶子也经 set 落 '' 占位 —— 后续表单写入 setNestedValue(model, path, v) 命中已响应式的键。
      if (last !== undefined) set(cur, last, value)
    }
    watch(
      () => activeSchema.value.formItems,
      (items) => {
        if (items) {
          items.forEach((item) => {
            // getNestedValue 判存在（而非 'a.b' in queryModel）：嵌套结构下顶层键是 a 而非 'a.b'。
            if (item.prop && getNestedValue(queryModel, item.prop) === undefined) {
              reactiveSetPath(queryModel as Record<string, unknown>, item.prop as string, '')
            }
          })
        }
      },
      { immediate: true }
    )

    const paginationState = ref({
      current: 1,
      pageSize: 10,
      total: 0,
      ...(activeSchema.value.pagination || {}),
    })

    // ─── 弹窗归一化（向后兼容旧 dialogFormItems / actions 模式） ─────
    /**
     * 生效的 action 集（AN-06）。见 core 的 `resolveCrudActions`：显式 `actions`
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

      if (actions.includes('add')) result.add = { ...dialogBase, title: resolveBuiltinText('add') }
      if (actions.includes('edit')) result.edit = { ...dialogBase, title: resolveBuiltinText('edit') }
      if (actions.includes('view'))
        result.view = { ...dialogBase, title: resolveBuiltinText('view'), isHiddenFooter: true }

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
        btns.push({
          name: resolveBuiltinText('add'),
          type: 'primary',
          key: 'add',
          icon: 'Plus',
          dialogKey: 'add',
        } as CrudBtnConfig)
      }
      if (actions.includes('export')) {
        btns.push({
          name: resolveBuiltinText('export'),
          key: 'export',
          icon: 'Download',
          actionType: 'export',
        } as CrudBtnConfig)
      }
      if (actions.includes('import')) {
        btns.push({
          name: resolveBuiltinText('import'),
          key: 'import',
          icon: 'Upload',
          actionType: 'import',
        } as CrudBtnConfig)
      }

      return btns
    })

    const normalizedOperationColumn = computed<OperationColumnConfig | false | undefined>(
      () => {
        if (activeSchema.value.operationColumn !== undefined) return activeSchema.value.operationColumn

        const actions = resolvedActions.value
        const hasActionCol = activeSchema.value.columns?.some(
          (c) => c.prop === 'action' || c.prop === 'operate' || c.btns
        )
        if (hasActionCol) return undefined

        const rowActions = actions.filter((a) => ['edit', 'delete', 'view'].includes(a))
        if (rowActions.length === 0) return false

        const btns: RowBtnConfig[] = []
        if (actions.includes('view'))
          btns.push({ name: resolveBuiltinText('view'), type: 'primary', key: 'view', dialogKey: 'view' })
        if (actions.includes('edit'))
          btns.push({ name: resolveBuiltinText('edit'), type: 'primary', key: 'edit', dialogKey: 'edit' })
        if (actions.includes('delete'))
          btns.push({
            name: resolveBuiltinText('delete'),
            type: 'danger',
            key: 'delete',
            confirm: resolveBuiltinText('deleteConfirm'),
          })

        return {
          label: resolveBuiltinText('operation'),
          width: btns.length * 80 + 20,
          fixed: 'right',
          btns,
        }
      }
    )

    // ─── 表单按钮合并 ─────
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
        } as BtnConfig,
        { name: resolveBuiltinText('reset'), key: 'rest', triggerEvent: true } as BtnConfig,
      ]

      const toolbarBtns = normalizedToolbarBtns.value.map((btn) => {
        const resolvedBtn: BtnConfig = { ...btn }
        if (!(resolvedBtn as Record<string, unknown>).click) {
          ;(resolvedBtn as Record<string, unknown>).click = () => handleToolbarBtnClick(btn)
        }
        return resolvedBtn
      })

      return [...baseBtns, ...toolbarBtns]
    })

    // ─── 表格列合并（追加操作列） ─────
    const mergedColumns = computed<TableColumn[]>(() => {
      const cols = [...(activeSchema.value.columns || [])]
      const opCol = normalizedOperationColumn.value

      if (opCol === false || opCol === undefined) return cols

      // 保留用户声明的其余键（hidden / icon / confirm …），只覆盖四个运行时键。
      // `hidden` 由 es-table 的 operate 列渲染器读取（文档化契约，见 docs/crud-page.md）；
      // 此前按三键重建按钮对象会静默丢掉它 —— 行内动态隐藏永远不生效且零报错。
      const actionBtns = (opCol as OperationColumnConfig).btns.map((btn) => ({
        ...btn,
        name: btn.name,
        type: btn.type,
        permissionValue: btn.permissionValue,
        clickEvent: (row: Record<string, unknown>) => handleRowBtnClick(btn, row),
      }))

      cols.push({
        prop: 'operate',
        label: (opCol as OperationColumnConfig).label || resolveBuiltinText('operation'),
        width:
          (opCol as OperationColumnConfig).width || actionBtns.length * 80 + 20,
        // `??` 而不是 `||`：`fixed:false` 是合法的「不固定」，用 `||` 会被改回 'right'。
        fixed: (opCol as OperationColumnConfig).fixed ?? 'right',
        btns: actionBtns,
      } as unknown as TableColumn)

      return cols
    })

    // ─── 表格工具栏按钮 ─────
    const normalizedTableBtns = computed(() => {
      if (!activeSchema.value.tableBtns?.length) return []
      return activeSchema.value.tableBtns.map((btn: TableBtnConfig) => ({
        name: btn.name,
        type: btn.type,
        size: (btn as Record<string, unknown>).size || 'small',
        icon: btn.icon,
        // 同时支持 position（新，语义自解释）与 code（旧兼容）——与 vue3/antdv 单源对齐
        position: btn.position || (btn.code === 2 ? 'right' : 'left') as 'left' | 'right',
        code: btn.code,
        permissionValue: btn.permissionValue,
        loading: (btn as Record<string, unknown>).loading,
        disabled: (btn as Record<string, unknown>).disabled,
        click: () => handleToolbarBtnClick(btn),
      }))
    })

    // ─── 表格选项 ─────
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
        const existing = (base.configBtn as unknown[]) || []
        base.configBtn = [...existing, ...tBtns]
      }
      return base
    })

    // ─── 表单布局 ─────
    const formLayoutProps = computed(() => {
      const layout = activeSchema.value.formLayout
      if (!layout) return undefined
      return {
        rowLayProps: { gutter: 16 },
        ...(layout.layout ? { layout: layout.layout } : {}),
        formLayProps: {
          // 与 vue3 同口径：顶层 labelWidth 是查询表单的 label 宽度，不是按钮行宽度。
          labelWidth: layout.labelWidth,
          ...(layout.minFoldRows ? { minFoldRows: layout.minFoldRows } : {}),
        },
      } as Record<string, unknown>
    })

    // ─── 工具栏按钮处理 ─────

    /**
     * 行点击转发（AN-11⑥）。
     *
     * `row-click` 此前只写在 `emits` 里、三个端**从未 emit**。Vue 2 的 `$listeners`
     * 不会被 `v-bind="$attrs"` 带走，所以必须在这里显式接上内层 es-table
     * （它已用 `v-on="$listeners"` 把事件透给 el-table / vxe-grid）再 emit 出去。
     */
    function onRowClick(row: Record<string, unknown>) {
      emit('row-click', row)
    }

    /** 行内编辑提交转发（仅 vxe 引擎）：载荷由 core 归一，这里只搬一次。 */
    function onCellEdit(payload: CellEditPayload) {
      emit('cell-edit', payload)
    }

    async function handleToolbarBtnClick(btn: CrudBtnConfig) {
      // 没有 key / actionType 时退回按钮名：否则 emit 出去的是空串，宿主无法分辨点的是哪个
      // 按钮（AI 生成的声明式按钮经常只给 name + permissionValue/dialogKey）。
      const key = btn.key || btn.actionType || btn.name || ''

      if (btn.confirm) {
        const msg = typeof btn.confirm === 'string' ? btn.confirm : resolveBuiltinText('confirmAction')
        try {
          await MessageBox.confirm(msg, resolveBuiltinText('tip'), { type: 'warning' })
        } catch {
          return
        }
      }

      // P1-1b：按钮自带 click（:ir 模式由 bindCrudIrSchema 挂写请求执行；宿主也可直接传 click）
      if (btn.click) {
        await btn.click({ ...queryModel }, { refresh, reload, getSelectedRows, openDialog })
        return
      }

      if (btn.dialogKey) {
        if (key === 'add') emit('add')
        openDialog(btn.dialogKey)
        return
      }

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

    // ─── 行按钮处理 ─────
    async function handleRowBtnClick(btn: RowBtnConfig, row: Record<string, unknown>) {
      // 同上：显式 operationColumn.btns 未声明 key 时用按钮名兜底，宿主才能按名分派
      // （「通过」/「驳回」这类无弹窗按钮若都 emit 空串，点击等于没有身份）。
      const key = btn.key || btn.name || ''

      if (btn.confirm) {
        const msg = typeof btn.confirm === 'string' ? btn.confirm : resolveBuiltinText('confirmAction')
        try {
          await MessageBox.confirm(msg, resolveBuiltinText('tip'), { type: 'warning' })
        } catch {
          return
        }
      }

      // 自定义 click（:ir 模式的写请求也走这里；await 保证同步/异步 click 都被等待）
      if (btn.click) {
        await btn.click(row, { refresh, reload, getSelectedRows, openDialog })
        return
      }

      if (btn.dialogKey) {
        openDialog(btn.dialogKey, row)
        return
      }

      if (key === 'edit') emit('edit', row)
      else if (key === 'delete') emit('delete', row)
      else if (key === 'view') emit('view', row)

      emit('btn-click', key, row)
    }

    // ─── 弹窗管理 ─────
    interface DialogInstanceEntry {
      /** useDialog 返回的可调用对象（带 destroy / destroyCurrent） */
      hook: ReturnType<typeof useDialog>
      /** 该弹窗配置的 cacheKey（无则 undefined）——决定关闭时的回收策略 */
      cacheKey?: string
    }
    const dialogInstances = new Map<string, DialogInstanceEntry>()

    // useDialog() 在 setup 顶层调用（而非 openDialog 事件回调内）：与 vue3/antdv 三端保持一致的
    // 组合式调用位置。vue2 版 useDialog 基于 Vue.extend、不依赖 appContext（全局插件经原型链继承），
    // 故此改动对 vue2 为纯一致性/规范性对齐；单例回调跨 key 复用，语义不变。
    const dialog = useDialog()

    function openDialog(key: string, row?: Record<string, unknown>) {
      const dialogConfig = normalizedDialogs.value[key]
      if (!dialogConfig) return

      emit('dialog-open', key, row)

      // 只有显式配置了非空 cacheKey 才走缓存通道；否则关闭即销毁本次实例
      const cacheKey =
        typeof dialogConfig.cacheKey === 'string' && dialogConfig.cacheKey ? dialogConfig.cacheKey : undefined
      dialogInstances.set(key, { hook: dialog, cacheKey })

      // Vue 2.7 的 reactive() 沿用 Vue 2 Observer：向已响应式对象「后加」的键不是响应式的
      // （经典限制，需 $set）。若先 reactive({}) 再逐字段赋值，model[prop] 读取时不建立依赖，
      // EsForm 便不会随输入重渲染——无校验规则时 el-input 的本地 currentValue 恰好兜住输入而不暴露，
      // 一旦字段带校验规则，el-form-item 因校验重渲染会用「陈旧的空 value」回补 el-input 而清空输入
      // （create 表单必填字段无法录入）。故这里先把所有字段建好再交给 reactive，键从创建即响应式。
      // vue3 用 Proxy 无此问题，此修复仅对齐 vue2 语义。
      //
      // 嵌套 prop（'a.b' / 'a[0].b'）走 setNestedValue 建出结构、getNestedValue 从 row 读同名路径：
      // 扁平键 initialFormData['a.b'] 既取不到 row 的嵌套值（编辑态不回填），
      // 也与表单经 getNestedValue(model,'a.b') 的读取对不上。结构在 reactive() 前建好即全程响应式。
      const initialFormData: Record<string, unknown> = {}
      if (dialogConfig.formItems) {
        dialogConfig.formItems.forEach((item) => {
          if (item.prop) {
            setNestedValue(initialFormData, item.prop, getNestedValue(row ?? {}, item.prop) ?? '')
          }
        })
      }
      const formData = reactive<Record<string, unknown>>(initialFormData)

      const title =
        typeof dialogConfig.title === 'function'
          ? (dialogConfig.title as Function)(row)
          : dialogConfig.title || ''

      dialogConfig.onOpen?.(row)

      const configBtn = resolveDialogBtns(key, dialogConfig, formData, row || {})

      const dialogBaseProps = pickDialogBaseProps(dialogConfig)
      if (dialogBaseProps.width === undefined) dialogBaseProps.width = '600px'

      dialog({
        ...dialogBaseProps,
        title,
        // 用户自定义 render
        render: dialogConfig.render
          ? (h: any, inst: any) => {
              return dialogConfig.render!(h, {
                row: row || {},
                model: formData,
                registerRef: inst.registerRef,
                close: () => closeDialog(key),
                refresh,
              })
            }
          : dialogConfig.formItems
            ? (h: any, { registerRef }: any) => {
                /**
                 * Vue 2 createElement 签名：
                 *   h(Component, { props, attrs, on, ref }, children)
                 * 通过 ref 字符串拿到子组件，再通过 registerRef 传递回 EsDialog
                 *
                 * 但因为 useDialog 创建的是独立 vm，无法直接用字符串 ref 跨实例。
                 * 改为：在 mounted 钩子里通过 vnode.componentInstance 取到 EsForm 实例。
                 */
                // `layout` 是 EsForm 顶层 prop，不是 el-form 的 formLayProps 键（同 vue3）。
                const { layout: dialogGroupLayout, ...dialogFormLayProps } = dialogConfig.formLayout || {}
                const vnode = h(EsForm, {
                  props: {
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
                  },
                  // Vue 2 函数式 ref：通过 RenderJsx 暴露的 registerRef 注册
                  ref: 'dialogForm',
                })

                // 等组件挂载后，通过 vnode 取到实例并 register
                // 由 RenderJsx 的 onMounted/onUpdated 钩子负责把 componentInstance 写入 currentRef
                if (vnode && (vnode as any).data) {
                  ;(vnode as any).data.hook = (vnode as any).data.hook || {}
                  ;(vnode as any).data.hook.insert = (insertedVnode: any) => {
                    if (insertedVnode.componentInstance) {
                      registerRef('dialogForm', insertedVnode.componentInstance)
                    }
                  }
                }
                return vnode
              }
            : undefined,
        configBtn,
        // useDialog 的 onClosed 通过 extractEventHandlers 转为 'closed' 事件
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
      row: Record<string, unknown>
    ): BtnConfig[] | undefined {
      if (config.isHiddenFooter) return undefined

      if (config.configBtn) {
        return config.configBtn.map((btn) => {
          if (btn.action === 'cancel') {
            return {
              ...btn,
              click: (_: unknown, { close }: any) => {
                emit('dialog-cancel', key)
                close()
              },
            }
          }
          if (btn.action === 'confirm') {
            return {
              ...btn,
              click: async (_: unknown, { close, getRefs }: any) => {
                // 校验失败会 reject（表单已高亮错误）、onConfirm 抛错各自路径已处理；
                // 吞掉以防 EsDialog handleBtnClick 未捕获 click() 返回的 promise → unhandled rejection（对齐 F2）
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
          click: (_: unknown, { close }: any) => {
            emit('dialog-cancel', key)
            close()
          },
        },
        {
          name: resolveBuiltinText('ok'),
          type: 'primary',
          click: async (_: unknown, { close, getRefs }: any) => {
            // 校验失败会 reject（表单已高亮错误）、onConfirm 抛错各自路径已处理；
            // 吞掉以防 EsDialog handleBtnClick 未捕获 click() 返回的 promise → unhandled rejection（对齐 F2）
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
      getRefs: (name?: string) => any
    ) {
      if (confirmingKeys.has(key)) return
      confirmingKeys.add(key)
      try {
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
          const legacyKey =
            key === 'add' ? 'add-confirm' : key === 'edit' ? 'edit-confirm' : `${key}-confirm`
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

    // ─── 公共方法 ─────
    function refresh() {
      // 刷新**当前页**：表格 refresh() 内部 keepPage:true；httpRequestInstance 默认
      // keepPage:false（会跳回第 1 页，对齐 vue3/antdv）。
      // 失败已由 es-table 内部 surfaceRequestError + emit('request-error') 暴露，
      // 这里吞掉 rejection 避免 unhandled promise rejection（对齐 vue3）。
      const t = tableRef.value as any
      const req = typeof t?.refresh === 'function' ? t.refresh() : t?.httpRequestInstance?.()
      return req && typeof req.catch === 'function' ? req.catch(() => {}) : Promise.resolve()
    }

    function reload() {
      // 回第 1 页重取（onSuccess:'reload'）：httpRequestInstance 默认 keepPage:false；
      // 失败已由 es-table 内部 surfaceRequestError 暴露，这里吞掉 rejection 避免 unhandled。
      const t = tableRef.value as any
      const req = t?.httpRequestInstance?.()
      return req && typeof req.catch === 'function' ? req.catch(() => {}) : Promise.resolve()
    }

    function showActionError(err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      // vue2 没有全局 message 单例（element-ui 主入口被 external 避免整包），沿用已导入的 MessageBox
      MessageBox.alert(msg, resolveBuiltinText('tip'), { type: 'error' }).catch(() => {})
    }

    function getSelectedRows(): Record<string, unknown>[] {
      return (tableRef.value as any)?.getSelectionRows?.() || []
    }

    const exposed = {
      refresh,
      getSelectedRows,
      tableRef,
      formRef,
      queryModel,
      openDialog,
      closeDialog,
    }

    if (typeof expose === 'function') {
      expose(exposed)
    }

    return {
      // refs（tableRef/formRef/queryModel 由 ...exposed 提供，此处不重复以免键覆盖告警 TS2783）
      tableData,
      paginationState,
      // computeds
      activeSchema,
      mergedColumns,
      mergedOptions,
      mergedFormBtns,
      formLayoutProps,
      onRowClick,
      onCellEdit,
      // exposed
      ...exposed,
    }
  },
})
</script>

<style scoped>
.es-crud-page {
  width: 100%;
}
</style>

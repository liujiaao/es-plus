/**
 * @es-plus/adapter-antdv 入口文件
 *
 * Ant Design Vue 4.x 适配器 — 配置驱动企业级组件
 * 与 @es-plus/vue3 共享相同的 JSON schema (@es-plus/core)
 *
 * Plugin 安装模式完全对齐 vue3：
 * - per-component Plugin 展开 options.methods 至 provide
 * - install() 内部自动调用 configureEsPlus 写入模块单例
 */
import type { App } from 'vue'

// ─── Components ─────────────────────────────────────
import EsTableComp from './components/es-table'
import EsFormComp from './components/es-form'
import EsDialogComp from './components/es-dialog'
import useDialogOrig from './components/es-dialog/src/use-dialog'
import EsCrudPageComp from './components/es-crud-page'
import EsErrorBoundaryComp from './components/es-error-boundary'
import SvgIconComp from './components/svg-icon'
import { configureEsPlus as configureEsPlusCore } from './config'
// 全局 HTTP 请求自由函数：供 AI 生成的 CRUD 包装代码 import 后直接调用
import { httpRequest, createGlobalConfigView } from '@es-plus/core'
import type { EsPlusOptions } from './types'

// 与 vue3 一致：从 package.json 读取版本号
import { version } from '../package.json'

// isPlugin/Plugin 已下沉到各组件 index.ts（对齐 vue3 定义位置）

// EsDialog 没有 Plugin (同 vue3)

// ─── 组件列表 ───────────────────────────────────────
const components = [
  EsDialogComp,
  EsFormComp,
  EsTableComp,
  EsCrudPageComp,
  EsErrorBoundaryComp,
  SvgIconComp,
]

// ─── 插件安装 (完全对齐 vue3) ────────────────────────
const install = (app: App, options: EsPlusOptions = {}) => {
  // 写入模块级单例
  configureEsPlusCore(options)

  // globalProperties 模式下，带独立 Plugin 的组件（EsForm/EsTable）由下方 app.use(Plugin) 注册
  // （注入 methods / provide），此处若再普通注册会触发 "Component xxx has already been registered" 告警。
  // 这段守卫此前在 antdv 端遗漏（注释却写着「完全对齐 vue3」），导致 dev 环境必刷重复注册告警，
  // 且最终生效的是后注册的 Plugin 版本 —— 与 vue3 的安装语义不一致。
  const willInstallPlugins = options.globalProperties !== false

  // 组件全局注册
  if (!(options as Record<string, unknown>).skipComponentRegistration) {
    components.forEach((component: any) => {
      if (!component.name) return
      if (willInstallPlugins && component.isPlugin && component.Plugin) return
      app.component(component.name, component)
    })
  }

  // 全局属性 + per-component Plugin 注册
  if (willInstallPlugins) {
    app.config.globalProperties.$useDialog = useDialogOrig

    components.forEach((component: any) => {
      if (component.isPlugin && component.Plugin) {
        app.use(component.Plugin, (options as Record<string, unknown>)[component.name] || {})
      }
    })
  }

  // provide 全局注入（读时回落到模块级单例，install 之后的 configureEsPlus 依然生效）
  // 读时回落到模块级单例：写死的快照会让 install 之后的 configureEsPlus 无效。
  // 也刻意**不再**展开 `...options` —— 选项已经 configureEsPlus 写进单例。
  app.provide('$EsPlus', createGlobalConfigView({ useDialog: useDialogOrig }))
}

// ─── 命名导出 ───────────────────────────────────────
export { EsTableComp as EsTable }
export { EsFormComp as EsForm }
export { EsDialogComp as EsDialog }
export { useDialogOrig as useDialog }
export { EsCrudPageComp as EsCrudPage }
export { EsErrorBoundaryComp as EsErrorBoundary }
export { SvgIconComp as SvgIcon }
// P1-7：把自定义 ADV 图标放进同步注册表；未注册的合法图标名走惰性兜底（不影响首屏）。
export { registerAntdIcons } from './utils/icon'
export { configureEsPlusCore as configureEsPlus }
export { httpRequest }
export { install }
// vxe 打印辅助（合并单元格打印），三端统一从 @es-plus/core 再导出
export { patchHtmlRowSpans } from '@es-plus/core'
// P0-3：组合页运行时 SDK（与生成器共用 channel 词表与校验；实现与类型在 @es-plus/core）
export { useComposition } from '@es-plus/core'
export { evalExpr } from '@es-plus/core'
export { CrudServiceError, defineCrudService } from '@es-plus/core'
export type {
  CrudResponseMapping,
  CrudService,
  CrudServiceAction,
  CrudServiceEndpoints,
  CrudServiceErrorInit,
  CrudServiceErrorKind,
  CrudServiceOptions,
  CrudServiceRequest,
  CrudServiceTransport,
} from '@es-plus/core'

export type { EsPlusGlobalConfig } from './config'
export type { CrudPageSchema, CrudPageProps, CrudPageEmits, CrudPageExpose } from './components/es-crud-page'
// ── 跨渲染器契约（须与 core/public-types PUBLIC_CONTRACT_TYPES 一致）──
// 配置类类型在 antdv 做 Ant Design Vue 特化，从本地 ./types 导出（形状兼容 core）
export type {
  FormItemOption, FormItemOptionOf, EsFormModel, FormDataOption, ApiParams, BtnConfig, LayoutFormProps,
  FormGroupOption, FormGroupLayout,
  TableColumn, TableColumnDataOption, TableOptions, PaginationConfig, DialogOptions,
  DialogModalOptions, DialogDrawerOptions, DialogCallOptions,
  EsFormInstance, EsTableInstance, EsPlusOptions,
} from './types'
// 框架无关契约类型三端一致，直接透传 @es-plus/core
export type {
  ModelData, RenderFn, AnyVNode, EsButtonType, EsButtonSize, EsTableSize,
  FormType, ConfigTableOut, ListenToCallBack, TableEngineExposed, CellEditPayload,
  VxeEditRender, VxeEditConfig, VxeExportConfig, VxeToolbarConfig, VxeColumnConfig,
  VxeKeyboardConfig, VxeMouseConfig, VxeValidConfig, VxeFooterMethod,
  VxeTreeConfig, VxeProxyConfig, VxeExpandConfig, VxeSeqConfig,
  ColumnFilterMode, TableColumnFilterOption,
} from '@es-plus/core'
// 对齐 vue3：导出 CRUD 高级类型
export type {
  CrudAction,
  CrudBtnConfig,
  OperationColumnConfig,
  RowBtnConfig,
  RowBtnContext,
  CrudDialogConfig,
  DialogRenderContext,
  DialogBtnConfig,
  DialogActionContext
} from './components/es-crud-page'

export default { version, install }

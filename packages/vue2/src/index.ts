/**
 * @es-plus/vue2 主入口
 *
 * 与 Vue 3 版本（packages/es-plus）的关键差异：
 *   1. install 签名为 (Vue: typeof Vue, options) 而非 (app: App, options)
 *   2. 全局组件注册：Vue.component(name, comp) 而非 app.component(name, comp)
 *   3. 全局属性注入：Vue.prototype.$xxx 而非 app.config.globalProperties
 *   4. 跨组件依赖注入：通过 Vue.mixin 全局 provide，而非 app.provide
 *
 * 用户使用方式（在 main.js / main.ts 中）：
 *
 * 不论 Vue 版本，用户都不需要手动 `Vue.use(VueCompositionAPI)`：
 *   - Vue 2.7+：本库的 vue-compat 直接使用 vue 原生 Composition API
 *   - Vue 2.6：本库 install() 会自动调用 `Vue.use(VueCompositionAPI)` 安装 polyfill
 *
 *   ┌─ Vue 2.6 / 2.7 通用 ─────────────────────────┐
 *   │ import Vue from 'vue'                          │
 *   │ import ElementUI from 'element-ui'             │
 *   │ import 'element-ui/lib/theme-chalk/index.css'  │
 *   │ import EsPlus from '@es-plus/vue2'             │
 *   │                                                │
 *   │ Vue.use(ElementUI)                             │
 *   │ Vue.use(EsPlus, { permission: (v) => true })   │
 *   └────────────────────────────────────────────────┘
 *
 * 注意：在 Vue 2.7 项目中**不要**额外 `Vue.use(VueCompositionAPI)`，否则原生 setup
 * 与 polyfill 的 wrappedData 会双重执行，本库 install 会发出警告。
 *
 * 配置示例：
 *   Vue.use(EsPlus, {
 *     permission: (value) => userPermissions.includes(value),
 *     componentSize: 'small',
 *     skipComponentRegistration: false, // true 时跳过组件全局注册（按需导入场景）
 *     globalProperties: true,           // false 时跳过 Vue.prototype.$useDialog 注入
 *   })
 */

import { configureEsPlus, resolveLocaleName } from '@es-plus/core'
import { applyElementLocale, elementLocaleHint, type ElementLocaleApply } from './element-locale'
// 全局 HTTP 请求自由函数：供 AI 生成的 CRUD 包装代码 import 后直接调用
import { httpRequest, createGlobalConfigView } from '@es-plus/core'
import type { EsTableGlobalConfig, EsFormGlobalConfig } from '@es-plus/core'
import type { Vue2Constructor } from './vue-compat'
import { isVue27Plus, VueCompositionAPIPlugin } from './vue-compat'

import EsForm from './components/es-form'
import EsTable from './components/es-table'
import EsDialog, { useDialog } from './components/es-dialog'
import EsCrudPage from './components/es-crud-page'
import EsErrorBoundary from './components/es-error-boundary'
import SvgIcon from './components/svg-icon'

// 组件清单（用于全局注册）
const components = [EsForm, EsTable, EsDialog, EsCrudPage, EsErrorBoundary, SvgIcon]

interface InstallOptions extends Record<string, unknown> {
  /** 是否跳过组件的全局注册（按需导入场景下置为 true） */
  skipComponentRegistration?: boolean
  /** 是否跳过 Vue.prototype 上的全局属性注入（默认 true 注入） */
  globalProperties?: boolean
  /** 各组件级默认配置（形状见 core 的 EsTableGlobalConfig / EsFormGlobalConfig） */
  EsTable?: EsTableGlobalConfig
  EsForm?: EsFormGlobalConfig
  EsDialog?: Record<string, unknown>
}

/**
 * Vue 2 插件安装函数
 *
 * 与 Vue 3 版本的安装逻辑保持语义一致：
 *   - 写入模块级单例（configureEsPlus），让 composable 内部能读到全局配置
 *   - 全局注册组件（除非 skipComponentRegistration: true）
 *   - 注入全局属性（Vue.prototype.$useDialog）
 *   - 通过 Vue.mixin 实现 provide('$EsPlus') 全局可注入
 */
const install = (Vue: Vue2Constructor, options: InstallOptions = {}) => {
  // 自动管理 @vue/composition-api 安装：
  //   - Vue 2.6.x：必须装 polyfill，否则库内 setup / inject / ref 等无法工作
  //   - Vue 2.7+：原生支持 Composition API，不应安装 polyfill；如已被用户主动
  //     `Vue.use(VueCompositionAPI)`，原生 setup 与 polyfill 的 wrappedData 会双重
  //     执行，导致 "setup binding ... already declared" 与 "inject() outside setup"
  //     等告警。这里只能发警告，无法在运行时卸载 plugin。
  const alreadyInstalled = (Vue as unknown as Record<string, unknown>).__composition_api_installed__ === true
  if (!isVue27Plus) {
    if (!alreadyInstalled && VueCompositionAPIPlugin) {
      Vue.use(VueCompositionAPIPlugin as any)
    }
  } else if (alreadyInstalled) {
    // eslint-disable-next-line no-console
    console.warn(
      '[@es-plus/vue2] Vue 2.7+ detected together with @vue/composition-api plugin already installed. ' +
        'This causes setup() to run twice (once natively, once via the polyfill\'s data() wrapper) and ' +
        'will produce "setup binding ... already declared" warnings. Remove `Vue.use(VueCompositionAPI)` ' +
        'from your main.js — Vue 2.7 has Composition API natively.',
    )
  }

  // 写入全局配置单例（permission / 默认 size 等）。
  // 旧形状（`EsTable.methods.*` 嵌套、`configQueryfieldOutput` 小写 f、`$httpRequest`
  // 带前缀）全部由 core 的 configureEsPlus **写入时**归一 —— 此前这里有一份本地
  // normalizeLegacyOptions 做同样的三件事，任一处漏改就是一类「配了等于没配」。
  configureEsPlus(options as any)

  /**
   * D9（vue2 端）：Element UI 的 locale 是**全局单例**，没有 `ElConfigProvider`
   * 也没有可注入的 key（vue3 / antdv 那种按子树注入在这里做不到）。
   *
   * 所以只在**宿主显式把 locale 交给 ESPlus** 时替它调 `use()`，让 Element UI 跟上；
   * 宿主自己 `Vue.use(ElementUI, { locale })` 配置时不该再给 ESPlus 传 locale ——
   * 两边都配会互相覆盖（谁后跑谁生效），这一点写进 README。
   *
   * 判定「显式传了」而不是「猜宿主配了什么」：Element UI 不导出当前 lang，猜错会
   * 静默改掉宿主的选择 —— 那比不改更糟。
   */
  if (options.locale !== undefined) {
    const name = resolveLocaleName()
    // 宿主可用 `elementLocaleApply` 一行接上（拿到 locale 名，自行调 Element UI 的 use/Vue.use）。
    const applied = applyElementLocale(name, {
      apply: options.elementLocaleApply as ElementLocaleApply | undefined,
    })
    if (!applied && !options.silenceLocaleNotice) {
      // eslint-disable-next-line no-console
      console.warn(elementLocaleHint(name))
    }
  }

  // 全局注册所有组件
  if (!options.skipComponentRegistration) {
    components.forEach((component) => {
      const compName = (component as unknown as { name?: string }).name
      if (compName) {
        Vue.component(compName, component as any)
      }
    })
  }

  if (options.globalProperties !== false) {
    // 编程式弹窗挂到 Vue.prototype 上，方便 Options API 通过 this.$useDialog() 调用
    ;(Vue as unknown as { prototype: Record<string, unknown> }).prototype.$useDialog = useDialog
  }

  /**
   * Vue 2 没有 app.provide()，但可以通过 Vue.mixin 在每个组件实例上注入 provide：
   *   Vue.mixin({ provide: { $EsPlus: { ... } } })
   *
   * 注意：此处的 provide 在 Vue 2 中是函数还是对象都可以。
   * 内部组件通过 inject('$EsPlus') 即可拿到（与 Vue 3 版本 API 完全一致）。
   */
  Vue.mixin({
    provide: {
      // 读时回落到模块级单例：Vue.mixin 的 provide 是 install 时的静态快照，
      // 不做这层回落的话，install 之后调用 configureEsPlus() 改不动任何组件行为。
      $EsPlus: createGlobalConfigView({ useDialog }),
    },
  })
}

// ─── 命名导出 ───
export {
  EsForm,
  EsTable,
  EsDialog,
  EsCrudPage,
  EsErrorBoundary,
  SvgIcon,
  useDialog,
  configureEsPlus,
  httpRequest,
  install,
}

// vxe 打印辅助（合并单元格打印），三端统一从 @es-plus/core 再导出
export { patchHtmlRowSpans } from '@es-plus/core'
// P0-3：组合页运行时 SDK（纯函数、无 Vue 依赖；实现与类型在 @es-plus/core）。
// Vue 2.7 可在 setup() 里传 ref 使用；生成的 vue2 组合页仍为 Options API 内联接线。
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


// ─── 类型导出（与 Vue 3 版本保持完全一致的类型契约） ───
export type {
  CrudPageSchema,
  CrudAction,
  CrudBtnConfig,
  TableBtnConfig,
  OperationColumnConfig,
  RowBtnConfig,
  RowBtnContext,
  CrudDialogConfig,
  DialogRenderContext,
  DialogBtnConfig,
  DialogActionContext,
} from './components/es-crud-page'

// ─── 类型导出（跨渲染器契约，须与 core/public-types PUBLIC_CONTRACT_TYPES 一致） ───
// vue2 不做框架特化，全部契约类型直接透传 @es-plus/core 权威定义。
export type {
  ModelData,
  RenderFn,
  AnyVNode,
  EsButtonType,
  EsButtonSize,
  EsTableSize,
  ApiParams,
  FormType,
  FormItemOption,
  FormItemOptionOf,
  EsFormModel,
  FormDataOption,
  BtnConfig,
  LayoutFormProps,
  FormGroupOption,
  FormGroupLayout,
  ListenToCallBack,
  TableColumn,
  TableColumnDataOption,
  ConfigTableOut,
  TableOptions,
  PaginationConfig,
  DialogOptions,
  DialogModalOptions,
  DialogDrawerOptions,
  DialogCallOptions,
  EsFormInstance,
  EsTableInstance,
  EsPlusOptions,
  VxeEditRender,
  VxeEditConfig,
  VxeExportConfig,
  VxeToolbarConfig,
  VxeColumnConfig,
  VxeKeyboardConfig,
  VxeMouseConfig,
  VxeValidConfig,
  VxeFooterMethod,
  TableEngineExposed,
  CellEditPayload,
  VxeTreeConfig,
  VxeProxyConfig,
  VxeExpandConfig,
  VxeSeqConfig,
  ColumnFilterMode,
  TableColumnFilterOption,
} from '@es-plus/core'

// ─── 默认导出（带 install 的对象，可直接 Vue.use()） ───
// Version is injected at build time from package.json via vite define.
declare const __PKG_VERSION__: string
export default {
  version: __PKG_VERSION__,
  install,
}

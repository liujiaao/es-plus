/**
 * `@es-plus/vue2/vue26` —— Vue 2.6 宿主映射子路径（C 方案 host shim）
 *
 * 适用场景：生成器产出的 Vue 2 代码按 **Vue 2.7 形状**发出
 * （`import { defineComponent, reactive, ref } from 'vue'`，见 `docs/...` / 评审报告 §2.4、§7）。
 * Vue 2.6 的 `vue` 包没有这些命名导出，构建期把 `vue$` 映射到本模块即可：
 *
 * ```js
 * // vue.config.js（vue-cli 5 / webpack 5）
 * configureWebpack: {
 *   resolve: {
 *     symlinks: false,
 *     alias: {
 *       vue$: '@es-plus/vue2/vue26',
 *       // monorepo / 软链 / 被 pin 过 vue 的宿主（如本仓 es-eui）还需把运行时构建 pin 到宿主，
 *       // 否则 shim 内部的 'vue/dist/vue.runtime.esm.js' 可能解析到 @es-plus/vue2 的
 *       // devDependency vue@2.7（详见 README「Vue 2.6 宿主映射（C）」）。
 *       'vue/dist/vue.runtime.esm.js$': require.resolve('vue/dist/vue.runtime.esm.js'),
 *     },
 *   },
 * }
 * ```
 *
 * 映射后：
 *   - `default`：真实 Vue 运行时构造器（`vue/dist/vue.runtime.esm.js`），可用于
 *     `Vue.use(...)` / `new Vue(...)`；
 *   - 命名导出：Vue 2.6 取自 `@vue/composition-api`；Vue 2.7+ 取自 Vue 运行时原生导出
 *     （即使宿主误配到 shim 也安全，且不会安装 polyfill）。
 *
 * 为什么从 `vue/dist/vue.runtime.esm.js` 而不是 `vue` 导入真实 Vue：
 *   宿主把 `vue$` 别名指向本模块后，shim 内部再 `import 'vue'` 会命中同一别名，形成
 *   自引用（default 变成尚未初始化的自身）。`vue/dist/...` 子路径不匹配 `vue$` 精确别名，
 *   能拿到真实 Vue。选 runtime 构建而非完整构建：保持宿主现有 `vue$` 行为（Vue 2 的
 *   `module` 字段即 `dist/vue.runtime.esm.js`），不把模板编译器带进运行时包。
 *
 * 与 `src/vue-compat.ts` 的关系：
 *   - 两者都按 `Vue.version` 在「2.7 原生 / 2.6 polyfill」间切换，互不替代；
 *   - `vue-compat.ts` 服务包内运行时（根入口），本模块服务**宿主构建期映射**，是独立子路径；
 *   - 复用同一份 `@vue/composition-api`（peer 外部化，不内联）：两个入口引用的是宿主的
 *     同一个模块实例，polyfill 注册的 Vue 也是同一个构造器；
 *   - 2.6 下本模块同样在**模块求值阶段**安装 polyfill（`__composition_api_installed__`
 *     守卫 + `Vue.use` 自身幂等，与 `vue-compat.ts` / 根入口 `install()` 不冲突）：
 *     这样只映射了 `vue$`、没有 import 根入口的宿主也能直接调用 `ref()` 等函数；
 *   - 不导出 `VueCompositionAPIPlugin`：那是根入口/vue-compat 的内部接线，shim 对外只暴露
 *     `vue` 兼容面（default + 命名导出）。
 *
 * 边界：
 *   - Vue 2.7 宿主**不需要**本 shim（原生 `vue` 就有命名导出）；误配也安全；
 *   - 只承诺跨版本可用的 API 集合（见下方导出）；Vue 2.7 独有导出（`isProxy`、
 *     `mergeDefaults` 等）不在兼容面内，2.7 请直接用 `vue`；
 *   - 不替代 `useComposition` 的 `isRef`/plain handle：组合 API 的 ref 是 composition-api
 *     的 sealed `RefImpl`，生成页/手写页按 2.7 形状使用 `.value` 即可，见 README。
 */
import * as VueRuntime from 'vue/dist/vue.runtime.esm.js'
import * as CompositionApi from '@vue/composition-api'
import type { VNode } from 'vue'
import type { VueConstructor } from 'vue'

type RuntimeNamespace = Record<string, unknown> & {
  default?: VueConstructor
}

const runtime = VueRuntime as unknown as RuntimeNamespace

/**
 * 解开模块默认导出。需要兼容三种互操作形态：
 *   1. ESM：`import * as vue` → `{ default: Vue }`（或 2.7 的 runtime 命名空间）；
 *   2. esbuild 的 CJS 输出：`__toESM(require(...), 1)` 在 node 模式下得到
 *      `{ default: { default: Vue } }`（把整个命名空间再包一层 default）；
 *   3. CJS/UMD 直接 require 到构造器：`{ default: Vue }` 或构造器本身。
 * 因此跟着 `default` 最多解三层；构造器是函数，遇到即停，不会误伤 Vue 自身属性。
 */
function unwrapModuleDefault(mod: unknown): unknown {
  let cur: unknown = mod
  for (let depth = 0; depth < 3; depth++) {
    if (!cur || typeof cur !== 'object' || !('default' in (cur as object))) break
    cur = (cur as { default: unknown }).default
  }
  return cur
}

/** 真实 Vue 构造器（ESM / CJS 互操作都解到构造器） */
const Vue = unwrapModuleDefault(runtime) as VueConstructor

// 与 vue-compat.ts 相同的版本判定：读 `Vue.version`，按 major.minor 选 API 来源。
// （Vue 构造器上一定有 version；Vue 2.7 的 runtime 命名空间不导出 version，不能从命名空间读。）
const versionString: string = (Vue as unknown as { version?: string }).version || ''
const [majorStr = '0', minorStr = '0'] = versionString.split('.')
/** Vue 2.7+ 原生支持 Composition API，无需 polyfill（导出的测试/排障用） */
export const isVue27Plus: boolean = Number(majorStr) === 2 && Number(minorStr) >= 7

// 插件同样要解 default：ESM 下 `CompositionApi.default` 是 { install }；esbuild CJS 的
// node 模式互操作下是 `{ default: 命名空间 }` 再一层。
const compositionApiPlugin = unwrapModuleDefault(CompositionApi)

// 2.6：在模块求值阶段安装 polyfill（与 vue-compat.ts:53-61 等价）。1.6.0 的事故表明
// 只靠 `install()` 会晚于模块顶层 ref() 调用；映射入口可能被不 import 根入口的宿主使用，
// 所以这里也必须自带幂等安装。2.7 绝不安装（避免 setup 双跑）。
if (!isVue27Plus) {
  const VueCtor = Vue as unknown as {
    use?: (plugin: unknown) => unknown
    __composition_api_installed__?: boolean
  }
  const plugin = compositionApiPlugin as { install?: unknown } | null | undefined
  if (
    !VueCtor.__composition_api_installed__ &&
    typeof VueCtor.use === 'function' &&
    plugin &&
    typeof plugin.install === 'function'
  ) {
    VueCtor.use(plugin)
  }
}

// 选择 API 源：
//   2.7+ → Vue 运行时原生命名导出（`vue/dist/vue.runtime.esm.js` 上的 ref/reactive/...）
//   2.6  → @vue/composition-api polyfill
// 两个候选源都通过静态 import 引入（构建器可分析、不产生动态 require）；运行时只读一份。
// 2.6 的 runtime 构建没有这些键，但 isVue27Plus 为 false，永远不会读到它们；反向同理。
const api: typeof CompositionApi = (
  isVue27Plus ? (runtime as unknown as typeof CompositionApi) : CompositionApi
) as typeof CompositionApi

// ─── 命名导出（跨版本兼容面） ───
//
// 不能用 `export { ref } from 'vue'` 这类静态 re-export：来源随运行时版本变化。
// 与 vue-compat.ts 一致，采用「局部常量 + export 列表」；类型统一以 @vue/composition-api
// 为准（Vue 2.6 与 2.7 的 Composition API 形状兼容，2.7 原生实现是它的超集）。

const _defineComponent = api.defineComponent
const _ref = api.ref
const _shallowRef = api.shallowRef
const _reactive = api.reactive
const _shallowReactive = api.shallowReactive
const _shallowReadonly = api.shallowReadonly
const _readonly = api.readonly
const _computed = api.computed
const _customRef = api.customRef
const _triggerRef = api.triggerRef
const _watch = api.watch
const _watchEffect = api.watchEffect
const _watchPostEffect = api.watchPostEffect
const _watchSyncEffect = api.watchSyncEffect
const _onMounted = api.onMounted
const _onUnmounted = api.onUnmounted
const _onBeforeUnmount = api.onBeforeUnmount
const _onBeforeMount = api.onBeforeMount
const _onUpdated = api.onUpdated
const _onBeforeUpdate = api.onBeforeUpdate
const _onActivated = api.onActivated
const _onDeactivated = api.onDeactivated
const _onErrorCaptured = api.onErrorCaptured
const _onServerPrefetch = api.onServerPrefetch
const _provide = api.provide
const _inject = api.inject
// 显式标注：`nextTick` 的类型是 Vue 实例 `$nextTick` 的别名，若让 TS 推断，
// vite-plugin-dts 会输出未导入的 `Vue$1`（现有 vue-compat.d.ts 即如此）；标注后
// 生成 `typeof CompositionApi.nextTick`，消费者无需 skipLibCheck 也能解析。
const _nextTick: typeof CompositionApi.nextTick = api.nextTick
const _getCurrentInstance = api.getCurrentInstance
const _toRefs = api.toRefs
const _toRef = api.toRef
const _unref = api.unref
const _isRef = api.isRef
const _isReactive = api.isReactive
const _isReadonly = api.isReadonly
const _toRaw = api.toRaw
const _markRaw = api.markRaw
const _set = api.set
const _del = api.del
const _effectScope = api.effectScope
const _getCurrentScope = api.getCurrentScope
const _onScopeDispose = api.onScopeDispose
const _defineAsyncComponent = api.defineAsyncComponent

// `h` 的类型在 @vue/composition-api 内部使用了未导出的命名空间 `H`（直接导出会触发
// TS4023），Vue 2.7 原生 `h` 的 this 约束在 setup 内调用会触发 TS2684 —— 与 vue-compat.ts
// 相同，固定到无 this 约束的可调用签名。
type CreateElementLike = (tag?: any, data?: any, children?: any) => VNode
const _h: CreateElementLike = api.h as unknown as CreateElementLike

export {
  _defineComponent as defineComponent,
  _ref as ref,
  _shallowRef as shallowRef,
  _reactive as reactive,
  _shallowReactive as shallowReactive,
  _shallowReadonly as shallowReadonly,
  _readonly as readonly,
  _computed as computed,
  _customRef as customRef,
  _triggerRef as triggerRef,
  _watch as watch,
  _watchEffect as watchEffect,
  _watchPostEffect as watchPostEffect,
  _watchSyncEffect as watchSyncEffect,
  _onMounted as onMounted,
  _onUnmounted as onUnmounted,
  _onBeforeUnmount as onBeforeUnmount,
  _onBeforeMount as onBeforeMount,
  _onUpdated as onUpdated,
  _onBeforeUpdate as onBeforeUpdate,
  _onActivated as onActivated,
  _onDeactivated as onDeactivated,
  _onErrorCaptured as onErrorCaptured,
  _onServerPrefetch as onServerPrefetch,
  _provide as provide,
  _inject as inject,
  _nextTick as nextTick,
  _getCurrentInstance as getCurrentInstance,
  _toRefs as toRefs,
  _toRef as toRef,
  _unref as unref,
  _isRef as isRef,
  _isReactive as isReactive,
  _isReadonly as isReadonly,
  _toRaw as toRaw,
  _markRaw as markRaw,
  _set as set,
  _del as del,
  _effectScope as effectScope,
  _getCurrentScope as getCurrentScope,
  _onScopeDispose as onScopeDispose,
  _defineAsyncComponent as defineAsyncComponent,
  _h as h,
}

// 默认导出：真实 Vue 运行时构造器。
// 注意不是 @vue/composition-api 的 default（那是 { install } 插件，没有 .extend/.component）。
export default Vue

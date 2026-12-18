/**
 * `@es-plus/vue2/vue26` 宿主 shim —— Vue 2.6 分支（模块 mock）
 *
 * 单测进程里的 vue 固定是 2.7.16（devDependency），无法同时装 2.6.14；这里用 mock 把
 * 「运行时的 Vue 2.6.14 + @vue/composition-api 1.7.2」的形状钉住，验证 shim 在 2.6 下：
 *   1. 模块求值阶段就安装 polyfill（`Vue.use(VueCompositionAPI)`，仅一次）；
 *   2. default 是真实 Vue 构造器（mock 的 2.6.14 函数，带 .use/.version），不是插件对象；
 *   3. 命名导出取自 @vue/composition-api，安装后即可调用（ref 不再抛「must call Vue.use」）。
 *
 * 真实 Vue 2.6.14 + 真实 comp-api 的 webpack 构建/挂载验证见 `.tmp-eval/vue2-p0/report-shim.md`
 * （spike 复跑脚本 `verify-vue26/`）；本文件不把 mock 当作 2.6 运行证据。
 */
import { describe, expect, it, vi } from 'vitest'

const { state } = vi.hoisted(() => ({
  state: { installed: false, installCalls: 0, refCalls: 0 },
}))

// 2.6 的 runtime 构建只导出 default；shim 从 'vue/dist/vue.runtime.esm.js' 拿真实 Vue。
vi.mock('vue/dist/vue.runtime.esm.js', () => {
  const Vue = function Vue() {} as unknown as Record<string, any>
  Vue.version = '2.6.14'
  Vue.__composition_api_installed__ = false
  Vue.use = (plugin: { install?: () => void }) => {
    state.installCalls += 1
    plugin?.install?.()
    Vue.__composition_api_installed__ = true
    return Vue
  }
  Vue.component = () => {}
  Vue.mixin = () => {}
  Vue.extend = () => {}
  Vue.prototype = {}
  return { default: Vue }
})

// 真实 @vue/composition-api 1.7.2 的「未安装即抛」行为当判据：若 shim 没有在求值阶段
// 安装 polyfill，下面 ref() 会直接抛错；同时 mock 要求被 shim 读取的命名导出全部存在。
vi.mock('@vue/composition-api', () => {
  const plugin = {
    install() {
      state.installed = true
    },
  }
  const ref = (value: unknown) => {
    if (!state.installed) {
      throw new Error(
        '[vue-composition-api] must call Vue.use(VueCompositionAPI) before using any function.'
      )
    }
    state.refCalls += 1
    return { value }
  }
  const noop = () => {}
  const api: Record<string, unknown> = { default: plugin, ref }
  for (const name of [
    'defineComponent',
    'shallowRef',
    'reactive',
    'shallowReactive',
    'shallowReadonly',
    'readonly',
    'computed',
    'customRef',
    'triggerRef',
    'watch',
    'watchEffect',
    'watchPostEffect',
    'watchSyncEffect',
    'onMounted',
    'onUnmounted',
    'onBeforeUnmount',
    'onBeforeMount',
    'onUpdated',
    'onBeforeUpdate',
    'onActivated',
    'onDeactivated',
    'onErrorCaptured',
    'onServerPrefetch',
    'provide',
    'inject',
    'nextTick',
    'getCurrentInstance',
    'toRefs',
    'toRef',
    'unref',
    'isRef',
    'isReactive',
    'isReadonly',
    'toRaw',
    'markRaw',
    'set',
    'del',
    'effectScope',
    'getCurrentScope',
    'onScopeDispose',
    'defineAsyncComponent',
    'h',
  ]) {
    if (!(name in api)) api[name] = noop
  }
  return api
})

import shimVue, * as shim from '../src/vue26'
const shimAny = shim as unknown as Record<string, any>

describe('@es-plus/vue2/vue26 — Vue 2.6 分支（mock 2.6.14 + comp-api 1.7.2 形状）', () => {
  it('模块求值阶段就安装 polyfill（仅一次），default 是 Vue 2.6 构造器', () => {
    expect(state.installed).toBe(true)
    expect(state.installCalls).toBe(1)
    expect(shimAny.isVue27Plus).toBe(false)
    expect(typeof shimVue).toBe('function')
    expect(shimVue.version).toBe('2.6.14')
    expect(typeof shimVue.use).toBe('function')
    expect(shimVue.install).toBeUndefined()
    expect((shimVue as unknown as { __composition_api_installed__?: boolean }).__composition_api_installed__).toBe(true)
  })

  it('命名导出取自 @vue/composition-api，安装后可直接调用', () => {
    expect(typeof shimAny.ref).toBe('function')
    expect(shimAny.ref(1)).toEqual({ value: 1 })
    expect(state.refCalls).toBe(1)
    for (const name of [
      'defineComponent',
      'ref',
      'reactive',
      'computed',
      'watch',
      'watchEffect',
      'onMounted',
      'onUnmounted',
      'onBeforeUnmount',
      'onBeforeMount',
      'provide',
      'inject',
      'h',
      'getCurrentInstance',
      'nextTick',
    ]) {
      expect(typeof shimAny[name], `${name} 应为函数`).toBe('function')
    }
  })
})

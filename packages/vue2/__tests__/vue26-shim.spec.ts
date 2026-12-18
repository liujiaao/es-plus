/**
 * `@es-plus/vue2/vue26` 宿主 shim 测试（真实 Vue 2.7 上下文 + 产物/exports 契约）
 *
 * 本包 vitest 环境的 vue 是 devDependency 2.7.16（见 package.json），所以这里覆盖的是：
 *   1. 2.7 误配 shim 时的安全性：命名导出走 Vue 原生、不安装 polyfill；
 *   2. default 是真实 Vue 构造器（不是 @vue/composition-api 的 { install } 插件），
 *      能直接 `new Vue(...).$mount()`，setup 里用 shim 的 ref/computed/provide/inject/
 *      生命周期/nextTick 能真实挂载出 DOM；
 *   3. 构建产物与 package.json exports 契约（ESM/CJS 双产物、外部化、d.ts 自包含）。
 *
 * 真实 Vue 2.6.14 上下文（真实 Vue + 真实 @vue/composition-api + webpack 5 别名解析）
 * 无法在单测进程里同时装两个 vue 版本，验证记录见 `.tmp-eval/vue2-p0/report-shim.md`；
 * 2.6 分支的选择/安装逻辑由 `vue26-shim-26-branch.spec.ts` 用 mock 覆盖。
 */
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import VueFromVue from 'vue'
import * as VueRuntime from 'vue/dist/vue.runtime.esm.js'
// 从构建产物导入（不是 src）：dist 引用 'vue/dist/vue.runtime.esm.js'，与上面的
// VueRuntime 是同一模块实例；由此验证产物本身在 Vue 2.7 下可用。
// @ts-expect-error — dist 无类型入口，这里只做运行时形状断言（类型由 dist/vue26.d.ts 契约测试覆盖）
import shimVue, * as shim from '../dist/vue26.js'

const here = dirname(fileURLToPath(import.meta.url))
const pkgRoot = join(here, '..')
const dist = join(pkgRoot, 'dist')
const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf-8'))

/** 任务/文档承诺的生成片段与手写组合常用 API */
const REQUIRED_APIS = [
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
] as const
const shimAny = shim as unknown as Record<string, any>

describe('@es-plus/vue2/vue26 — shim 形状（真实 Vue 2.7 上下文）', () => {
  it('default 是真实 Vue 构造器，可用于 Vue.use / Vue.component / new Vue', () => {
    expect(typeof shimVue).toBe('function')
    // 来自真实 Vue 运行时构建（与 shim 自己 import 的 runtime 模块同一实例）。
    // 注意：单测里 `import Vue from 'vue'` 被 vitest 外部化为 CJS（vue.runtime.common.dev.js），
    // 与 runtime ESM 是两个模块实例，故这里比版本/构造器行为而不是引用相等；
    // 真实 webpack 构建中 `vue$` 映射后二者是同一个构造器（见 report-shim.md 的 2.6 验证）。
    expect(shimVue).toBe((VueRuntime as unknown as { default?: unknown }).default)
    expect(typeof shimVue.version).toBe('string')
    expect(shimVue.version).toBe(VueFromVue.version)
    expect(typeof shimVue.use).toBe('function')
    expect(typeof shimVue.component).toBe('function')
    expect(typeof shimVue.mixin).toBe('function')
    expect(typeof shimVue.extend).toBe('function')
    // 不能是 composition-api 的 default（{ install } 插件），否则 new Vue / Vue.extend 会崩
    expect(shimVue.install).toBeUndefined()
  })

  it('2.7 下所有承诺的命名导出都是函数', () => {
    for (const name of REQUIRED_APIS) {
      expect(typeof shimAny[name], `${name} 应为函数`).toBe('function')
    }
    // 兼容面的扩展导出（markRaw/set/toRefs/isRef/...）也必须是函数
    for (const name of [
      'shallowRef',
      'shallowReactive',
      'shallowReadonly',
      'readonly',
      'customRef',
      'triggerRef',
      'watchPostEffect',
      'watchSyncEffect',
      'onUpdated',
      'onBeforeUpdate',
      'onActivated',
      'onDeactivated',
      'onErrorCaptured',
      'onServerPrefetch',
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
    ]) {
      expect(typeof shimAny[name], `${name} 应为函数`).toBe('function')
    }
  })

  it('2.7 下取自 Vue 原生导出（不经过 polyfill），且不安装 composition-api', () => {
    expect(shimAny.isVue27Plus).toBe(true)
    // 同一模块实例 → 引用相等；证明 2.7 分支没有退回 @vue/composition-api
    for (const name of REQUIRED_APIS) {
      expect(shimAny[name], `${name} 应等于 Vue 原生导出`).toBe((VueRuntime as unknown as Record<string, any>)[name])
    }
    expect((shimVue as unknown as { __composition_api_installed__?: boolean }).__composition_api_installed__).not.toBe(true)
  })

  it('在真实 Vue 2.7 下能挂载组件：setup + ref/computed/provide/inject + 生命周期 + nextTick', async () => {
    const hooks: string[] = []
    let countRef: { value: number } | undefined
    let instanceSeen: unknown

    const Child = shimAny.defineComponent({
      setup() {
        const tag = shimAny.inject('shim-tag', 'missing')
        return () => shimAny.h('span', { attrs: { id: 'shim-child' } }, String(tag))
      },
    })

    const Root = shimAny.defineComponent({
      setup() {
        const count = shimAny.ref(1)
        countRef = count
        const doubled = shimAny.computed(() => count.value * 2)
        shimAny.provide('shim-tag', 'from-parent')
        instanceSeen = shimAny.getCurrentInstance()
        shimAny.onBeforeMount(() => hooks.push('beforeMount'))
        shimAny.onMounted(() => {
          hooks.push('mounted')
          count.value = 2
        })
        shimAny.onBeforeUnmount(() => hooks.push('beforeUnmount'))
        shimAny.onUnmounted(() => hooks.push('unmounted'))
        return { count, doubled, hasInstance: instanceSeen != null }
      },
      render(this: any, h: any) {
        return h('div', { attrs: { id: 'shim-root' } }, [
          h('span', { attrs: { id: 'shim-count' } }, `${this.count}:${this.doubled}:${this.hasInstance}`),
          h(Child),
        ])
      },
    })

    const vm = new (shimVue as unknown as new (o: unknown) => any)({
      render: (h: any) => h(Root),
    }).$mount()
    await shimAny.nextTick()
    await shimAny.nextTick()

    expect(hooks).toContain('beforeMount')
    expect(hooks).toContain('mounted')
    expect(instanceSeen).toBeTruthy()
    expect(countRef?.value).toBe(2)
    expect(vm.$el.querySelector('#shim-count').textContent).toBe('2:4:true')
    expect(vm.$el.querySelector('#shim-child').textContent).toBe('from-parent')

    vm.$destroy()
    expect(hooks).toContain('beforeUnmount')
    expect(hooks).toContain('unmounted')
  })
})

describe('@es-plus/vue2/vue26 — 产物与 exports 契约', () => {
  it('package.json exports 暴露 ./vue26（types + ESM + CJS），文件真实存在', () => {
    const entry = pkg.exports['./vue26']
    expect(entry).toEqual({
      types: './dist/vue26.d.ts',
      import: './dist/vue26.js',
      require: './dist/vue26.cjs',
      default: './dist/vue26.js',
    })
    for (const rel of [entry.types, entry.import, entry.require]) {
      expect(existsSync(join(pkgRoot, rel)), `${rel} 应已构建`).toBe(true)
    }
    expect(pkg.files).toContain('dist')
    expect(pkg.typesVersions['*'].vue26).toEqual(['dist/vue26.d.ts'])
  })

  it('产品保持外部化：ESM/CJS 均 import 真实 Vue 运行时与 composition-api（不内联）', () => {
    const esm = readFileSync(join(dist, 'vue26.js'), 'utf-8')
    const cjs = readFileSync(join(dist, 'vue26.cjs'), 'utf-8')
    expect(esm).toContain('from "vue/dist/vue.runtime.esm.js"')
    expect(esm).toContain('from "@vue/composition-api"')
    expect(cjs).toContain('require("vue/dist/vue.runtime.esm.js")')
    expect(cjs).toContain('require("@vue/composition-api")')
    // 不内联：一份 shim 只有几 KB；内联 Vue 运行时/polyfill 会是几十上百 KB，
    // 且会在宿主里产生第二个 Vue 实例 / 第二份 composition-api 注册表。
    expect(esm.length).toBeLessThan(20_000)
    expect(cjs.length).toBeLessThan(20_000)
  })

  it('dist/vue26.d.ts 自包含（只引用 vue / @vue/composition-api，不泄漏 runtime 子路径）', () => {
    const dts = readFileSync(join(dist, 'vue26.d.ts'), 'utf-8')
    expect(dts).toContain("from 'vue'")
    expect(dts).toContain("from '@vue/composition-api'")
    expect(dts).toContain('export default Vue')
    // shim 内部用的 runtime 子路径与 vite-plugin-dts 的 Vue$1 泄漏都不应出现在消费者类型里
    expect(dts).not.toContain('vue/dist/vue.runtime.esm.js')
    expect(dts).not.toContain('Vue$1')
    for (const name of REQUIRED_APIS) {
      expect(dts, `d.ts 应导出 ${name}`).toContain(`as ${name}`)
    }
  })

  it('主入口产物与 exports 保持不变（第二入口不回归主入口）', () => {
    for (const rel of ['es-plus-vue2.js', 'es-plus-vue2.umd.cjs', 'style.css', 'index.d.ts']) {
      expect(existsSync(join(dist, rel)), `${rel} 应保留`).toBe(true)
    }
    expect(pkg.exports['.']).toEqual({
      import: './dist/es-plus-vue2.js',
      require: './dist/es-plus-vue2.umd.cjs',
      types: './dist/index.d.ts',
    })
    expect(pkg.main).toBe('./dist/es-plus-vue2.umd.cjs')
    expect(pkg.module).toBe('./dist/es-plus-vue2.js')
    expect(pkg.types).toBe('./dist/index.d.ts')
  })
})

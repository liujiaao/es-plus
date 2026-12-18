/// <reference types="vite/client" />

// 本行声明 ImportMeta.env（vite/client 提供），是 `import.meta.env.DEV` 能被 tsc 识别的
// 前提 —— vue3 的 shims-vue.d.ts 一直有这一行，另两包此前没有，于是同样写法会报
// TS2339: Property 'env' does not exist on type 'ImportMeta'。三端保持一致。
/**
 * `*.vue` 文件的 TypeScript 模块声明（Vue 2 SFC）
 *
 * 作用：让 tsc / vue-tsc 能正确解析对 .vue 文件的 import：
 *   import EsForm from './es-form.vue'
 *
 * Vue 2 的 SFC 默认导出是一个 ComponentOptions（与 Vue 3 的 DefineComponent 不同），
 * 这里类型留宽以保证消费方调用 .install / .name 等成员时不会报 TS 错误。
 *
 * 注意：实际类型由 Volar / vue-tsc 的 plugin 在编译时增强，运行时不受影响。
 */
declare module '*.vue' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component: any
  export default component
}

/**
 * `vue/dist/vue.runtime.esm.js` 的模块声明（仅类型）。
 *
 * `src/vue26.ts`（`@es-plus/vue2/vue26` 宿主 shim）运行时从 Vue 的 runtime 构建导入
 * 真实 Vue —— 用子路径绕过宿主 `vue$` 别名，避免自引用；`vue` 包的类型没有声明这个
 * 子路径（只有 `types/index.d.ts` 的包入口），这里补上默认导出类型。
 * 仅本包内部使用，不会出现在 dist 的类型声明里。
 */
declare module 'vue/dist/vue.runtime.esm.js' {
  import type { VueConstructor } from 'vue'
  const Vue: VueConstructor
  export default Vue
}

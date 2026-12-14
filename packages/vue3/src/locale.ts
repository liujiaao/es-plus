/**
 * 渲染器侧的 locale 桥（P2-4 运行期热切换）。
 *
 * 逻辑本身在 `@es-plus/core` 的 `createReactiveLocaleBridge`（三端同一份）——
 * 这里只做两件本端才能做的事：
 *   1. 传入本端的 `ref`（vue3 用 `vue` 的，vue2 用 `vue-compat` 的，antdv 用 `vue` 的）；
 *   2. 重新导出 `resolveBuiltinText`。
 *
 * 组件必须从**本模块** import `resolveBuiltinText`（而不是直接 `from '@es-plus/core'`），
 * 否则热切换无效 —— 会读到 core 的静态函数，拿不到这里的响应式依赖。
 */
import { ref } from 'vue'
import { createReactiveLocaleBridge } from '@es-plus/core'

export const { resolveBuiltinText } = createReactiveLocaleBridge({ ref })

/**
 * 渲染器侧的 locale 桥（P2-4 运行期热切换）。
 *
 * 逻辑本身在 `@es-plus/core` 的 `createReactiveLocaleBridge`（三端同一份）——
 * 这里只做两件本端才能做的事：
 *   1. 传入本端的 `ref`（Vue 2.7 原生 / 2.6 polyfill 的 `vue-compat` 版）；
 *   2. 重新导出 `resolveBuiltinText`。
 *
 * 组件必须从**本模块** import `resolveBuiltinText`（不要直接 `from '@es-plus/core'`）。
 */
import { ref } from './vue-compat'
import { createReactiveLocaleBridge } from '@es-plus/core'

export const { resolveBuiltinText } = createReactiveLocaleBridge({ ref })

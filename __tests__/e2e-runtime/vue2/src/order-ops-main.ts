// Vue 2.7 生成组合页 fixture 入口（OrderOps）。
//
// 真实装配：Vue 2.7.16 + 真实 Element UI + 真实 `@es-plus/vue2` dist（经 vite.config alias
// 消费构建产物）。生成页 `src/generated-composition/Page.vue` 由
// `scripts/gen-composition-page.mjs` 在 dev server 启动前用**真实 generate_composition**
// 生成（不是手抄）；本入口把全局 `httpRequest` 接到请求栈分发器上。
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import ESPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'
import OrderOpsApp from './OrderOpsApp.vue'
import host, { dispatchHttpRequest } from './order-ops-backend'

Vue.use(ElementUI)

// 供 Playwright spec 读取请求日志 / 请求栈深度 / 探测结果（真实对象引用，随请求更新）。
;(window as any).__orderOpsHost = {
  state: host.state,
  probe: host.probe,
  snapshot: host.snapshot,
  reset: host.reset,
  vueVersion: Vue.version,
}
// 与 CRUD / 片段 fixture 同口径：把未捕获 promise rejection 暴露给 spec。
;(window as any).__unhandled = []
window.addEventListener('unhandledrejection', (e) => {
  const reason = (e as PromiseRejectionEvent).reason
  ;(window as any).__unhandled.push(String((reason && reason.message) || reason))
})

// 全局 httpRequest = 请求栈分发器：栈顶为 OrderOps mock，栈空回落基线（明确拒绝）。
Vue.use(ESPlus, { httpRequest: dispatchHttpRequest })

new Vue({ render: (h) => h(OrderOpsApp) }).$mount('#app')

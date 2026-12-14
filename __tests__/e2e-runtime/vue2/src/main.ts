// Tier 2 fixture 装配 —— 复刻 __tests__/e2e/fixtures/vue2-fresh/src/main.js 的真实装配方式：
// 真实 Vue 2.7 + 真实 Element UI + 真实 @es-plus/vue2 dist（经 vite.config alias 消费构建产物）。
//
// `?app=form`   → 表单行为 fixture（Wave 3·C3，与 vue3/antdv 的 FormApp 同一份字段配置）。
// `?app=parity` → 三端行为矩阵（WP-C1）：与 vue3/antdv 的 ParityApp 逐字段同构。
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import ESPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'
import App from './App.vue'

Vue.use(ElementUI)
Vue.use(ESPlus)

const appKind = new URLSearchParams(window.location.search).get('app')

if (appKind === 'form') {
  import('./FormApp.vue').then(({ default: FormApp }) => {
    new Vue({ render: (h) => h(FormApp) }).$mount('#app')
  })
} else if (appKind === 'parity') {
  import('./ParityApp.vue').then(({ default: ParityApp }) => {
    new Vue({ render: (h) => h(ParityApp) }).$mount('#app')
  })
} else {
  new Vue({ render: (h) => h(App) }).$mount('#app')
}

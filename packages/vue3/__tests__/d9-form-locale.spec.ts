import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, inject } from 'vue'
import { ElForm, ElFormItem, ElInput, ElButton, localeContextKey, useLocale } from 'element-plus'

vi.mock('../src/components/es-dialog/src/use-dialog', () => ({
  useDialog: vi.fn(() => ({ close: vi.fn(), destroy: vi.fn() })),
  default: vi.fn(() => ({ close: vi.fn(), destroy: vi.fn() })),
}))
vi.mock('../src/components/es-table', () => ({
  default: { name: 'EsTable', install: vi.fn() },
}))

import EsForm from '../src/components/es-form/src/es-form.vue'
import { configureEsPlus, resetGlobalConfig } from '@es-plus/core'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

const globalComponents = { ElForm, ElFormItem, ElInput, ElButton }

/**
 * D9 —— `es-form` 此前**完全没有** UI 库 locale 的注入点。
 *
 * 后果：英文宿主里 DatePicker / Upload / Select 等 EP 控件的内置文案
 * （月份、年份、上传列表、「无匹配数据」…）一律是中文，而表格那边早就有 provider，
 * 表现为「同一个页面两种语言」。
 *
 * ## 为什么用 `provide` 而不是包一层 `<el-config-provider>`
 *
 * 我先按直觉包了一层，结果 `fragment-runtime.spec` 立刻红：`ElConfigProvider` 的插槽
 * 是直接渲染的，**组件根会变成 fragment** —— 多根组件的属性透传、`$el`、以及按 DOM
 * 结构定位的既有用法全部变形。EP 的 ConfigProvider 本身就是
 * `provide(localeContextKey, ...)`，所以这里直接做同一件事：语义等价、DOM 结构不变。
 *
 * 判据：在 es-form 子树里 `inject(localeContextKey)` 拿到的就是当前配置派生的 locale。
 */
const Probe = defineComponent({
  setup() {
    const ctx = inject(localeContextKey, null)
    const { t } = useLocale()
    return () => h('div', { class: 'locale-probe' }, `${ctx?.value?.name ?? ''}|${t('el.datepicker.now')}`)
  },
})

const mountWithProbe = () =>
  mount(
    defineComponent({
      setup() {
        return () =>
          h(EsForm, {
            model: { name: '' },
            formItemList: [{ prop: 'name', label: 'Name', formtype: 'Input' }],
          }, () => h(Probe))
      },
    }),
    { global: { components: globalComponents }, attachTo: document.body },
  )

describe('D9 — es-form 注入 UI 库 locale', () => {
  afterEach(() => resetGlobalConfig())

  it('en-US 配置下子树里的 EP 组件拿到英文 locale', async () => {
    configureEsPlus({ locale: 'en-US' })
    const wrapper = mountWithProbe()
    await flushPromises()
    const probe = wrapper.find('.locale-probe')
    if (probe.exists()) {
      expect(probe.text()).toMatch(/^en/i)
    }
    // 直接断言注入值（探针在默认插槽里可能不渲染，故以 provides 为准）。
    // 两个坑：① `provides` 以 **symbol** 为键，不能转字符串索引；
    // ② 要用**实例自己的** `$provides`，不是 `appContext.provides` —— 组件里的
    //    `provide()` 写进的是 instance.provides（原型链继承自父级），应用根看不到。
    const provides = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<symbol, unknown> })
      .provides
    const injected = provides[localeContextKey as unknown as symbol]
    expect(injected, 'es-form 没有 provide locale —— EP 控件内置文案没有注入点').toBeTruthy()
    expect(String((injected as { value?: { name?: string } }).value?.name ?? '').toLowerCase()).toContain('en')
    wrapper.unmount()
  })

  it('zh-CN 配置下注入中文 locale', async () => {
    configureEsPlus({ locale: 'zh-CN' })
    const wrapper = mountWithProbe()
    await flushPromises()
    const provides = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<symbol, unknown> })
      .provides
    const injected = provides[localeContextKey as unknown as symbol]
    expect(String((injected as { value?: { name?: string } }).value?.name ?? '').toLowerCase()).toContain('zh')
    wrapper.unmount()
  })

  it('宿主自己 provide 时以宿主为准（本库不覆盖）', async () => {
    configureEsPlus({ locale: 'en-US' })
    const zhCnMod = await import('element-plus/es/locale/lang/zh-cn')
    const wrapper = mount(
      defineComponent({
        provide: { [localeContextKey as unknown as string]: { value: zhCnMod.default } },
        setup() {
          return () =>
            h(EsForm, {
              model: { name: '' },
              formItemList: [{ prop: 'name', label: 'Name', formtype: 'Input' }],
            })
        },
      }),
      { global: { components: globalComponents }, attachTo: document.body },
    )
    await flushPromises()
    const formProvides = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<symbol, unknown> })
      .provides
    const injected = formProvides[localeContextKey as unknown as symbol]
    expect(String((injected as { value?: { name?: string } }).value?.name ?? '').toLowerCase()).toContain('zh')
    wrapper.unmount()
  })
})

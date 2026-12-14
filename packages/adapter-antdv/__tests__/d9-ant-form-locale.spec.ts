import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { inject, defineComponent, h } from 'vue'
import EsForm from '../src/components/es-form/src/es-form.vue'
import { configureEsPlus, resetGlobalConfig } from '@es-plus/core'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

/**
 * D9(antdv) —— `es-form` 此前**完全没有** UI 库 locale 的注入点。
 *
 * ADV 组件通过 `inject('localeData', {})` 读 `localeData.antLocale[componentName]`
 * （见 `ant-design-vue/es/locale/index.js` 的 LocaleProvider —— 它就是
 * `provide('localeData', state)`）。所以本库 provide 同一形态即可，**不改 DOM**。
 *
 * 为什么不用 `<a-config-provider>` 包一层：插槽直接渲染 → 组件根变 fragment，
 * 多根组件的属性透传 / `$el` / 按 DOM 定位的用法都会变形（vue3 端已经踩过）。
 */
const Probe = defineComponent({
  setup() {
    const data = inject('localeData', null) as { antLocale?: { locale?: string } } | null
    return () => h('div', { class: 'probe' }, String(data?.antLocale?.locale ?? ''))
  },
})

const mountWithProbe = () =>
  mount(
    defineComponent({
      setup() {
        return () =>
          h(
            EsForm,
            {
              model: { name: '' },
              formItemList: [{ prop: 'name', label: 'Name', formtype: 'Input' }],
            },
            () => h(Probe),
          )
      },
    }),
    { attachTo: document.body },
  )

describe('D9(antdv) — es-form 注入 localeData', () => {
  afterEach(() => resetGlobalConfig())

  it('en-US 配置 → 子树拿到 en 的 antLocale', async () => {
    configureEsPlus({ locale: 'en-US' })
    const wrapper = mountWithProbe()
    await flushPromises()
    const provides = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<string, unknown> })
      .provides
    const data = provides.localeData as { antLocale?: { locale?: string; exist?: boolean } } | undefined
    expect(data, 'es-form 没有 provide localeData —— ADV 控件内置文案没有注入点').toBeTruthy()
    expect(String(data?.antLocale?.locale ?? '').toLowerCase()).toContain('en')
    expect(data?.antLocale?.exist, 'ADV 的 LocaleProvider 会带 exist 标记，缺了会被当成「未配置」').toBe(true)
    wrapper.unmount()
  })

  it('zh-CN 配置 → 子树拿到 zh 的 antLocale', async () => {
    configureEsPlus({ locale: 'zh-CN' })
    const wrapper = mountWithProbe()
    await flushPromises()
    const provides = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<string, unknown> })
      .provides
    const data = provides.localeData as { antLocale?: { locale?: string } } | undefined
    expect(String(data?.antLocale?.locale ?? '').toLowerCase()).toMatch(/zh/)
    wrapper.unmount()
  })

  it('宿主已 provide localeData 时不覆盖（宿主优先）', async () => {
    configureEsPlus({ locale: 'en-US' })
    const zhCN = (await import('ant-design-vue/es/locale/zh_CN')).default
    const Host = defineComponent({
      provide: { localeData: { antLocale: { ...zhCN, exist: true } } },
      setup() {
        return () =>
          h(EsForm, {
            model: { name: '' },
            formItemList: [{ prop: 'name', label: 'Name', formtype: 'Input' }],
          })
      },
    })
    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()
    const data = (wrapper.findComponent(EsForm).vm.$ as unknown as { provides: Record<string, unknown> })
      .provides.localeData as { antLocale?: { locale?: string } } | undefined
    expect(String(data?.antLocale?.locale ?? '').toLowerCase()).toMatch(/zh/)
    wrapper.unmount()
  })
})

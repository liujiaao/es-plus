import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ConfigProvider } from 'ant-design-vue'
import EsTable from '../src/components/es-table/src/component.vue'
import { configureEsPlus, resetGlobalConfig } from '@es-plus/core'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

/**
 * D9（antdv 端）—— UI 库 locale 不能写死。
 *
 * 修前 `es-table` / `es-dialog` 都是 `const antLocale = ref(zhCN)`；`es-form` 连注入点都没有。
 * ADV 的默认 locale 是 `en_US`，所以中文宿主里日期面板 / 上传列表 / 下拉「无数据」全是英文，
 * 且没有地方能改 —— 与 vue3 端同一个缺陷的镜像。
 *
 * 判据落在 `a-config-provider` 的 `locale` prop 上（ADV 的文案由它决定）。
 */
const mountTable = () =>
  mount(EsTable, {
    props: { columns: [{ prop: 'name', label: 'Name' }] as never, dataSource: [] as never },
    global: { components: { AConfigProvider: ConfigProvider } },
    attachTo: document.body,
  })

const providerLocaleOf = (wrapper: ReturnType<typeof mountTable>) => {
  const providers = wrapper.findAllComponents(ConfigProvider)
  if (!providers.length) return null
  // 最外层那个 provider 决定子树 locale
  return providers[0].props('locale') as { locale?: string } | undefined
}

describe('D9(antdv) — es-table 的 locale 跟随配置', () => {
  afterEach(() => resetGlobalConfig())

  it('zh-CN 配置 → 中文 locale', async () => {
    configureEsPlus({ locale: 'zh-CN' })
    const wrapper = mountTable()
    await flushPromises()
    const locale = providerLocaleOf(wrapper)
    expect(locale, '没有 a-config-provider —— ADV 文案没有注入点').toBeTruthy()
    expect(String(locale?.locale ?? '').toLowerCase()).toMatch(/zh/)
    wrapper.unmount()
  })

  it('en-US 配置 → 英文 locale（此前写死 zhCN，配了也没用）', async () => {
    configureEsPlus({ locale: 'en-US' })
    const wrapper = mountTable()
    await flushPromises()
    const locale = providerLocaleOf(wrapper)
    expect(String(locale?.locale ?? '').toLowerCase()).toContain('en')
    wrapper.unmount()
  })

  it('宿主用 a-config-provider 指定时尊重宿主', async () => {
    configureEsPlus({ locale: 'en-US' })
    const zhCN = (await import('ant-design-vue/es/locale/zh_CN')).default
    const Host = defineComponent({
      setup() {
        return () =>
          h(
            ConfigProvider,
            { locale: zhCN },
            () => h(EsTable, { columns: [{ prop: 'name', label: 'Name' }], dataSource: [] }),
          )
      },
    })
    const wrapper = mount(Host, { global: { components: {} }, attachTo: document.body })
    await flushPromises()
    await nextTick()
    // 内层 provider 也要拿到宿主的中文（而不是被写死的 zhCN 或配置的 en-US 覆盖成别的）
    const locales = wrapper.findAllComponents(ConfigProvider).map((c) => c.props('locale') as { locale?: string })
    expect(locales.length).toBeGreaterThanOrEqual(2)
    for (const l of locales) expect(String(l?.locale ?? '').toLowerCase()).toMatch(/zh/)
    wrapper.unmount()
  })
})

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, nextTick, h } from 'vue'
import { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider } from 'element-plus'
import EsTable from '../src/components/es-table/src/component.vue'
import { configureEsPlus, resetGlobalConfig } from '@es-plus/core'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

const globalComponents = { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider }

/**
 * D9 —— `es-table` 的 UI 库 locale 不能写死中文。
 *
 * 修前是 `const locale = ref(zhCn)`。后果：宿主调了 `configureEsPlus({ locale: 'en-US' })`
 * 之后，分页器仍是「共 N 条」、空态仍是「暂无数据」—— 因为 EP 的文案由
 * `el-config-provider` 的 `locale` prop 决定，而它被写死成 zhCn。
 *
 * 优先级：宿主 `app.use(ElementPlus, { locale })` 注入的 `elLocale` > 配置派生 > zh-CN。
 *
 * 注：每个用例都**显式**设定 locale。core 的全局单例在同一个 worker 的多个用例间是共享的，
 * 不显式设会让用例依赖执行顺序（实测：单独跑通过、整文件跑时首个用例读到上一个用例的
 * en-US）。空态的默认值（未配置 → 中文）由 core 的 `locale.spec` 覆盖。
 */
const mountTable = () =>
  mount(EsTable, {
    props: { columns: [{ prop: 'name', label: 'Name' }] as never, dataSource: [] as never },
    global: { components: globalComponents },
    attachTo: document.body,
  })

describe('D9 — es-table 的 UI 库 locale 跟随配置', () => {
  beforeEach(() => resetGlobalConfig())
  afterEach(() => resetGlobalConfig())

  it('zh-CN：空态是「暂无数据」', async () => {
    configureEsPlus({ locale: 'zh-CN' })
    const wrapper = mountTable()
    await flushPromises()
    await nextTick()
    expect(wrapper.text()).toContain('暂无数据')
    wrapper.unmount()
  })

  it('configureEsPlus({ locale: "en-US" }) 后空态变英文', async () => {
    configureEsPlus({ locale: 'en-US' })
    const wrapper = mountTable()
    await flushPromises()
    await nextTick()
    const text = wrapper.text()
    expect(text, '配置了 en-US 但空态仍是中文 —— locale 又被写死了').not.toContain('暂无数据')
    expect(text.toLowerCase()).toContain('no data')
    wrapper.unmount()
  })

  it('宿主注入 elLocale 时尊重宿主（本库不覆盖）', async () => {
    // 配置成 en-US，但宿主 `app.use(ElementPlus, { locale: zhCn })` 注入了中文。
    // 期望：**传给 EP 的 locale 用宿主的那个**。
    //
    // 注意断言落在 `el-config-provider` 的 prop 上，而不是可见文案：表格的空态文案
    // 来自 es-plus 自己的字典（`resolveBuiltinText('emptyText')`），不由 EP locale 决定 ——
    // 两者是**两条独立的本地化路径**（字典管产品文案，EP locale 管控件内置文案）。
    configureEsPlus({ locale: 'en-US' })
    const zhCnMod = await import('element-plus/es/locale/lang/zh-cn')
    const Host = defineComponent({
      provide: { elLocale: zhCnMod.default },
      setup() {
        return () => h(EsTable, { columns: [{ prop: 'name', label: 'Name' }], dataSource: [] })
      },
    })
    const wrapper = mount(Host, { global: { components: globalComponents }, attachTo: document.body })
    await flushPromises()
    await nextTick()
    const provider = wrapper.findComponent(ElConfigProvider)
    expect(provider.exists()).toBe(true)
    const locale = provider.props('locale') as { name?: string }
    expect(
      String(locale?.name ?? '').toLowerCase(),
      '宿主注入了中文 locale，但本库仍按配置用英文 —— 覆盖了宿主的设置',
    ).toContain('zh')
    wrapper.unmount()
  })
})

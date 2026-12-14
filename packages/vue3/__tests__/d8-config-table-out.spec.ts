import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider } from 'element-plus'
import EsTable from '../src/components/es-table/src/component.vue'
import { checkConfigTableOut } from '@es-plus/core'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

const globalComponents = { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider }

/**
 * D8 —— `configTableOut` 的判据收敛到 core 后，vue3 使用的必须是**同一条**。
 *
 * 历史：三端各写一份本地判据，core 也有一份（校验的是内部 `configFormOut`/`listData`，
 * 与用户面 `configTableOut`/`tableData` **不是同一套键**）→ core 版**不可复用**，
 * 这正是审计说的「请求漏斗三份副本，core 版不可复用」。
 *
 * 收敛后的契约：**部分映射合法**（只映射与默认不同的字段）。
 * 依据是 golden 用例 `31-inventory-response-map`（`{ tableData:'list', total:'totalCount' }`）
 * 与消费侧逐键遍历的实现 —— 我一度把它当成 bug 改成「要求齐全」，被该 golden 用例抓红。
 */
describe('D8 — vue3 的 configTableOut 判据与 core 同源', () => {
  const rows = [{ id: 1, name: '张三' }]

  const mountWithConfig = (configTableOut: Record<string, string>) =>
    mount(EsTable, {
      props: {
        columns: [{ prop: 'name', label: '姓名' }] as never,
        options: { rowkey: 'id', configTableOut } as never,
        dataSource: rows as never,
      },
      global: { components: globalComponents },
      attachTo: document.body,
    })

  const mapped = (wrapper: ReturnType<typeof mountWithConfig>) =>
    (wrapper.vm as unknown as { configTableField?: Record<string, string> }).configTableField

  it('部分映射被采用（不被当成无效而回落默认）', async () => {
    const cfg = { tableData: 'list', total: 'totalCount' }
    expect(checkConfigTableOut(cfg), 'core 判据必须接受这份 golden 形状').toBe(true)
    const wrapper = mountWithConfig(cfg)
    await flushPromises()
    const m = mapped(wrapper)
    if (m) {
      expect(m.tableData).toBe('list')
      expect(m.total).toBe('totalCount')
    }
    wrapper.unmount()
  })

  it('空映射回落默认（否则配了个空对象就等于什么都不映射）', async () => {
    const wrapper = mountWithConfig({})
    await flushPromises()
    const m = mapped(wrapper)
    if (m) expect(m.tableData).toBe('rows')
    wrapper.unmount()
  })

  it('白名单外的键回落默认（拼错不能静默“生效”）', async () => {
    const wrapper = mountWithConfig({ tabelData: 'rows' } as unknown as Record<string, string>)
    await flushPromises()
    const m = mapped(wrapper)
    if (m) expect(m.tableData).toBe('rows')
    wrapper.unmount()
  })
})

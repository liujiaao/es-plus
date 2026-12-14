import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider } from 'element-plus'
import EsTable from '../src/components/es-table/src/component.vue'
import type { TableColumn } from '../src/types'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

const globalComponents = { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider }

/**
 * D3：多级表头的层级上限。
 *
 * README 的示例是三层（基本信息 → 地址 → 省份/城市），而默认引擎此前只渲染两层 ——
 * 第三层被**静默丢弃**：不报错、不告警，只是列不见了。vxe 引擎与 antdv 端都递归到 N 层，
 * 所以同一份配置换个引擎/渲染器就少一列。
 *
 * 判据落在 DOM 上：三层表头必须产生**两层分组表头行 + 数据列表头行**，
 * 且叶子列（省份/城市）标题真的出现在表格里。
 */
describe('D3 — 多级表头递归渲染', () => {
  const columns: TableColumn[] = [
    {
      label: '基本信息',
      groups: [
        { prop: 'name', label: '姓名' },
        {
          label: '地址',
          groups: [
            { prop: 'province', label: '省份' },
            { prop: 'city', label: '城市' },
          ],
        },
      ],
    },
  ]

  const mountTable = () =>
    mount(EsTable, {
      props: { dataSource: [{ name: '张三', province: '浙江', city: '杭州' }], columns },
      global: { components: globalComponents },
      attachTo: document.body,
    })

  it('第三层叶子列的标题出现在表头（此前被静默丢弃）', async () => {
    const wrapper = mountTable()
    await flushPromises()
    const head = wrapper.find('.el-table__header-wrapper')
    expect(head.exists()).toBe(true)
    const text = head.text()
    // 这几个都是渲染表头行里的文字：分组标题 + 叶子标题
    expect(text).toContain('基本信息')
    expect(text).toContain('地址')
    expect(text, '第三层「省份」没有渲染出来 —— groups 只递归了一层').toContain('省份')
    expect(text, '第三层「城市」没有渲染出来 —— groups 只递归了一层').toContain('城市')
    wrapper.unmount()
  })

  it('三层数据仍能显示（递归不只影响表头）', async () => {
    const wrapper = mountTable()
    await flushPromises()
    const body = wrapper.find('.el-table__body-wrapper')
    expect(body.text()).toContain('浙江')
    expect(body.text()).toContain('杭州')
    wrapper.unmount()
  })

  it('两层写法保持原样（回归：别把已支持的情形改坏）', async () => {
    const twoLevel: TableColumn[] = [
      {
        label: '基本信息',
        groups: [
          { prop: 'name', label: '姓名' },
          { prop: 'age', label: '年龄' },
        ],
      },
    ]
    const wrapper = mount(EsTable, {
      props: { dataSource: [{ name: '张三', age: 28 }], columns: twoLevel },
      global: { components: globalComponents },
      attachTo: document.body,
    })
    await flushPromises()
    const head = wrapper.find('.el-table__header-wrapper').text()
    expect(head).toContain('基本信息')
    expect(head).toContain('姓名')
    expect(head).toContain('年龄')
    wrapper.unmount()
  })
})

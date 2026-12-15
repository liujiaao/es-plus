/**
 * EsDialog 的插槽（P0-2b-3）：title 槽三端同形 —— 不传回退 props.title，传了替换标题。
 * 此前 vue3 / vue2 只有 renderHeader，没有 title 槽；antdv 一直有。
 */
import { describe, it, expect } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import EsDialog from '../src/components/es-dialog/src/component.vue'

const mountDialog = async (options: Record<string, unknown> = {}) => {
  const wrapper = mount(EsDialog, {
    props: { visible: true, title: '默认标题', render: () => null },
    ...options,
  })
  await nextTick()
  await nextTick()
  return wrapper
}

describe('EsDialog — title 插槽（P0-2b-3）', () => {
  it('不传 title 槽 → 回退 props.title', async () => {
    const wrapper = await mountDialog()
    expect(wrapper.find('.dialog-title').text()).toContain('默认标题')
  })

  it('传 title 槽 → 替换默认标题', async () => {
    const wrapper = await mountDialog({ slots: { title: '<span class="my-title">自定义标题</span>' } })
    expect(wrapper.find('.dialog-title .my-title').exists()).toBe(true)
    expect(wrapper.find('.dialog-title').text()).toBe('自定义标题')
    expect(wrapper.find('.dialog-title').text()).not.toContain('默认标题')
  })
})

/**
 * EsDialog（antdv）title 插槽（P0-2b-3）：a-modal 走 teleport，标题 DOM 在 document.body。
 * antdv 一直有 title 槽；本测试锁住「不传回退 title / 传了替换」的语义，供三端对齐验收。
 */
import { describe, it, expect, afterEach } from 'vitest'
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
  await nextTick()
  return wrapper
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('EsDialog（antdv）— title 插槽（P0-2b-3）', () => {
  it('不传 title 槽 → 回退 props.title', async () => {
    await mountDialog()
    const el = document.body.querySelector('.es-dialog-title-text')
    expect(el).toBeTruthy()
    expect(el!.textContent).toContain('默认标题')
  })

  it('传 title 槽 → 替换默认标题', async () => {
    await mountDialog({ slots: { title: '<span class="my-title">自定义标题</span>' } })
    const host = document.body.querySelector('.es-dialog-title-text')
    expect(host).toBeTruthy()
    expect(host!.querySelector('.my-title')).toBeTruthy()
    expect(host!.textContent).toBe('自定义标题')
    expect(host!.textContent).not.toContain('默认标题')
  })
})

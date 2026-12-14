/**
 * EsDialog 的 expose 方法（P0-2a / S-06）。
 *
 * 此前 vue3 用运行时 `instance.exposed = {...}` 挂方法：运行时可用，但编译产物 d.ts 的
 * 暴露位是空对象 —— 模板 ref 上 close / toggleFullscreen / doClose 没有类型。改为
 * `defineExpose` 后两者同源；本测试锁住「运行时确实可调用」这一半（类型那半由 vue-tsc
 * 编译产物 d.ts 与 check:exports 维护）。
 */
import { describe, it, expect } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import EsDialog from '../src/components/es-dialog/src/component.vue'

describe('EsDialog — defineExpose 暴露方法', () => {
  it('模板 ref 上可调用 close / closed / toggleFullscreen / doClose', async () => {
    const wrapper = mount(EsDialog, { props: { visible: true, title: 't', render: () => null } })
    await nextTick()
    const vm = wrapper.vm as unknown as Record<string, unknown>
    for (const m of ['close', 'closed', 'toggleFullscreen', 'doClose']) {
      expect(typeof vm[m], `expose 方法 ${m}`).toBe('function')
    }
  })

  it('close() 走关闭闸门：v-model:visible 回写 false（无 beforeClose 时直接关闭）', async () => {
    const wrapper = mount(EsDialog, { props: { visible: true, title: 't', render: () => null } })
    await nextTick()
    ;(wrapper.vm as unknown as { close: () => void }).close()
    await nextTick()
    expect(wrapper.emitted('update:visible')?.at(-1)).toEqual([false])
  })
})

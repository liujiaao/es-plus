import { describe, it, expect, afterEach } from 'vitest'
import { createReactiveLocaleBridge } from '../src/locale-bridge'
import { configureEsPlus, resetGlobalConfig } from '../src/config'

/**
 * WP-C5 —— locale 热切换桥（三端 `locale.ts` 的单源）。
 *
 * 三个渲染器此前各写一份约 20 行（行重合率 91.7%，是镜像率最高的运行时文件），
 * 差异只有 `ref` 的来源。抽成「参数化 ref 的工厂」后，三端各自只剩两行。
 *
 * 这里用**假 ref**（普通对象）验证语义：桥函数读一次版本号 → 登记依赖；
 * `configureEsPlus({locale})` 改语言后，再次读取必须拿到新语言的文案
 * （而不是缓存的旧值）。
 */
interface Box<T> {
  value: T
}

const makeFakeRef = () => {
  const created: Box<number>[] = []
  return {
    created,
    deps: {
      ref: <T,>(initial: T): Box<T> => {
        const box = { value: initial }
        created.push(box as unknown as Box<number>)
        return box
      },
    },
  }
}

describe('WP-C5 — createReactiveLocaleBridge', () => {
  afterEach(() => resetGlobalConfig())

  it('返回的 resolveBuiltinText 读的是当前 locale 文案', () => {
    configureEsPlus({ locale: 'zh-CN' })
    const { deps } = makeFakeRef()
    const { resolveBuiltinText } = createReactiveLocaleBridge(deps)
    expect(resolveBuiltinText('emptyText')).toBe('暂无数据')
  })

  it('locale 切换后立刻拿到新语言（这就是「热切换」）', () => {
    configureEsPlus({ locale: 'zh-CN' })
    const { deps } = makeFakeRef()
    const { resolveBuiltinText } = createReactiveLocaleBridge(deps)
    expect(resolveBuiltinText('emptyText')).toBe('暂无数据')

    configureEsPlus({ locale: 'en-US' })
    expect(resolveBuiltinText('emptyText'), '桥没有跟着 locale 变化 —— 热切换失效').toBe('No data')

    resetGlobalConfig()
    expect(resolveBuiltinText('emptyText')).toBe('暂无数据')
  })

  it('创建的 tick 初值 = 当前版本号，且订阅后会被更新（依赖登记的前提）', () => {
    const { deps, created } = makeFakeRef()
    createReactiveLocaleBridge(deps)
    expect(created).toHaveLength(1)
    expect(typeof created[0].value).toBe('number')
    const before = created[0].value
    configureEsPlus({ locale: 'en-US' })
    expect(created[0].value, '订阅没有把新版本号写回 ref —— 依赖不会触发重算').not.toBe(before)
  })

  it('单键 messages 覆盖仍然生效（优先级：messages > locale 字典）', () => {
    configureEsPlus({ locale: 'zh-CN', messages: { emptyText: '空空如也' } })
    const { deps } = makeFakeRef()
    const { resolveBuiltinText } = createReactiveLocaleBridge(deps)
    expect(resolveBuiltinText('emptyText')).toBe('空空如也')
  })
})

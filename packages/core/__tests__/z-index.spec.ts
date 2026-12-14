import { describe, it, expect, beforeEach } from 'vitest'
import { Z_INDEX_BASE, nextZIndex, releaseZIndex, resetZIndex } from '../src/z-index'

/**
 * D24 —— 三端 es-dialog 的叠放顺序（方案 B：只保证「我们自己的 dialog 之间后开在上」）。
 *
 * 这些断言是「叠放顺序」这条业务规则的**唯一机器判据**。三端组件只做一件事：
 * 打开时 `nextZIndex()`、关闭时 `releaseZIndex(z)`，并把号码传给底层 dialog 的
 * z-index prop（ElDialog/a-modal 的 `zIndex`、el-dialog 的 `zIndex`）。号码怎么算
 * 全在本模块，三端等价由构造保证。
 *
 * 反向验证（报告里附了过程）：把 `src/z-index.ts` 的 `nextZIndex` 改成返回固定值，
 * 「后取的更大」「归还后新号仍大于活跃旧号」等断言会变红；还原即绿。
 */
describe('z-index 管理器（D24）', () => {
  beforeEach(() => resetZIndex())

  it('后取的 zIndex 一定大于先取的（后开的弹窗在上面）', () => {
    const first = nextZIndex()
    const second = nextZIndex()
    const third = nextZIndex()

    expect(first).toBeGreaterThan(Z_INDEX_BASE)
    expect(second).toBeGreaterThan(first)
    expect(third).toBeGreaterThan(second)
  })

  it('基准在底层库 initialZIndex 之上（不从 0/1 这种会与库冲突的低值起算）', () => {
    // Element Plus initialZIndex = 2000、Ant Design Vue modal 默认 1000：
    // 起点必须高于它们，否则我们的弹窗会被库自己的 popup 压住（方案 A 的翻车点）。
    expect(Z_INDEX_BASE).toBeGreaterThanOrEqual(2000)
    expect(nextZIndex()).toBeGreaterThan(Z_INDEX_BASE)
  })

  it('关闭归还后，下一次打开的号仍大于仍活跃的旧弹窗', () => {
    const older = nextZIndex()
    const newer = nextZIndex()
    releaseZIndex(older) // 只关掉老弹窗，新弹窗还开着
    const reopened = nextZIndex()

    expect(reopened).toBeGreaterThan(newer)
  })

  it('未知 / 重复归还被忽略：不会把基准提前复位', () => {
    const older = nextZIndex()
    const newer = nextZIndex()
    releaseZIndex(newer)
    releaseZIndex(newer) // 重复归还同一个号码
    releaseZIndex(123456) // 从未取过的号码

    // older 仍活跃 → 基准没有复位，新号必须大于 older。
    expect(nextZIndex()).toBeGreaterThan(older)
  })

  it('多次关闭的顺序不影响结果：全部归还后基准复位（反复开关不会无限增长）', () => {
    const first = nextZIndex()
    const second = nextZIndex()
    // 先关后开的，再关先开的 —— 活跃集合清空即复位。
    releaseZIndex(second)
    releaseZIndex(first)

    expect(nextZIndex()).toBe(first)
  })

  it('resetZIndex 清空活跃集合与计数器（测试 / 热重载用）', () => {
    const first = nextZIndex()
    nextZIndex()
    resetZIndex()

    expect(nextZIndex()).toBe(first)
  })
})

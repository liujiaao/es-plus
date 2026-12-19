import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['__tests__/**/*.spec.ts'],
    coverage: {
      reporter: ['text', 'lcov'],
      // 本包只有 src/index.ts 一个源码文件（CLI 入口 + 可测纯函数），不是纯 re-export 桶，
      // 因此不能像其它包那样把 src/index.ts 排除在统计之外。
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts'],
      // 阈值 = 实测基线向下取整再减 2（基线是本配置、本包测试的真实值）：
      //   实测 42.79 / 95.00 / 83.33 / 42.79
      // 未覆盖主体是 `run()`（96-225 行）：交互式 prompts / 写盘 / 终端输出需要真实进程与 TTY，
      // 单测只覆盖导出的纯函数（模板拷贝、包名改写、MCP 配置、目标校验）。阈值只锁回归，
      // 后续若要补 `run()` 的 CLI 集成测试（子进程 + `--yes` / `--force`）再按同一公式上收。
      thresholds: {
        statements: 40,
        branches: 93,
        functions: 81,
        lines: 40,
      },
    },
  },
})

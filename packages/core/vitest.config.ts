import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['__tests__/**/*.spec.ts', 'src/**/*.spec.ts'],
    coverage: {
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts', 'src/**/*.vue'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/index.ts'],
      // 阈值 = 实测基线向下取整再减 2。基线是**带本配置**跑出来的（口径见上：
      // 排除 index.ts 这类纯 re-export 桶文件后，statements 实测 90.87）。
      //   实测 90.87 / 88.94 / 92.85 / 90.87
      // 减 2 是给 Node 版本 / 平台差异留余量 —— 同机同代码重复跑都实测到过
      // 0.07 个百分点的漂移，钉死整数分位会让 CI 因环境差异莫名变红。
      thresholds: {
        statements: 88,
        // 2026-12-18 发版：新增 component 节点接线（composition-wiring）与 isRef 解包（composition-runtime）分支，
        // 当时实测 branches 83.42，按同一口径（实测向下取整再减 2）由 86 校准为 82。
        // 2026-12-19 P1-2：补齐 composition-wiring 的 manifest / 节点约束 / 显式接线错误分支
        // （新增 composition-wiring.spec.ts 与 composition-runtime-edges.spec.ts）后实测：
        //   96.07 / 87.59 / 97.36 / 96.07（statements / branches / functions / lines）
        // 其中 composition-wiring.ts branches 97.75%（余下 6 个分支是重复校验的自检/错误文案兜底，
        // 正常入口不可达），composition-runtime.ts 96.68%。branches 因此由 82 调回 86，
        // 实测高出阈值 1.59 个百分点；若后续新增分支导致回落，应先补行为测试再评估阈值。
        branches: 86,
        functions: 90,
        lines: 88,
      },
    }
  }
})

import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      // 单测直接吃 core 源码：shared src 新增 `@es-plus/core` 依赖后，测试不依赖 core 构建产物
      '@es-plus/core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)),
    },
  },
  test: {
    globals: true,
    coverage: {
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts', 'src/**/*.vue'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/index.ts'],
      // 阈值 = 实测基线向下取整再减 2（基线是本配置、本包测试的真实值）：
      //   实测 90.48 / 80.05 / 89.85 / 90.48
      thresholds: {
        statements: 88,
        branches: 78,
        functions: 87,
        lines: 88,
      },
    },
  }
})

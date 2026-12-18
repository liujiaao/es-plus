import { defineConfig } from 'vite'
import vue2 from '@vitejs/plugin-vue2'
import dts from 'vite-plugin-dts'
import { buildSync } from 'esbuild'
import { resolve } from 'path'
import { copyFileSync } from 'fs'
import pkg from './package.json'

// vxe-types-augment.ts 是纯类型增强（declare module '@es-plus/core'），被
// tsconfig.build.json 的 exclude 排除在主 dts 之外，避免 vxe-table 类型依赖
// 泄漏进 index.d.ts、强加给所有消费者。package.json 的
// exports['./vxe-types-augment'] 单独暴露它，故在此手动拷贝到 dist —— 文件为
// 纯类型内容（import type / declare module / export {}），.ts 源可原样作为
// .d.ts。对齐 packages/vue3 中 resolver.d.ts 的 copyFileSync 做法。
function copyVxeTypesAugment() {
  return {
    name: 'copy-vxe-types-augment',
    closeBundle() {
      copyFileSync(
        resolve(__dirname, 'src/vxe-types-augment.ts'),
        resolve(__dirname, 'dist/vxe-types-augment.d.ts')
      )
    },
  }
}

/**
 * `@es-plus/vue2/vue26` —— Vue 2.6 宿主映射子路径（C 方案）的第二入口构建。
 *
 * 为什么不用 Vite lib 多入口：主入口是 `es + umd` 双格式，而 UMD 不支持多入口
 * （Rollup 会报 "UMD and IIFE output formats are not supported for code-splitting builds"）。
 * 这里沿用 packages/vue3 `buildResolver` 的做法：主构建结束后用 esbuild 单独产出
 * 子路径的等价 ESM/CJS 两份产物，主入口的 es-plus-vue2.js / umd / style.css 完全不变。
 *
 * 产物：
 *   dist/vue26.js   —— ESM（exports['./vue26'].import）
 *   dist/vue26.cjs  —— CJS（exports['./vue26'].require）
 *   dist/vue26.d.ts —— 由上面的 vite-plugin-dts 按 src/vue26.ts 生成（include 覆盖 src 下所有 .ts）
 *   dist/vue26.*.map
 *
 * external：宿主必须共用同一份真实 Vue 与 @vue/composition-api（与主入口的 external 语义一致）。
 * 特别是 `vue/dist/vue.runtime.esm.js` 必须保持为外部 ESM 导入（绕过宿主的 `vue$` 别名），
 * 打包器会把它解析到宿主项目的 vue。
 */
function buildVue26HostShim() {
  const shared = {
    entryPoints: [resolve(__dirname, 'src/vue26.ts')],
    bundle: true,
    // 纯 ESM 互操作模块，无 Node 内建依赖；不注入 platform 特有代码
    platform: 'neutral' as const,
    target: 'es2018',
    // 不内联：内联会产生独立 Vue / 独立 composition-api 注册表（同主入口 external 注释）
    external: ['vue/dist/vue.runtime.esm.js', '@vue/composition-api'],
    sourcemap: true,
    logLevel: 'warning' as const,
  }
  return {
    name: 'build-vue26-host-shim',
    apply: 'build' as const,
    closeBundle() {
      buildSync({ ...shared, format: 'esm', outfile: resolve(__dirname, 'dist/vue26.js') })
      buildSync({ ...shared, format: 'cjs', outfile: resolve(__dirname, 'dist/vue26.cjs') })
    },
  }
}

/**
 * Vue 2 + Element UI 渲染层构建配置
 *
 * 与 packages/vue3 (Vue 3) 的 vite.config.ts 关键差异：
 *  - 使用 @vitejs/plugin-vue2 替代 @vitejs/plugin-vue
 *  - external 列表改为 vue / element-ui / @vue/composition-api / @es-plus/core
 *  - target 调整为 es2018 以匹配 Vue 2.6+ 用户的常见环境
 */
export default defineConfig({
  define: {
    __PKG_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    vue2(),
    dts({
      insertTypesEntry: true,
      outDir: 'dist',
      include: ['src/**/*.ts', 'src/**/*.vue'],
      exclude: ['src/**/*.spec.ts', 'src/**/__tests__/**'],
      tsconfigPath: './tsconfig.build.json',
      skipDiagnostics: true,
      noEmitOnError: false,
    }),
    copyVxeTypesAugment(),
    buildVue26HostShim(),
  ],
  build: {
    target: 'es2018',
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'EsPlusVue2',
      formats: ['es', 'umd'],
      fileName: (format) => `es-plus-vue2.${format === 'umd' ? 'umd.cjs' : 'js'}`,
    },
    rollupOptions: {
      // @vue/composition-api 必须 external：内联会让 dist 里出现一份独立的 polyfill，
      // 与消费者项目 node_modules 里的那份是两个 JS 模块实例，各自持有私有的 `$e`
      // (registered Vue)。Vue 2.6 下 Vue.use(EsPlus) 只能给其中一份注册 Vue，另一份
      // 在 setup() 里调 reactive() 时会抛 "[vue-composition-api] No vue dependency found."。
      // 代价：Vue 2.7+ 用户也需在依赖里装 @vue/composition-api（其 postinstall 会
      // redirect 到原生 vue；即便 redirect 失败，isVue27Plus 分支也不会调用 polyfill）。
      external: [
        'vue',
        'element-ui',
        // 只为 MessageBox 服务：主入口是 CJS 全量包（216 KB gz），具名导入 tree-shake 不掉。
        // 消费方按需引入 Element UI 时，这一条决定了它们能不能真的只付用到的组件。
        'element-ui/lib/message-box',
        '@es-plus/core',
        '@vue/composition-api',
      ],
      output: {
        exports: 'named',
        globals: {
          vue: 'Vue',
          'element-ui': 'ELEMENT',
          // UMD 消费者通过 script 标签加载的是 `window.ELEMENT`（element-ui UMD 全局），
          // 其上的 MessageBox 与子路径模块是同一个服务对象（同一次 install 的实例）。
          'element-ui/lib/message-box': 'ELEMENT.MessageBox',
          '@es-plus/core': 'EsPlusCore',
          '@vue/composition-api': 'VueCompositionAPI',
        },
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'index.css') return 'style.css'
          return assetInfo.name || 'asset'
        },
      },
    },
    sourcemap: true,
    cssCodeSplit: false,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
})

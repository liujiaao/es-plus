// 本文件由 scripts/gen-version-matrix.mjs 生成，请勿手改。
// 源：packages/*/package.json 的 peerDependencies / engines（机械读取，非手写声明）
export default {
  "rows": [
    {
      "dir": "packages/core",
      "name": "@es-plus/core",
      "version": "1.6.0",
      "peerDependencies": {},
      "engines": {},
      "notes": []
    },
    {
      "dir": "packages/shared",
      "name": "@es-plus/shared",
      "version": "2.1.0",
      "peerDependencies": {},
      "engines": {},
      "notes": []
    },
    {
      "dir": "packages/vue3",
      "name": "@es-plus/vue3",
      "version": "1.10.0",
      "peerDependencies": {
        "@element-plus/icons-vue": "^2.1.0",
        "element-plus": "^2.2.0",
        "vue": "^3.2.0",
        "vxe-table": ">=4.5.0 <5.0.0"
      },
      "engines": {},
      "notes": [
        "`vue` peer 写的是 `^3.2.0`：这是**编译期 API** 的下限（`defineProps`/`withDefaults`）。",
        "`toValue`（3.3 才有）在本库内被刻意回避，因此 3.2 用户不会被隐式要求升级。"
      ]
    },
    {
      "dir": "packages/vue2",
      "name": "@es-plus/vue2",
      "version": "1.7.0",
      "peerDependencies": {
        "@vue/composition-api": "^1.7.0",
        "element-ui": "^2.15.0",
        "vue": "^2.6.14 || ^2.7.0",
        "vxe-table": ">=3.5.0 <4.0.0"
      },
      "engines": {},
      "notes": [
        "Vue 2 已于 2023-12-31 EOL：本包只做**维护性更新**，不新增功能（见「Vue 2 支持周期」页）。",
        "Element UI 2.x 的宽度/校验行为依赖其全局单例，locale 需宿主自行配置（本库无法注入）。"
      ]
    },
    {
      "dir": "packages/adapter-antdv",
      "name": "@es-plus/adapter-antdv",
      "version": "1.6.0",
      "peerDependencies": {
        "@ant-design/icons-vue": "^7.0.0",
        "ant-design-vue": "^4.0.0",
        "dayjs": "^1.10.5",
        "vue": "^3.2.0",
        "vxe-table": ">=4.5.0 <5.0.0"
      },
      "engines": {},
      "notes": [
        "Ant Design Vue 4.x 要求 `dayjs` 作为 peer —— 它不再自带日期库。"
      ]
    },
    {
      "dir": "packages/mcp-server",
      "name": "@es-plus/mcp-server",
      "version": "2.1.0",
      "peerDependencies": {},
      "engines": {
        "node": ">=18.0.0"
      },
      "notes": []
    },
    {
      "dir": "packages/cli",
      "name": "@es-plus/cli",
      "version": "2.1.0",
      "peerDependencies": {
        "@anthropic-ai/sdk": "*"
      },
      "engines": {
        "node": ">=18.0.0"
      },
      "notes": []
    }
  ],
  "peerNames": [
    "vue",
    "@element-plus/icons-vue",
    "element-plus",
    "element-ui",
    "ant-design-vue",
    "@ant-design/icons-vue",
    "vxe-table",
    "dayjs",
    "@anthropic-ai/sdk",
    "@vue/composition-api"
  ],
  "nodeEngines": [
    ">=18.0.0"
  ]
}

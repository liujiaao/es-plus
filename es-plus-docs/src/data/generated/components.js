// 本文件由 scripts/gen-component-catalog.mjs 生成，请勿手改。
// 源：docs/product/components.json（renderers 由三端包目录机械检测）
export default {
  "site": "es-plus-docs",
  "components": [
    {
      "id": "es-form",
      "name": "EsForm",
      "tagline": "一份 items 配置生成整个查询表单",
      "problem": "8 字段查询表单要写 70 行模板：每个 el-form-item、每个控件、每处 v-model 都得手写。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/es-form"
    },
    {
      "id": "es-table",
      "name": "EsTable",
      "tagline": "列配置 + btns 操作列，分页与请求内置",
      "problem": "列定义、操作列、分页器、请求 loading 要写 60 行，且每张表都重复一遍。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/es-table"
    },
    {
      "id": "es-crud-page",
      "name": "EsCrudPage",
      "tagline": "查询 + 表格 + 弹窗表单组成整页 CRUD",
      "problem": "一个后台列表页要在三处同步同一份字段配置，改一处忘两处。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/es-crud-page"
    },
    {
      "id": "es-dialog",
      "name": "EsDialog",
      "tagline": "useDialog() 函数式打开弹窗，告别 visible 变量",
      "problem": "声明式弹窗要 45 行（visible 变量 + 模板 + 事件），逻辑一复杂就散在模板里。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/es-dialog"
    },
    {
      "id": "es-error-boundary",
      "name": "EsErrorBoundary",
      "tagline": "把渲染异常收在一个区域内，不让整页白屏",
      "problem": "一个子组件的渲染错误会让整页白屏，用户只看到空白，运维拿不到任何线索。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/es-error-boundary"
    },
    {
      "id": "svg-icon",
      "name": "SvgIcon",
      "tagline": "按名字渲染本地 SVG 图标，不额外引图标字体",
      "problem": "图标字体体积大、按需加载难；散落的 <img> 又拿不到颜色变量。",
      "renderers": {
        "vue3": true,
        "vue2": true,
        "antdv": true
      },
      "allRenderers": true,
      "docsPath": "/components/svg-icon"
    }
  ]
}

// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/fit-guide.json
export default {
  "_comment": "「适用 / 不适用」决策卡片的单源（WP-S4 · S24）。三站首页底部渲染同一份内容，避免各写一遍导致口径分叉。数据由 gen-site-data.mjs 生成到三站 src/data/generated/fit-guide.js。",
  "title": "它适合你的项目吗",
  "lead": "先用一分钟确认边界 —— 比装错渲染端再回退省事得多。",
  "fit": [
    {
      "title": "中后台 CRUD 密集型业务",
      "detail": "查询表单 + 表格 + 弹窗表单 + 权限按钮这套组合反复出现的系统。一份配置驱动四者联动，改一处不会漏另一处。"
    },
    {
      "title": "需要三端渲染端可切换",
      "detail": "已有 Vue 2 + Element UI 的老项目要迁 Vue 3，或不同团队各用 Element Plus / Ant Design Vue。业务配置不变，只换渲染包。"
    },
    {
      "title": "表单/表格字段多、规则多",
      "detail": "几十个字段、联动规则、条件必填——这些在模板里写会失控，在配置里是可测试的数据。"
    },
    {
      "title": "想用 AI 生成页面但要求可控",
      "detail": "生成的是**结构化配置**而不是自由代码：能校验、能 diff、能修。校验失败会给出「改法」而不是一句 schema 报错。"
    },
    {
      "title": "标准 CRUD + 少量非标多区块页",
      "detail": "标准列表页走整页 CRUD；需要多区块/自定义布局（表单+表格+弹窗+图表/组件）时走自由组合（stack/grid/tabs + component/slot + useComposition），不必在低代码平台和手写之间二选一。"
    },
    {
      "title": "想让 AI 生成后台页，但必须能审、能改、能回滚",
      "detail": "LLM 只写配置/意图；artifact@3 指纹、patch@1/$id 可审 diff、host-protocol@1/verify_artifact 与 eval 阶梯让生成结果可审查、可增量修改、可验证。注意：单模型/固定语料的评测不是业务正确率保证。"
    }
  ],
  "notFit": [
    {
      "title": "偏前台的展示型站点",
      "detail": "官网、营销页、内容站——它们要的是版式与动效控制力，配置驱动反而束手。"
    },
    {
      "title": "重交互的自绘可视化",
      "detail": "画布、拖拽编排、图表联动这类以自绘为主的产品，抽象层只会碍事。"
    },
    {
      "title": "完全不想引入 UI 库",
      "detail": "本库架在 Element Plus / Element UI / Ant Design Vue 之上，宿主必须接受其中一个。"
    },
    {
      "title": "只做一个 5 字段的小表单",
      "detail": "引入配置层的成本大于收益。手写几个 el-form-item 更快，也更好改。"
    },
    {
      "title": "任意 BI 大屏 / 自由画布 / 拖拽搭建",
      "detail": "组合只到 stack/grid/tabs + component/slot，不是任意画布；整页 CRUD schema 也不做任意布局。需要平台/拖拽/大屏时选低代码平台或自研。"
    },
    {
      "title": "想用 AI 自由生成任意界面/营销页/React 应用",
      "detail": "用 AI 页面生成器或通用 coding agent；es-plus 聚焦 Vue 中后台 CRUD + 受限组合，并把 AI 输出约束为配置/意图。"
    }
  ]
}

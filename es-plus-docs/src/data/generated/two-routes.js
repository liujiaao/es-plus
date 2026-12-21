// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/two-routes.json
export default {
  "hero": {
    "eyebrow": "两条主路",
    "title": "两条主路：整页 CRUD 与自由组合",
    "lead": "标准页面用配置；多区块/自定义布局用组合；两条路共享三端渲染与可验证交付底座。",
    "sub": "不是二选一：同一工程里，标准列表页走整页 CRUD，非标工作台走自由组合，已有手写页可以只嵌片段；需要接管时还有 render 与原生写法。",
    "chips": [
      "整页 CRUD",
      "自由组合",
      "片段拼装",
      "三端同源",
      "可验证交付"
    ],
    "actions": [
      {
        "label": "5 分钟上手",
        "to": "/quickstart",
        "primary": true
      },
      {
        "label": "打开整页 CRUD 完整示例",
        "to": "/demos/crud"
      },
      {
        "label": "打开组合工作台",
        "to": "/demos/composition"
      },
      {
        "label": "看能力地图",
        "to": "/capabilities"
      }
    ]
  },
  "decision": {
    "title": "先判断你要建什么",
    "lead": "按需求的形状选主路，而不是按工具名。没有一条路包打天下。",
    "rows": [
      {
        "need": "标准查询 + 表格 + 弹窗 + 动作 / 权限 / i18n",
        "recommend": "整页 CRUD",
        "route": "/demos/crud",
        "note": "一份 StructuredCrudConfig 或 surfaces 意图 → 生成整页 Page.vue + CrudPageSchema + IR + artifact@3。"
      },
      {
        "need": "多区块工作台：表单 + 表格 + 弹窗 + 图表 / 自定义组件",
        "recommend": "自由组合（生成式）",
        "route": "/demos/composition",
        "note": "composition intent（nodes + layout + wires + guard）→ generate_composition → 可运行的 Page.vue。"
      },
      {
        "need": "已有手写页面，只想嵌入若干现成片段",
        "recommend": "片段拼装",
        "route": "/fragment-dashboard",
        "note": "generate_form / generate_table / generate_dialog 产出片段，宿主自取数、自排版；片段不自取数。"
      },
      {
        "need": "极客 / 任意 UI，只需要可复用的表单表格引擎",
        "recommend": "render / 原生",
        "route": "/advanced/linkage",
        "note": "render 逃生舱、组件级示例；也可以只用 useComposition 接数据线，布局与视图完全自己写。"
      },
      {
        "need": "大屏 / BI / 拖拽画布 / 任意布局编排",
        "recommend": "不适用",
        "route": "/capabilities",
        "note": "组合只到 stack / grid / tabs + component / slot；不是任意画布，也不是低代码平台。"
      }
    ]
  },
  "tracks": [
    {
      "id": "crud",
      "eyebrow": "主路 A",
      "title": "整页 CRUD",
      "tagline": "一份配置，生成查询、表格、弹窗、动作、权限与 i18n 的完整页面。",
      "image": {
        "src": "/product/docs-flagship-approval-light.png",
        "alt": "合同审批工作台实拍：查询区、跨页勾选的表格与行内审批按钮",
        "caption": "旗舰案例 · 合同审批工作台（三站同源）"
      },
      "points": [
        {
          "title": "配置是单一输入",
          "text": "StructuredCrudConfig 或 surfaces 意图；生成器确定性产出 Page.vue + CrudPageSchema + CrudPageIR + artifact@3，同一份输入可复跑。"
        },
        {
          "title": "标准能力开箱即用",
          "text": "查询 / 重置 / 翻页零事件联动、多弹窗、动作与审批、行 / 列权限、i18n、导出、vxe 引擎与 render 逃生舱。"
        },
        {
          "title": "可审、可改、可验",
          "text": "read_page 回读配置与 IR；patch@1 + $id 产出可审 diff；verify_artifact 与 host 状态推进；三端加载同一份配置。"
        }
      ],
      "ctas": [
        {
          "label": "看完整示例",
          "to": "/demos/crud",
          "primary": true
        },
        {
          "label": "读 crud-page 指南",
          "to": "/guide/crud-page"
        },
        {
          "label": "旗舰案例",
          "to": "/flagship-approval"
        },
        {
          "label": "10 个配方",
          "to": "/guide/recipes"
        }
      ]
    },
    {
      "id": "composition",
      "eyebrow": "主路 B",
      "title": "自由组合",
      "tagline": "片段 + 手写组件 + slot，在 stack / grid / tabs 上装配多区块页面。",
      "visual": {
        "layout": "tabs",
        "regions": [
          {
            "id": "orders",
            "children": [
              {
                "id": "filters",
                "kind": "fragment"
              },
              {
                "id": "orders",
                "kind": "fragment"
              },
              {
                "id": "edit",
                "kind": "fragment"
              }
            ]
          },
          {
            "id": "insight",
            "children": [
              {
                "id": "chart",
                "kind": "component"
              },
              {
                "id": "header",
                "kind": "slot"
              }
            ]
          }
        ],
        "caption": "layout: tabs · region orders / insight；fragment + component + slot 混排"
      },
      "points": [
        {
          "title": "生成式：intent → Page.vue",
          "text": "generate_composition（composition@4）消费 nodes / layout / wires / guard；片段文件与单独生成逐字节相同，宿主组件是显式 import 的不透明节点。"
        },
        {
          "title": "手写式：模板 + useComposition",
          "text": "refs + artifact 声明节点，运行时按同一份契约派生接线；布局归你，接线归运行时。也可以只嵌组件 / slot。"
        },
        {
          "title": "不被 DSL 锁死",
          "text": "component 不透明、无内省；slot 由宿主填充；需要接管时直接改生成的 Page.vue，或写等价的 useComposition 页面。"
        }
      ],
      "ctas": [
        {
          "label": "打开组合工作台",
          "to": "/demos/composition",
          "primary": true
        },
        {
          "label": "读组合指南",
          "to": "/guide/composition"
        },
        {
          "label": "手写 useComposition",
          "to": "/advanced/use-composition"
        },
        {
          "label": "片段拼装看板",
          "to": "/fragment-dashboard"
        }
      ]
    }
  ],
  "foundation": {
    "title": "共享底座：两条路复用同一套渲染、契约与证据",
    "lead": "两条主线各有生成与运行时契约（整页 CrudPageSchema / IR；组合 compositionPlan / useComposition），但底座是同一套。",
    "items": [
      {
        "title": "片段 / 组件与三端渲染",
        "text": "form / table / dialog 片段与组件在三套渲染端可运行；同一配置 / 同一 pageSchema，wrapper、事件与组件按端适配，视觉随组件库，能力差异见矩阵。",
        "links": [
          {
            "label": "片段拼装看板",
            "to": "/fragment-dashboard"
          },
          {
            "label": "核心案例",
            "to": "/cases"
          }
        ]
      },
      {
        "title": "同一套契约",
        "text": "artifact@3（SHA-256 / regionHashes / generator）、patch@1（$id / stale-base）、host-protocol@1、verify_artifact、handoff@1。",
        "links": [
          {
            "label": "AI 可验证交付",
            "to": "/guide/ai-delivery"
          },
          {
            "label": "MCP 指南",
            "to": "/guide/mcp-server"
          }
        ]
      },
      {
        "title": "同一套 AI 工具链与评测",
        "text": "MCP 23 个工具 / 17 个前门工具；本地规则与宿主 LLM 两条路径；固定语料上的 eval 四口径与 claim 阶梯；离线/本地可跑。",
        "links": [
          {
            "label": "AI 工坊",
            "to": "/ai-crud"
          },
          {
            "label": "AI 评测口径",
            "to": "/guide/benchmark"
          }
        ]
      },
      {
        "title": "同一套单源文档与守卫",
        "text": "能力地图、两条主线、决策与证据来自单源 JSON；页面只读数据，e2e 与守卫逐条对账，避免多处漂移。",
        "links": [
          {
            "label": "能力地图",
            "to": "/capabilities"
          },
          {
            "label": "对比与边界",
            "to": "/guide/comparison"
          }
        ]
      }
    ]
  },
  "code": {
    "title": "最小代码对照",
    "lead": "左边是一份能被 generate_scene 消费的整页 CRUD 意图；右边是手写组合页的真实 useComposition 装配。两者都可以在本站运行。",
    "crud": {
      "label": "整页 CRUD · surfaces 意图（JSON）",
      "language": "json",
      "code": [
        "{",
        "  \"name\": \"OrderManage\",",
        "  \"apiUrl\": \"/api/orders\",",
        "  \"surfaces\": {",
        "    \"query\": [",
        "      { \"prop\": \"orderNo\", \"label\": \"订单号\", \"formtype\": \"Input\" }",
        "    ],",
        "    \"table\": [",
        "      { \"prop\": \"orderNo\", \"label\": \"订单号\", \"formtype\": \"Input\" },",
        "      {",
        "        \"prop\": \"status\", \"label\": \"状态\", \"formtype\": \"Select\",",
        "        \"dataOptions\": [",
        "          { \"label\": \"待处理\", \"value\": \"pending\" },",
        "          { \"label\": \"已完成\", \"value\": \"done\" }",
        "        ]",
        "      }",
        "    ],",
        "    \"dialog\": [\"add\", \"edit\"]",
        "  },",
        "  \"actions\": [\"add\", \"edit\", \"delete\"]",
        "}"
      ],
      "note": "输入交给 generate_scene({ scene: 'crud', intent })，或把等价的 StructuredCrudConfig 交给 generateFromConfig / generate_crud_from_config；两种入口共用同一条生成路径。",
      "links": [
        {
          "label": "整页 CRUD 完整示例",
          "to": "/demos/crud"
        },
        {
          "label": "crud-page 指南",
          "to": "/guide/crud-page"
        }
      ]
    },
    "composition": {
      "label": "自由组合 · useComposition（模板 refs + emit）",
      "language": "ts",
      "code": [
        "import { ref } from 'vue'",
        "import { useComposition } from '@es-plus/vue3'",
        "",
        "const filterRef = ref(null)",
        "const ordersRef = ref(null)",
        "const editRef = ref(null)",
        "const emit = defineEmits(['row-action', 'save'])",
        "",
        "const page = useComposition({",
        "  nodes: {",
        "    filter: { artifact: 'form', ref: filterRef },",
        "    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'cancel'] },",
        "    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },",
        "  },",
        "  emit,",
        "  debug: true,",
        "})",
        "",
        "// 模板：<FilterForm ref=\"filterRef\" @query=\"page.onQuery\" @reset=\"page.onReset\" />",
        "//       <OrdersTable ref=\"ordersRef\" @row-action=\"page.rowActionHandlers.orders\" />",
        "//       <EditDialog ref=\"editRef\" />"
      ],
      "note": "rowActions 里的 edit 命中弹窗节点 id → 派生 open；cancel 没有同名弹窗 → 升级为页面事件 row-action；submit 派生页面事件 save。运行时只接线，布局归模板；显式 wires 与 guard 见组合指南。",
      "links": [
        {
          "label": "手写组合页",
          "to": "/advanced/use-composition"
        },
        {
          "label": "组合指南",
          "to": "/guide/composition"
        }
      ]
    }
  },
  "comparison": {
    "title": "完整示例对照",
    "lead": "同一套底座，不同输入、生成物与修改方式。",
    "rows": [
      {
        "dim": "输入",
        "crud": "StructuredCrudConfig / surfaces 意图",
        "composition": "composition intent（nodes + layout + wires + guard）或手写模板 + refs"
      },
      {
        "dim": "生成器",
        "crud": "generate_scene({ scene: 'crud' }) / generate_crud_from_config",
        "composition": "generate_composition（composition@4）；或 useComposition 运行时"
      },
      {
        "dim": "产物",
        "crud": "Page.vue + CrudPageSchema + CrudPageIR + artifact@3 / host",
        "composition": "Page.vue + 片段文件 + compositionPlan + 组合信封 / host"
      },
      {
        "dim": "修改",
        "crud": "read_page → patch_config / patch@1（$id / diff / nextHash）；handoff base 重生成",
        "composition": "改 intent / 节点 → 重新生成；read_page 取回 compositionPlan；直接接管源码"
      },
      {
        "dim": "验证",
        "crud": "verify_artifact + host 状态 + eval / 守卫",
        "composition": "verify_artifact（mode: 'composition'）+ host 状态；运行时 debug 三视图"
      },
      {
        "dim": "适合",
        "crud": "标准查询 + 表格 + 弹窗 + 权限 / i18n / 动作",
        "composition": "多区块 / 受限自定义布局 / 组件嵌入 / 非标工作台"
      },
      {
        "dim": "边界",
        "crud": "不做任意布局；表单数组 / 子表单不做；不生成页面壳",
        "composition": "layout 只 stack / grid / tabs + component / slot；不做自由画布 / BI / 多页壳"
      }
    ]
  },
  "paths": {
    "title": "选择一条开始路径",
    "lead": "不同起点，最后都会落到同两条主路与同一套证据上。",
    "items": [
      {
        "label": "先跑 5 分钟上手",
        "to": "/quickstart",
        "text": "安装、第一份配置、第一个可运行页面；先建立「配置 → 页面」的直觉。"
      },
      {
        "label": "直接看整页 CRUD 示例",
        "to": "/demos/crud",
        "text": "一份配置如何变成能跑、能审、能改、能验的整页，附真实 patch / verify 结果。"
      },
      {
        "label": "直接看组合工作台",
        "to": "/demos/composition",
        "text": "生成式组合与手写 useComposition 的等价示例：layout、component、slot、wires / guard、debug。"
      },
      {
        "label": "我用 AI 生成",
        "to": "/ai-crud",
        "text": "自然语言或本地规则产出配置；再看 AI 画廊的 origin / claim 与可验证交付闭环。"
      },
      {
        "label": "读 10 个配方",
        "to": "/guide/recipes",
        "text": "标准 CRUD、多弹窗、主从组合、组件嵌入、handoff、patch、权限与接真实后端。"
      }
    ]
  },
  "boundaries": {
    "title": "边界与不适用",
    "lead": "这些边界是选型的一部分；写清楚比藏着更省时间。",
    "items": [
      "整页 CRUD 不做任意布局；自由组合只到 stack / grid / tabs + component / slot，不做自由画布 / BI 大屏 / 拖拽编排。",
      "不生成后台外壳：没有登录、菜单、路由守卫或布局；生成的是可挂载的 Page.vue 与片段 / 组件，壳由宿主工程或后台模板负责。",
      "表单不做数组 / 子表单，嵌套仅一层 children；以复杂表单为主的产品更适合 Formily 类方案。",
      "没有移动端优先 / 卡片模式、三端像素级一致或渲染性能基准；三端是同一配置 / 同一 pageSchema 可运行、行为与结构契约一致、按端适配。",
      "AI 只写配置 / 意图；评测是固定语料 + 单模型上的度量，不是业务正确率或可用率保证。",
      "已发布 2.1.1 批次（2026-12-21）：2.1.1 更新 adapter-antdv 1.7.0 / vue2 1.7.1 / vue3 1.10.1（P1-7 图标按需注册、strict 类型、FormItemOption core 单源）；本页所述自由组合、patch@1、artifact@3、host-protocol@1 等能力随 2.1.0 系列发布（23 工具 / 17 前门，mcp-server 2.1.0 不变）；详见 AI 可验证交付页的发布态说明。"
    ],
    "links": [
      {
        "label": "能力地图与逐项边界",
        "to": "/capabilities"
      },
      {
        "label": "对比与护城河",
        "to": "/guide/comparison"
      },
      {
        "label": "AI 可验证交付",
        "to": "/guide/ai-delivery"
      }
    ]
  }
}

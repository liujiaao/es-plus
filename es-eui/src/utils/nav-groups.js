/**
 * es-eui 的左栏导航模型（P1：7 组，与主站/子站同名同序）。
 *
 * 分组：开始 / 整页 CRUD / 自由组合 / AI 原生 / 组件 / 迁移与上线 / 对比与关于。
 * 同一页面只出现一次；主站有而本端没有的页面不在这里伪造，链主站 canonical 的入口放在
 * 顶栏或正文（见 App.vue / guide）。
 */
import { DOC_NAV } from './doc-nav'

const EXTERNAL_TITLES = {
  '/quickstart': '30 秒看懂',
  '/cases': '案例总览',
  '/flagship-approval': '旗舰案例 · 合同审批',
  '/ai-generated': 'AI 一句话成页',
  '/playground': 'Playground',
  '/fragment-dashboard': '片段拼装看板',
  '/ai-gallery': 'AI 案例画廊',
  '/ai-gallery/composition': '组合画廊 · 18 例',
  '/ai-gallery/workflows': 'MCP 工具工作流',
  '/native-vs-ai': '原生 · 手写 · AI 对照',
  '/ai-tools': 'AI 工具链',
}

const fromDocNav = (keys) =>
  keys.map((key) => {
    const item = DOC_NAV.find((entry) => entry.key === key)
    if (item) return { key: item.key, title: item.title }
    return { key, title: EXTERNAL_TITLES[key] || key }
  })

export const NAV_GROUPS = [
  {
    title: '开始',
    items: [
      { key: '/quickstart', title: '30 秒看懂' },
      ...fromDocNav(['/guide', '/guide/quickstart', '/guide/recipes']),
      { key: '/cases', title: '案例总览' },
    ],
  },
  {
    title: '整页 CRUD',
    items: [
      { key: '/flagship-approval', title: '旗舰案例 · 合同审批' },
      { key: '/ai-generated', title: 'AI 一句话成页' },
      ...fromDocNav(['/component/escrudpage']),
      { key: '/playground', title: 'Playground' },
    ],
  },
  {
    title: '自由组合',
    items: [
      ...fromDocNav(['/component/combination']),
      { key: '/demos/composition', title: '组合工作台 · Vue 2.6 映射' },
      { key: '/fragment-dashboard', title: '片段拼装看板' },
      { key: '/ai-gallery/composition', title: '组合画廊 · 18 例' },
    ],
  },
  {
    title: 'AI 原生',
    items: [
      { key: '/ai-tools', title: 'AI 工具链' },
      { key: '/ai-gallery', title: 'AI 案例画廊' },
      { key: '/ai-gallery/workflows', title: 'MCP 工具工作流' },
      { key: '/native-vs-ai', title: '原生 · 手写 · AI 对照' },
    ],
  },
  {
    title: '组件',
    items: [
      ...fromDocNav(['/guide/installation', '/components']),
      ...DOC_NAV.filter(
        (item) =>
          item.group === '组件' &&
          !['/components', '/component/escrudpage', '/component/combination', '/component/quickstart'].includes(item.key),
      ).map(({ key, title }) => ({ key, title })),
    ],
  },
  {
    title: '迁移与上线',
    items: fromDocNav([
      '/guide/vue2-eol',
      '/guide/configuration',
      '/guide/theme',
      '/guide/i18n',
      '/guide/developer-guide',
      '/guide/go-live-checklist',
    ]),
  },
  {
    title: '对比与关于',
    items: fromDocNav(['/guide/comparison', '/guide/benchmark', '/guide/roadmap', '/guide/faq']),
  },
]

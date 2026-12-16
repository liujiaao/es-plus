/**
 * es-eui 的左栏导航模型（2026-12-12 顶栏瘦身后）。
 *
 * 为什么单独一个文件而不是塞进 doc-nav.js：
 * `check:doc-nav` 用「源码里的 key: 出现次数」与 DOC_NAV 的条目数比对，
 * 把左栏条目放进 doc-nav.js 会被当成 DOC_NAV 的条目（实测 37 vs 27 直接判红）。
 * 两者的职责也不同：DOC_NAV = **文档页**清单（面包屑/上下篇/最后更新都依赖它），
 * NAV_GROUPS = **左栏显示什么**（还包含案例/证据等非文档页）。
 *
 * 分组的约束：同一个页面只能在左栏出现一次（第一版把「快速开始/安装/上线检查清单」
 * 同时放进两个组，左栏里就出现了重复条目）。文档页标题统一从 DOC_NAV 取。
 */
import { DOC_NAV } from './doc-nav'

/** 不在 DOC_NAV 的页面：标题在这里显式给，别回退成路径（/quickstart 曾显示成 "/quickstart"） */
const EXTERNAL_TITLES = {
  '/quickstart': '30 秒上手',
}

const fromDocNav = (keys) =>
  keys.map((key) => {
    const item = DOC_NAV.find((entry) => entry.key === key)
    if (item) return { key: item.key, title: item.title }
    return { key, title: EXTERNAL_TITLES[key] || key }
  })

export const NAV_GROUPS = [
  {
    title: '快速上手',
    items: fromDocNav(['/quickstart', '/guide/quickstart', '/guide/installation', '/guide/go-live-checklist', '/guide/recipes']),
  },
  {
    title: '核心案例',
    items: [
      { key: '/cases', title: '案例总览' },
      { key: '/flagship-approval', title: '旗舰案例 · 合同审批' },
      { key: '/ai-generated', title: 'AI 生成 · 一句话成页' },
      { key: '/playground', title: 'Playground 演练场' },
    ],
  },
  {
    title: '案例与证据',
    items: [
      { key: '/ai-gallery', title: 'AI 案例画廊' },
      { key: '/ai-gallery/composition', title: '组合画廊 · 三端对照' },
      { key: '/ai-gallery/workflows', title: 'MCP 工具工作流' },
      { key: '/fragment-dashboard', title: '片段拼装看板' },
      { key: '/native-vs-ai', title: '原生 · 手写 · AI 对照' },
    ],
  },
  {
    title: '开发指南',
    items: fromDocNav([
      '/guide',
      '/guide/faq',
      '/guide/comparison',
      '/guide/benchmark',
      '/guide/roadmap',
      '/guide/vue2-eol',
      '/guide/configuration',
    ]),
  },
  {
    title: '进阶',
    items: fromDocNav(['/guide/theme', '/guide/i18n', '/guide/developer-guide']),
  },
  {
    title: '组件',
    items: DOC_NAV.filter((item) => item.group === '起步' || item.group === '组件').map(({ key, title }) => ({
      key,
      title,
    })),
  },
  {
    title: 'AI 工具链',
    items: [{ key: '/ai-tools', title: 'AI 工具链总览' }],
  },
]

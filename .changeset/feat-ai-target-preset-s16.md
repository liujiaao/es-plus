---
"@es-plus/core": patch
---

S16：子站 AI 生成器页说明「三端通用」+ 生成器链接预设本站渲染端。

## 先纠正我自己的说法

上一轮我说「阶段 4 主体完成」。本轮逐项核实 **S15 / S16 / S20 / S21 四项实际都没做** ——
其中 S16 与 S21 属于可立即闭环的，本轮做 S16（S15/S20 需要新基建，见文末）。

## 缺陷

子站的「AI 工具链」页把读者送到主站的 `/ai-crud` 生成器，但链接**不带任何 target** ——
读者到了一个默认 `vue3` 的生成器前，得自己再选一次渲染端。而**选错渲染端正是新手最常见的
第一次失败**（错装不报错，只会样式全乱）。页面上也没写「生成的配置三端通用」这句关键事实。

## 交付（落在单源上，不是三个页面各写一遍）

`docs/ai/ai-tools.json`（三站 AI 页的唯一文案源，`sync-ai.mjs` 分发）：

1. `subtitle` 补「生成的配置**三端通用**：同一份 JSON 换渲染端只需换包名」；
2. `demo` 区的生成器链接改为 `https://main.esplus-ai.com/#/ai-crud?target={target}`；
3. `demo.intro` 说明「链接已把 target 预设为本站渲染端」。

三站渲染时把 `{target}` 替换成本站 key（主站无独立 AI 工具页，故只有两子站）：
es-pc → `antdv`、es-eui → `vue2`。

主站 `AiCrud.vue` 读 `?target=` 作为初始值（非法值静默回落默认，外部链接可能被改坏）。

## 三个"看起来对、其实没接线"的问题（都是实测/守卫抓到的）

1. **hash 路由下读错了地方**：第一版用 `window.location.search` —— 主站是 hash 路由，
   `#/ai-crud?target=antdv` 的查询串在 **hash 里**，`search` 永远是空串，功能等于没接。
   改用 `route.query`（vue-router 自动处理 hash 模式）。
2. **只替换了文案、没替换链接**：`intro` 过了 rendererize，`link.href` 没过 ——
   真实浏览器点开链接是 `?target={target}`（页面文字看不出问题）。
3. **XSS 之外的重复插入**：改用 route.query 时我的补丁脚本插了两份 `QUERY_TARGET`，
   还把 `ref(...)` 的括号删坏了；已修并确认只剩一份。

## 守卫（并入 `check-site-data`，不是新脚本）

- 单源 `subtitle` 必须含「三端通用」；
- 生成器**链接**必须带 `?target={target}`（**不能**只查文件里有没有 `{target}` ——
  intro 里也有一处，链接丢了照样过；R1 反向验证正是这么漏的）；
- 两子站页面必须**正向**出现 `:href="rendererize(link.href)"`
  （反向找 `=link.href` 的正则漏掉了引号，也漏过一次）；
- 主站必须用 `route.query.target`，且**不得**再出现 `window.location.search`。

反向验证三方向：去掉链接占位 → exit 1；主站改回 `location.search` → exit 1；
`href` 改回裸 `link.href` → exit 1；还原 → exit 0。

## 真实浏览器验证

`vite preview` + Playwright 打开 es-pc 的 `/ai-tools`：
链接为 `/#/ai-crud?target=antdv`、文案含「三端通用」与「预设为本站渲染端」、
页面无裸 `{target}`、`pageerror` 为 0。

## 未做（原因）

- **S15 Playground 三站化**：需给两子站新建 Playground 页（iframe 嵌主站或接 StackBlitz 模板），
  属新页面 + 新交互，不是小改；
- **S20 子站 i18n**：两子站**没有 locale 基建**（无 `src/locales`、无语言切换），
  要做「至少英文化快速开始与安装页」得先建整套 i18n 与切换 UI；
- **S21 8 页面族结构守卫**：本轮时间用在前两项核实与 S16，留待后续（数据单源已就位 4 份）。

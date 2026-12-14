---
"@es-plus/core": patch
---

守卫加固：G4 剩余四个守卫也改为**先剥注释**再判定。

## 本次覆盖

| 守卫 | 加固点 |
| --- | --- |
| `check-ai-gallery-host-guard` | 三个模板结构判据（必须有 `host.kind === 'generic'` 守卫、必须有 `host.route`、不许裸 `v-if="entry"`） |
| `check-page-meta` | 新增 `readCode()`，页面/`PAGE_META` 的存在性判据走剥注释文本 |
| `check-analytics` | 新增 `readCode()`；HTML、运行时、router、main 的读取都剥注释（**`analytics.json` 保持原样**，JSON 不做剥离） |
| `check-llms` | 索引小节与镜像正文的 `### API` 小节判据剥注释（镜像正文是 AI 工具唯一读到的来源，假通过等于给模型错误结构信息） |

每个守卫都内嵌 `selfProofSourceText()`：剥注释工具坏了就立刻红，而不是静默全绿。

## 注入式验证（四组，都做了双向）

1. **`check-page-meta`**：把 `AiGallery.vue` 的 `usePageMeta(...)` 调用改成注释形式 →
   守卫报三条（两个路由「没有调用 usePageMeta / useHead」+「PAGE_META 的 'ai-gallery' 没有任何路由在用」）；
   还原后绿。
2. **`check-ai-gallery-host-guard`**：在三站模板里加一句**注释**，内容正好是禁用写法
   `<ai-case-host v-if="entry" />` → 守卫**绿**（注释不算违规，旧判据会假失败）；
   把注释换成真实标签 → 守卫红。还原后绿。
3. **`check-analytics`**：把 `es-pc/index.html` 里配置 GoatCounter 的 `<script>` 整块注释掉、
   文字仍留在注释里 → 守卫报「未设 no_onload」（旧判据会被注释里的字喂饱而假绿）；还原后绿。
4. `check-llms`：并入既有 163 步链路，产物与镜像一致。

### 一次注入写错的记录

`check-analytics` 的第一次注入是把 `no_onload: true` 包在 `-->…<!--` 之间 —— 这在 HTML 里
**不构成注释区间**（只是文本），所以剥注释后内容仍在、守卫照常绿。正确做法是注释掉整个
`<script>` 块。教训与上一轮同类：**注入实验本身要先验证「注入确实生效」**，
否则「守卫没变红」会被误读成「守卫没有牙齿」。

## 一处刻意不做的

`check-analytics` 的 `analytics.json` 仍用原样读取：JSON 没有注释语义，
对它跑 JS 剥注释只会在字符串含 `//` 时引入风险。**能讲清不做的理由，比机械统一更有价值。**

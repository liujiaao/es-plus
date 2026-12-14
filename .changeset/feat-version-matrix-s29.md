---
"@es-plus/core": patch
---

阶段 4 / S29：版本支持策略页（矩阵从 `package.json` 机械读取）+ Issue 模板三类分流。

## 一、版本矩阵页 `/version-matrix`

**为什么必须机械读取**：版本矩阵最常见的失效不是"页面报错"，而是**声明过期** ——
某包 `peerDependencies` 从 `^2.15.0` 提到 `^2.16.0`、页面还写着旧值。读者照页面选版本，
装上不兼容的组合，而**没有任何构建会因此变红**。

所以矩阵的每一格都由 `gen-version-matrix.mjs` 从 `packages/*/package.json` 的
`peerDependencies` / `engines` 读出（7 个包 × 10 个 peer 依赖），页面只负责展示。

页面内容：
- 依赖矩阵表（空白格 = 该包不声明这个依赖，**不是**"不支持"，已在页面上写明）；
- 「为什么这些范围不能再宽」—— 每个包的关键判断（如 `vue ^3.2.0` 是编译期 API 下限、
  `toValue`(3.3) 被刻意回避；AntDV 4.x 要求 `dayjs` peer）；
- Node 版本要求；
- 弃用与兼容策略（弃用周期 ≥ 一个 major、别名与新名同时出现在 API 表）。

## 二、Issue 模板三类分流

原有两个模板（bug / feature）**没有**计划要求的三个方向。新增：

| 模板 | 标签 | 关键要求 |
| --- | --- | --- |
| 🔀 三端不一致 | `parity` | 逐端现状 + 最小可复现配置 JSON + 各端包/UI 库版本 |
| 📖 文档错误 | `docs` | **文档怎么说 vs 实际是什么** + 相关配置 JSON |
| 🤖 AI 生成错误 | `ai` | 原始提示词 + 生成的配置 JSON + 分层定位（输入契约/生成器/渲染端） |

三端不一致的模板里直接引导读者先看组件的「能力边界」小节（`#boundaries`）—— 
那里登记的是**有意为之**的差异，避免把已知边界当缺陷提交。

## 三、守卫 `check:version-matrix`（第 170 步）

A. 新鲜度（三站生成物 vs 重新读取）；
B. **逐格核对**：拿磁盘上的 `package.json` 再读一次，比对每个 peer 范围 ——
   双向（矩阵少写 / 多写一个已被移除的 peer 都红）；
C. 不丢包；D. 被页面使用；
E. **Issue 模板检查**（同一工作包的另一半）：三个模板存在、标签正确、
   都要求 `render: json`、至少一个必填项。模板是纯 YAML，删掉或放宽约束
   不会有任何构建变红 —— 直到收到一条无法复现的 issue。

## 四、踩到的一个小坑（记下来）

生成器头注里写 `` `packages/*/package.json` `` —— **`*/` 提前闭合了块注释**，
文件当场 SyntaxError。这类注释里的通配符路径是很容易犯的错，已改为文字表述。

## 验证

- `check:consistency` **170/170**；`check:nav-coverage` / `check:page-meta` /
  `check:search-index` 三个既有守卫都要求新页接入，全绿；
- 反向验证：把 `vue2` 的 `element-ui` peer 提到 `^2.16.0` 不重生成 →
  **同时**报「与 packages 的真实声明不一致」与「@es-plus/vue2 · element-ui 写的是
  ^2.15.0，但 package.json 是 ^2.16.0 —— 页面上的版本范围已过期」；
  删掉 parity 模板的 `render: json` → 报「无法复现的反馈等于无效反馈」；
- e2e（真实浏览器）：`/#/version-matrix` 渲染出 ≥7 行、包含四个包名、出现真实版本范围、
  弃用策略段落与 Vue 2 EOL 链接、导航有入口。

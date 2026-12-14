---
"@es-plus/core": patch
---

阶段 4 / S27 收尾：两子站组件页也展示「能力边界」（三站一致）。

## 缺陷

上一轮把能力边界数据生成到了**三站**，但只有**主站**组件页渲染了 ——
数据生成了、子站读者却看不到「这三端差异是什么」。这正是「数据单源」最常见的半成品：
生成链路通了，展示链路只接通了一站。

## 交付

- `es-pc/src/components/doc/CapabilityBoundaries.vue`（Ant Design Vue）
- `es-eui/src/components/doc/CapabilityBoundaries.vue`（Vue 2 + Element UI，模板手写、数据共享）
- 挂载到 4 个页面：es-pc `EsForm.vue` / `EsTable.vue`，es-eui `EsFormDocs.vue` / `EsTableDocs.vue`

两站展示的是**同一份**契约派生数据（`es-form` 5 条 / `es-table` 10 条），默认折叠。

## 守卫扩展（第 169 步 `check:component-boundaries` 的 D 段）

原来只要求「主站有页面 import 数据」，现在要求：

- 每站都有展示组件引用生成物；
- **每个有差异的组件**（生成物里出现的 key）在该站都要有页面**在模板里挂载**展示组件
  （`COMPONENT_PAGES` 登记 slug → 页面；新增组件页要补一行）。

## 三个被守卫抓到的真实问题（都不是我主动发现的）

1. **`a-collapse` / `el-collapse` 未注册**：两站都是**按需注册**（es-pc `install-antd.js`、
   es-eui `install-element.js`），我用了没注册的组件 —— 运行时会渲染成未知标签。
   `check-bundle-sources` 抓到，已补 `Collapse`（含守卫的 `ANTD_TAG_GROUPS` 映射）。
2. **守卫判据太松（我的错）**：反向验证时「只删模板挂载、留 import」守卫**仍是绿的** ——
   因为我只检查标识符 `CapabilityBoundaries`。改成检查**模板里真的挂载**（`<CapabilityBoundaries`），
   再验才红。这是本轮最值得记的一条：**「import 了」不等于「渲染了」**。
3. **静态外壳被重建冲掉**：修改页面后重建了两站 dist，`check:site-shells` 立刻红
   （`es-pc/dist/quickstart/index.html` 等缺失）。重新跑 `shells:gen` 后恢复 ——
   这印证了上一轮把外壳挂到 `prerender:gen` 的必要性：**构建会清空产物，生成步骤必须跟着构建走**。

## 真实浏览器验证（两站各一次）

- es-pc `/#/es-form` → 能力边界小节存在，展开后 **5 行**，首行是
  「有意差异 / antdv / ColorPicker / Ant Design Vue 无 ColorPicker，降级为原生 input」；
- es-eui `#/component/esform` → 5 行；`#/component/estable` → **10 行**，首行是 `groups:default`；
- 两站 `pageerror` 均为 0。

反向验证：移除 es-pc `EsTable.vue` 的模板挂载（保留 import）→ 守卫报
「没有在**模板里挂载**能力边界（只 import 不渲染等于没展示）」。

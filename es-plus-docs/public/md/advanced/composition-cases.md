---
title: '自由组合 · 20 个可运行案例'
route: '/advanced/composition-cases'
canonical: 'https://main.esplus-ai.com/advanced/composition-cases/'
source: 'es-plus-docs/src/views/advanced-doc.data.ts'
type: 'advanced'
---

# 自由组合 · 20 个可运行案例

> 四类组合用法、每组 5 个从 L1 到 L5 的可运行案例：模板 refs + useComposition（手写接线）、整页 CRUD（一份 schema）、自由组合（layout / component / guard）与片段拼装（宿主自己编排）。覆盖查询、分页、多表、主从、双弹窗、权限、批量动作、自定义组件、插槽、guard 与页面事件；每个案例都在本页真实运行，并展示完整源码。案例 import 的公共片段与数据可在「公共片段与数据」区展开查看完整实现。

## 能力

- **模板 refs + useComposition** —— 把表单、表格、弹窗片段用模板 ref 交给 useComposition；运行时按契约自动派生 query/reset、row-action、onSuccess 接线，也可用显式 wires / guard。
- **整页 CRUD** —— 一份 EsCrudPage schema 生成查询、表格与多弹窗；覆盖后端字段适配、权限、批量选择与导出等中后台主流程。
- **自由组合** —— 在 stack / grid / tabs 多区块布局中组织多个表、弹窗和自定义 component；展示 component manifest、插槽、显式 wire 与 guard。
- **片段拼装** —— 不依赖 useComposition，由宿主页面自己连接片段实例：查询、编辑、审批、图表刷新与页签隔离都由宿主决定。
- **场景覆盖** —— 查询 / 分页、多表联动、主从详情、新增 / 编辑 / 查看 / 审批弹窗、角色权限、批量动作与导出、stack / grid / tabs、自定义组件 / 插槽、guard、页面事件与片段宿主编排。

## 示例

- 01 三片段最小闭环 —— 查询表单 + 表格 + 编辑弹窗。亮点：模板 refs 交给 useComposition，query/reset 自动 reload、row-action#edit 自动开窗、onSuccess 自动 refresh，页面不读跨组件实例。
- 02 双表联动 · ui-only 调度 —— 同一份查询同时刷新工单表与信息日志表。亮点：ui-only 把 query/reset/success 升级为页面事件，宿主用模板 refs 调度两张表；多表刷新不必写死在某条自动接线上。
- 03 主从详情 —— 查询刷新主表；主表「查看明细」把当前行负责人映射给明细表 reload，编辑仍自动开窗。亮点：显式 wires + to.model 行字段映射；一个页面同时管理主表、明细表与编辑弹窗。
- 04 编辑 + 审批双弹窗 —— 一个主表行按钮自动分派到编辑弹窗与审批弹窗。亮点：多 dialog 节点、分别持有 template refs、成功后都刷新主表；不写跨组件调用。
- 05 守卫与页面事件 —— 审批仅在「待处理」行生效，升级按钮显式升级为页面事件。亮点：guard + 显式 wires + page emit + debug 快照；适合需要分派条件的高阶页面。
- 06 标准查询表格 CRUD —— 一份 schema 生成查询、表格、新增与编辑。亮点：配置驱动、分页 httpRequest、configTableOut、dialogKey 绑定，页面只处理保存/删除副作用。
- 07 新增 / 编辑 / 查看三弹窗 —— 工具栏新增、行内查看与编辑、删除确认。亮点：多弹窗配置（查看使用 isHiddenFooter + disabled 表单）、动态标题与统一 refresh。
- 08 后端响应适配 —— 请求返回嵌套 result_list / 蛇形字段。亮点：configTableOut 声明分页信封、listenToCallBack.qrcb 集中重命名字段，页面 columns 保持前端语义。
- 09 角色权限与按钮显隐 —— 管理员 / 编辑员 / 访客动态切换。亮点：configureEsPlus permission + permissionValue；新增、删除、导出等按钮按权限显隐，离开示例时恢复。
- 10 多选、批量动作与导出 —— 表格多选 + 批量通过 + 导出。亮点：selection 列、getSelectedRows、toolbarBtns 自定义 actionType 与 btn-click 宿主处理，覆盖列表页批处理场景。
- 11 Stack 纵向多区块 —— 查询 → 表格 → 图表纵向堆叠，仍由 useComposition 驱动。亮点：stack 布局、自定义 component 节点与页面事件；多区块页面不必挤进一张表。
- 12 Grid 双栏工作台 —— 左列主表、右列趋势图。亮点：grid 布局 + component manifest；主表行「刷新图表」显式接到 component.refresh，图表点击再升级为页面事件。
- 13 Tabs 多工作区 —— 列表与趋势两个页签共享一次 useComposition。亮点：tabs 布局、v-show 保留组件实例、页签切换不重建 refs；适合多独立工作区。
- 14 Component + Slot —— 自定义图表作为 component 节点参与 wiring，同时通过 #extra 插槽追加宿主内容。亮点：manifest exposes/emits、component handler、插槽式组合扩展。
- 15 Guard + 多通道编排 —— 审批 guard、图表 refresh、双弹窗、页面事件与 debug 同页。亮点：高复杂度 layout + component + guard + explicit wires；调试视图展示最终接线数。
- 16 宿主手接三片段 —— 不使用 useComposition：宿主自己把 query 接到 table.reload、row-action 接到 dialog.open、onSuccess 接到 table.refresh。亮点：片段只提供通道，编排权在宿主。
- 17 双表片段手工刷新 —— 宿主同时持有一张工单片段表与一张日志片段表。亮点：查询/重置/弹窗成功都由宿主决定刷新哪些表；两张表拥有独立 ref 与状态。
- 18 手工审批分派 —— 两个片段弹窗由宿主行按钮手工分派，打开审批前检查行状态。亮点：没有 composition runtime，宿主也能实现 guard 语义与 onSuccess 回调。
- 19 片段 + 原生图表 —— 查询、表格、图表与弹窗由宿主组织。亮点：片段与原生组件并存；查询、保存成功、图表点击事件都由宿主日志与刷新策略控制。
- 20 页签内多片段实例 —— 两个页签各自持有独立表单片段与表格片段。亮点：多实例隔离、状态保留、宿主逐一接线；适合在同一页面装配多个独立工作区。

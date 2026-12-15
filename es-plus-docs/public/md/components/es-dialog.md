---
title: 'EsDialog 弹窗'
route: '/components/es-dialog'
canonical: 'https://main.esplus-ai.com/components/es-dialog/'
source: 'es-plus-docs/src/views/component-doc.data.ts'
type: 'component'
---

# EsDialog 弹窗

> 声明式弹窗组件：v-model:visible 控制开关，默认插槽放内容，configBtn / footer 插槽给底部按钮；与 useDialog() 共用同一套底座能力（dialog / drawer、beforeClose 闸门、全屏、拖拽、缓存）。

## 能力

- **声明式 + 命令式同源** —— <es-dialog> 与 useDialog() 走同一条底座路径，能力一致
- **弹窗 / 抽屉一体** —— type='drawer' 换底座，render / configBtn / beforeClose 全部照旧
- **关闭前拦截** —— beforeClose(done)：X、遮罩、ESC 统一经此闸门，避免误关丢输入
- **可访问性就位** —— 自绘图标按钮带 role/aria-label 与 Enter/Space 键盘操作

## 示例

- 声明式：v-model:visible + 默认插槽 + beforeClose —— 默认插槽里直接放 EsForm；标题走 #title 插槽（不传回退 title）；底部按钮走 configBtn；表单有内容时关闭会二次确认。点「切抽屉」看同一份配置换底座。命令式的 dialog({...}) 用法见「进阶 · useDialog」页。

## API

### props

| 名称 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| visible | boolean | false | 显隐（v-model:visible）；打开/关闭受控于宿主 |
| title | string | '' | 标题文本；自定义头部请用 renderHeader，或 title 插槽（三端同形；不传回退到本字段） |
| type | 'dialog' \| 'drawer' | 'dialog' | 底座形态；drawer 复用弹窗全部能力，仅换底座 |
| direction | 'rtl' \| 'ltr' \| 'ttb' \| 'btt' | 'rtl' | 抽屉弹出方向（type=drawer 时生效）；ttb/btt 时 width 作用为高度 |
| width | string \| number | - | 弹窗宽度（抽屉为 size） |
| showClose | boolean | true | 是否显示关闭入口；false 同时隐藏自绘 X 与原生 X |
| configBtn | BtnConfig[] | [] | 底部按钮配置（纯 JSON 形状）；提供 footer 插槽时该插槽优先 |
| beforeClose | (done: () => void) => void | - | 关闭前拦截：调用 done() 才真正关闭（X / 遮罩 / ESC 统一经过） |
| renderHeader | Function | - | 自定义头部渲染函数（替代 title） |
| renderFooter | Function | - | 自定义底部渲染函数 |
| render | Function | - | JSX 渲染内容（替代默认插槽） |
| loading | boolean | false | 内容区 loading 遮罩 |
| fullscreen | boolean | false | 全屏打开（dialog 专有） |
| isDraggable | boolean | false | 标题栏可拖拽（dialog 专有） |
| maxHeight | string \| number | - | 内容区最大高度，超出滚动 |
| isHiddenFooter | boolean | false | 隐藏整个底部（覆盖 configBtn 与 footer 插槽） |
| hiddenFullBtn | boolean | false | 隐藏全屏切换图标 |
| appendTo | string \| HTMLElement | - | 挂载目标（选择器或元素）；给了即启用 teleport |

### events

| 名称 | 参数 | 说明 |
| --- | --- | --- |
| update:visible | (val: boolean) | 显隐变化（v-model:visible 的事件面） |
| open | - | 弹窗打开时触发（含声明式 false→true 切换） |
| closed | (val: boolean) | 关闭完成时触发；载荷为 false（仅 true→false 转换时派发，避免 v-model 二次回写重复触发） |

### slots

| 名称 | 参数 | 说明 |
| --- | --- | --- |
| title | - | 自定义标题内容（未提供 renderHeader 时生效）。不传时回退 props.title 文本；三端同形 |
| default | - | 弹窗主体内容（声明式用法放 EsForm / 任意内容；render prop 存在时该插槽不渲染） |
| footer | - | 底部按钮区；提供后覆盖 configBtn / renderFooter |

### methods

| 名称 | 参数 | 说明 |
| --- | --- | --- |
| close | - | 走关闭闸门关闭（触发 beforeClose）；暴露给外部 ref 调用 |
| closed | - | close 的历史别名，行为完全一致 |
| toggleFullscreen | - | 切换全屏/还原 |
| doClose | - | 绕过 beforeClose 强制关闭（仅用于程序化兜底） |


## 主题（CSS 变量）

> 本组件不自建 --es-* 主题变量：底色、圆角、阴影、标题栏样式都来自底层 el-dialog / el-drawer，标题栏按钮复用宿主主题的 primary / hover 色。需要改皮肤时覆盖底层 --el-* 变量或宿主主题即可，组件只负责布局（内容区 max-height 滚动、标题栏按钮位置）。

继承：Element Plus el-dialog / el-drawer 的主题变量（--el-*）与宿主主题

## 可访问性

- 自绘的全屏/关闭图标按钮带 role="button" + tabindex="0"：读屏能识别为按钮并进入 Tab 序列（el-icon 渲染成 <i>，原生不可聚焦）（证据：`packages/vue3/src/components/es-dialog/src/component.vue` 含 `role="button"`）
- 两个图标按钮都有可读名称（:aria-label 绑定内置文案 fullscreen / close，随 locale 变化），不会只读出一串无意义图形（证据：`packages/vue3/src/components/es-dialog/src/component.vue` 含 `:aria-label`）
- 图标按钮支持 Enter / Space 键盘激活（@keydown.enter.prevent / @keydown.space.prevent），不依赖鼠标（证据：`packages/vue3/src/components/es-dialog/src/component.vue` 含 `@keydown.enter.prevent`）
- 关闭前闸门 beforeClose 对 X / 遮罩 / ESC 统一生效：误关会丢表单时，宿主可以在这里拦下来确认（证据：`packages/vue3/src/components/es-dialog/src/component.vue` 含 `beforeClose`）

## 相关

- **es-form**（/components/es-form）—— 弹窗主体最常放的就是 EsForm：校验通过才提交，失败保持弹窗打开
- **es-crud-page**（/components/es-crud-page）—— EsCrudPage 的 dialogs 底层就是本组件（含 beforeClose / 缓存 / 全屏）
- **es-table**（/components/es-table）—— 弹窗里需要选表 / 看明细时放 EsTable；选行可用 useDialog + 回填

## 版本

| 端 | 首个包含本组件的版本 |
| --- | --- |
| vue3 | 1.4.0 |
| vue2 | 0.9.0 |
| antdv | 1.0.0 |

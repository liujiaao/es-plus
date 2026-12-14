<!--
  ADV 适配器：EsDialog 弹窗组件（对齐 @es-plus/vue3 component.vue）

  Ant Design Vue a-modal 替代 el-dialog。对齐 vue3 关键行为：
  - 关闭链：onClosed 不声明为 prop（作为事件监听器流入），doClose emit('closed', false)
  - RenderJsx 传入 renderBodyRefsObject，footer 按钮 click 第一参 = renderBodyRefsObject.currentRef，
    第二参 = { close, getRefs, dialogInstance }
  - instance 结构对齐 vue3：{ renderBodyRefs, renderBodyRefsObject, lyFormInstance, dialogInstance, getRefs }
  - bodyFormInstance provide（供 dialog 内 EsForm 上报实例）
  - body 默认 maxHeight 对齐 vue3 视口计算；top 映射 wrapStyle（关闭 centered）
  - renderHeader / renderFooter / footer 具名插槽
  - 拖拽 transform + 边界 clamp；全屏切换重置偏移
-->
<template>
  <!--
    底座可切换：dialog（默认，a-modal）/ drawer（W3-4，a-drawer）。
    两者共用 open / closable / maskClosable / keyboard / destroyOnClose / mask /
    getContainer / title / footer 插槽，故头/身/脚只写一份；差异收敛到 hostBindings：
      - a-modal 用 width + centered + wrapClassName/wrapStyle，关闭事件是 cancel；
      - a-drawer 用 placement + width|height，关闭事件是 close（没有 cancel）。
  -->
  <component
    :is="hostComponent"
    v-bind="hostBindings"
    :open="dialogVisible"
    :closable="showNativeClose"
    :maskClosable="props.closeOnClickModal !== false"
    :keyboard="props.closeOnPressEscape !== false"
    :destroyOnClose="props.destroyOnClose"
    :mask="props.modal !== false"
    :footer="props.isHiddenFooter ? null : undefined"
    :getContainer="props.appendTo"
    @update:open="onUpdateOpen"
  >
    <!-- 头部 -->
    <template #title>
      <RenderJsx
        v-if="props.renderHeader"
        :render="props.renderHeader"
        :instance="getCurrentInstanceModel"
        :refs="renderBodyRefsObject"
        :track-ref="false"
      />
      <div
        v-else
        class="es-dialog-header"
        :class="{ 'es-dialog-draggable': props.isDraggable }"
        @mousedown="props.isDraggable ? onDragStart($event) : undefined"
      >
        <span class="es-dialog-title-text">
          <slot name="title">{{ dialogTitle }}</slot>
        </span>
        <span class="es-dialog-header-actions">
          <!-- 图标按钮：a-button 本身键盘可达，但可见内容只有图标，读屏拿不到名字 -->
          <a-button
            v-if="!props.hiddenFullBtn && !isDrawer"
            type="text"
            size="small"
            :aria-label="isFullscreen ? builtinExitFullscreen : builtinFullscreen"
            @click="toggleFullscreen"
          >
            <FullscreenExitOutlined v-if="isFullscreen" />
            <FullscreenOutlined v-else />
          </a-button>
          <a-button
            v-if="props.showClose"
            type="text"
            size="small"
            :aria-label="builtinClose"
            @click="handleClose"
          >
            <CloseOutlined />
          </a-button>
        </span>
      </div>
    </template>

    <!-- 主体内容：loading 与 vue3/vue2 的 v-loading 对齐（a-modal 无此能力，用 a-spin 包裹 body） -->
    <a-spin :spinning="props.loading">
      <div class="dialog_body_layouts" :style="initDialogHeight">
        <RenderJsx
          v-if="props.render"
          :render="props.render"
          :instance="getCurrentInstanceModel"
          :components="slotComponents"
          :refs="renderBodyRefsObject"
          :locale="antLocale"
        />
        <slot v-else />
      </div>
    </a-spin>

    <!-- 底部按钮 -->
    <template #footer v-if="!props.isHiddenFooter">
      <div class="es-dialog-footer">
        <RenderJsx
          v-if="props.renderFooter"
          :render="props.renderFooter"
          :instance="getCurrentInstanceModel"
          :refs="renderBodyRefsObject"
          :track-ref="false"
        />
        <a-space v-else-if="footerBtns.length">
          <template v-for="(item, idx) in footerBtns" :key="item.key || idx">
            <a-button
              v-if="checkPermission(item.permissionValue)"
              :type="mapBtnType(item.type)"
              :danger="mapBtnDanger(item.type)"
              :size="mapBtnSize(item.size)"
              :loading="item.loading"
              :disabled="isDisabled(item)"
              v-bind="filterOptions(item)"
              @click="handleFooterBtnClick(item)"
            >
              <template #icon v-if="item.icon">
                <component :is="getAdvIconComponent(item.icon)" />
              </template>
              {{ item.name }}
            </a-button>
          </template>
        </a-space>
        <slot v-else name="footer" />
      </div>
    </template>
  </component>
</template>

<script lang="ts">
export default { name: 'EsDialog' }
</script>

<script setup lang="ts">
import { ref, reactive, computed, inject, watch, onMounted, onBeforeUnmount, provide, getCurrentInstance, type VNode } from 'vue'
import { CloseOutlined, FullscreenOutlined, FullscreenExitOutlined } from '@ant-design/icons-vue'
import { getGlobalConfig } from '../../../config'
import { checkPermissionValue, nextZIndex, releaseZIndex } from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../../locale'
import { mapButtonType, mapButtonDanger, mapSize } from '../../../utils/shared'
import type { ButtonType } from 'ant-design-vue/es/button/buttonTypes'
import type { SizeType } from 'ant-design-vue/es/config-provider/context'
import { getAdvIconComponent } from '../../../utils/icon'
import type { BtnConfig } from '../../../types'
import EsForm from '../../es-form/src/es-form.vue'
import EsTable from '../../es-table/src/component.vue'
import RenderJsx from './render-jsx.vue'
// 本地导入并按模板标签命名（AModal↔<a-modal> 等），使模板解析为直接组件引用而非全局 resolveComponent。
// 对齐 @es-plus/vue3（其 EsDialog 直接 import ElDialog/ElButton/ElIcon），确保在 useDialog 命令式
// 渲染的脱离子树（appContext 为 null，全局注册不可见）中仍能解析弹窗骨架组件。
import { Modal as AModal, Drawer as ADrawer, Button as AButton, Space as ASpace, Spin as ASpin } from 'ant-design-vue'
import { useAntLocale } from '../../../use-ant-locale'

// 图标按钮的可访问名（locale 单源；弹窗头部只有图标，没有可见文字）。
// computed：宿主在 app.use 时才配置 locale，模块级常量会冻在 import 时的缺省中文；
// 三端共用同一批键，宿主用 messages 覆盖一次即三端一致。
const builtinFullscreen = computed(() => resolveBuiltinText('fullscreen'))
const builtinExitFullscreen = computed(() => resolveBuiltinText('exitFullscreen'))
const builtinClose = computed(() => resolveBuiltinText('close'))

// ─── Props（onClosed 不声明为 prop，让其作为事件监听器流入）──
const props = withDefaults(
  defineProps<{
    /**
     * 底座形态：'dialog'（默认，a-modal）或 'drawer'（a-drawer）。
     *
     * drawer 复用弹窗的全部能力（render/renderHeader/renderFooter/configBtn/beforeClose/
     * cacheKey 缓存/权限过滤），只把底座换成 a-drawer；`useDialog({ type: 'drawer' })`
     * 与 `<es-dialog type="drawer">` 都走这条路径。
     */
    type?: 'dialog' | 'drawer'
    /** 抽屉弹出方向，默认 'rtl'（右侧）；dialog 忽略。ttb/btt 时 width 作用于高度 */
    direction?: 'rtl' | 'ltr' | 'ttb' | 'btt'
    title?: string
    width?: string | number
    visible?: boolean
    render?: (h: any, instance: any, components: Record<string, unknown>) => VNode
    renderHeader?: (h: any, instance: any) => VNode
    renderFooter?: (h: any, instance: any) => VNode
    configBtn?: BtnConfig[]
    isDraggable?: boolean
    hiddenFullBtn?: boolean
    isHiddenFooter?: boolean
    maxHeight?: string | number
    appendTo?: string | HTMLElement
    fullscreen?: boolean
    showClose?: boolean
    loading?: boolean
    destroyOnClose?: boolean
    modal?: boolean
    closeOnClickModal?: boolean
    closeOnPressEscape?: boolean
    beforeClose?: (done: () => void) => void
    alignCenter?: boolean
    top?: string
    modalClass?: string
  }>(),
  {
    title: '弹窗',
    width: '600px',
    type: 'dialog',
    direction: 'rtl',
    showClose: true,
    loading: false,
    fullscreen: false,
    destroyOnClose: false,
    modal: true,
    closeOnClickModal: true,
    closeOnPressEscape: true,
    alignCenter: true,
    isDraggable: false,
    hiddenFullBtn: false,
    isHiddenFooter: false,
    configBtn: () => [],
  },
)

const emit = defineEmits<{
  'update:visible': [visible: boolean]
  closed: [val: boolean]
  // 对齐 vue3/vue2：弹窗显示时派发 open（声明式 visible 翻转与程序化 useDialog 挂载两条路径）
  open: []
}>()

const instance = getCurrentInstance()
const esPlus = inject<Record<string, unknown> | null>('$EsPlus', null) ?? getGlobalConfig() ?? {}

// ─── 国际化（对齐 vue3 locale 注入）─────────────────
// D9：locale 不再写死 `zhCN`；宿主注入（`localeData` / `antLocale` / `elLocale`）优先，
// 其余按 `configureEsPlus({ locale })` 派生 —— 与 es-table 同一条判据。
const antLocale = useAntLocale()

// ─── 权限 ───────────────────────────────────────────
const checkPermission = (pvalue?: string): boolean =>
  checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)

// ─── body 内 EsForm 实例 + refs 存储（对齐 vue3）──────
const lyFormInstance = ref<unknown>(null)
const renderBodyRefsObject = reactive<Record<string, any>>({})
const dialogInstance = instance

provide('bodyFormInstance', (e: unknown) => {
  lyFormInstance.value = e
})

// ─── 叠放顺序（D24 · 方案 B：我们自己的 dialog 之间「后开的在上」）────────
// 打开时从 core 的号码池取号，关闭时归还；号码经 hostBindings 传给底层
// a-modal / a-drawer 的 zIndex prop。只覆盖本库创建的弹窗 —— 不接管 antd 的
// 全局 z-index 层级（库自己的 popup 仍归库，见 D24 决策）。
// SSR 不取号：服务端没有真实叠放，且卸载钩子不在服务端执行（会污染号码池）；
// 客户端 hydrate 后由 onMounted 补取。
const dialogZIndex = ref<number | null>(null)

const acquireDialogZIndex = () => {
  if (dialogZIndex.value !== null || typeof window === 'undefined') return
  dialogZIndex.value = nextZIndex()
}

const releaseDialogZIndex = () => {
  if (dialogZIndex.value === null) return
  releaseZIndex(dialogZIndex.value)
  dialogZIndex.value = null
}

// ─── 可见性（由 doClose 唯一控制，对齐 vue3 dialogVisible）──
const dialogVisible = ref(props.visible !== false)
watch(() => props.visible, (val) => {
  if (val !== undefined) dialogVisible.value = val
  // 声明式切换 visible false→true 时补发 open（对齐 vue3）
  if (val) emit('open')
})

// D24：可见态是唯一的打开/关闭信号 —— false→true 取号、true→false 归还。
// immediate 覆盖「程序化 useDialog 挂载时已可见」这条路径（antdv 的缺省可见态是 true）。
watch(
  dialogVisible,
  (val) => {
    if (val) acquireDialogZIndex()
    else releaseDialogZIndex()
  },
  { immediate: true },
)

// 程序化调用（useDialog）挂载时 visible 已为 true，watch 不会触发，
// 需在此补发 open，保证 onOpen 生命周期回调可用（对齐 vue3）。
onMounted(() => {
  if (props.visible) {
    // D24：SSR 首屏可见的弹窗在客户端 hydrate 后补取号码（setup 时无 window 未取）
    acquireDialogZIndex()
    emit('open')
  }
})

// 原生关闭按钮只在「调用方没有自绘头部」时放出。
//
// 此前这里硬编码 `:closable="false"`（`showClose` 声明了但从未被读，还被列进
// filteredAttrs 的忽略名单，等于彻底死掉）。它只在**内置头部**下成立 —— 内置头部的
// header-actions 里已经自绘了一个 CloseOutlined。一旦调用方传入 renderHeader，
// 自绘的随 `v-else` 一起消失，原生的又恒被关掉 —— 弹窗**完全没有关闭入口**。
// 现在：showClose === false 全关；否则内置头部用自绘的、自定义头部用原生的，
// 任何组合下都不会出现两个 X。
const showNativeClose = computed(() => props.showClose && !!props.renderHeader)

function onUpdateOpen(val: boolean) {
  // 只处理「打开」。关闭不能在这里走 handleClose：antd 的 Modal / Drawer 在关闭时
  // **先** emit update:open(false)、**再** emit cancel / close
  // （Modal.js 的 handleCancel、Drawer.js 的 close 两行相邻），
  // 若两处都调 handleClose，beforeClose 会在一次关闭里跑两次（用户写「确认丢弃改动」
  // 会被弹两遍）。关闭统一由 hostBindings 下发的 onCancel（modal）/ onClose（drawer）负责。
  // 这样 beforeClose 拦下时 dialogVisible 仍是 true，弹窗不会被内部状态提前收起。
  if (val === true) dialogVisible.value = true
}

// ─── 全屏 ───────────────────────────────────────────
const isFullscreen = ref(props.fullscreen || false)
// 「初值」只在**每次调用**时定：useDialog 复用单例/cacheKey 实例时，本次调用的
// fullscreen 是重新下发的 prop（省略的键会被复位到缺省值），而 isFullscreen 只在
// setup 读过一次 —— 于是「先开任意弹窗、再开全屏弹窗」不全屏（三端同病）。
// 用户点弹窗内的按钮改的是 isFullscreen 本身、不动 prop，因此这两条 watcher 不会打架。
watch(
  () => props.fullscreen,
  (val) => {
    isFullscreen.value = !!val
  }
)
watch(
  () => props.visible,
  (val) => {
    // 重新打开 = 一次新调用：全屏状态归位到本次的 fullscreen 初值
    if (val) isFullscreen.value = !!props.fullscreen
  }
)

const modalWrapClass = computed(() => {
  const classes: string[] = []
  if (props.modalClass) classes.push(props.modalClass)
  if (isFullscreen.value) classes.push('es-dialog-fullscreen')
  return classes.join(' ') || undefined
})

function toggleFullscreen() {
  // 抽屉没有全屏态：它本身就贴着一条边、由 placement + width/height 决定尺寸。
  // 图标在 drawer 下已隐藏；这里再兜一层，防止外部 defineExpose 的 toggleFullscreen 改写状态。
  if (isDrawer.value) return
  isFullscreen.value = !isFullscreen.value
}

/**
 * 关闭全屏。500ms 延迟等关闭动画结束；定时器必须存句柄并清理（D31）——
 * 否则同一实例复用时，上一次的悬空定时器会改掉下一次打开的全屏态。
 */
let fullscreenResetTimer: ReturnType<typeof setTimeout> | null = null
function closeFullscreen() {
  if (fullscreenResetTimer) clearTimeout(fullscreenResetTimer)
  fullscreenResetTimer = setTimeout(() => {
    fullscreenResetTimer = null
    if (isFullscreen.value) isFullscreen.value = false
  }, 500)
}

// ─── 拖拽（transform + 边界 clamp；全屏时禁用）──────
const isDragging = ref(false)
const dragOffset = reactive({ x: 0, y: 0 })
let dragStartX = 0
let dragStartY = 0
// 拖拽途中若组件卸载，用此句柄移除残留在 document 上的临时监听，防止泄漏（对齐 vue2）
let activeDragCleanup: (() => void) | null = null

const dragStyle = computed(() => {
  if (isFullscreen.value) return undefined
  if (!props.isDraggable || (!isDragging.value && dragOffset.x === 0 && dragOffset.y === 0)) {
    return undefined
  }
  return { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` }
})

function onDragStart(e: MouseEvent) {
  if (isFullscreen.value) return
  isDragging.value = true
  dragStartX = e.clientX - dragOffset.x
  dragStartY = e.clientY - dragOffset.y

  const onMove = (ev: MouseEvent) => {
    if (!isDragging.value) return
    let nx = ev.clientX - dragStartX
    let ny = ev.clientY - dragStartY
    // 边界 clamp：防止拖出视口
    const maxX = Math.max(window.innerWidth / 2 - 100, 100)
    const maxY = Math.max(window.innerHeight / 2 - 100, 100)
    nx = Math.max(-maxX, Math.min(maxX, nx))
    ny = Math.max(-maxY, Math.min(maxY, ny))
    dragOffset.x = nx
    dragOffset.y = ny
  }

  const onUp = () => {
    isDragging.value = false
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
    activeDragCleanup = null
  }

  // 保存清理句柄：拖拽途中若组件卸载，用它移除 document 上的临时监听，防止泄漏（对齐 vue2）
  activeDragCleanup = onUp
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
}

watch(isFullscreen, (val) => {
  if (val) {
    dragOffset.x = 0
    dragOffset.y = 0
    isDragging.value = false
  }
})

onBeforeUnmount(() => {
  // D31：清掉可能仍在等待的全屏复位定时器
  if (fullscreenResetTimer) {
    clearTimeout(fullscreenResetTimer)
    fullscreenResetTimer = null
  }
  // D24：卸载时归还号码（打开状态下被销毁时不能泄漏）
  releaseDialogZIndex()
  isDragging.value = false
  // 拖拽途中卸载：移除残留在 document 上的 mousemove/mouseup 监听，防止泄漏（对齐 vue2）
  if (activeDragCleanup) activeDragCleanup()
})

// ─── 关闭链（对齐 vue3：emit('closed', false)）────────
function handleClose() {
  if (props.beforeClose) {
    props.beforeClose(() => doClose())
  } else {
    doClose()
  }
}

function doClose() {
  dialogVisible.value = false
  emit('update:visible', false)
  emit('closed', false)
  closeFullscreen()
  // 重置拖拽偏移
  dragOffset.x = 0
  dragOffset.y = 0
}

// ─── 标题 ───────────────────────────────────────────
const dialogTitle = computed(() => props.title || '弹窗')

// ─── body 高度（对齐 vue3 initDialogHeight 视口计算）──
const getMaxContentHeight = () => {
  const viewH = typeof window !== 'undefined' ? window.innerHeight : 800
  return Math.max(viewH - 135, 200)
}

const initDialogHeight = computed((): Record<string, string> => {
  const viewH = getMaxContentHeight()
  // drawer 没有全屏态（见 toggleFullscreen）：即便复用实例上残留 isFullscreen=true，
  // 也不能把正文撑成整视口高度 —— 抽屉高度由 placement + height 决定。
  if (isDrawer.value || !isFullscreen.value) {
    if (props.maxHeight) {
      return { maxHeight: typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight, overflowY: 'auto' }
    }
    return { maxHeight: `${viewH}px`, overflowY: 'auto' }
  }
  // 全屏：高度交给 flex（.ant-modal-content 已是 column flex，body flex:1）。
  // 这里不能再写死 height: viewH(innerHeight-135)，否则 body 比可用空间高、
  // 经典滚动条环境下会把 wrap 撑出滚动条，弹窗被基线布局顶到视口底部（2026-12-11 报障）。
  return { overflowY: 'auto' }
})

// ─── top 映射 wrapStyle（关闭 centered）──────────────
const wrapStyle = computed(() => {
  const style: Record<string, unknown> = { ...dragStyle.value }
  if (props.top) style.top = props.top
  return style
})

// ─── 底座选择（dialog / drawer）──────────────────────
const isDrawer = computed(() => props.type === 'drawer')
const hostComponent = computed(() => (isDrawer.value ? ADrawer : AModal))

/** direction（Element 词形）→ placement（antd 词形）：rtl 从右、ttb 从上，语义词相同 */
const DRAWER_PLACEMENT: Record<string, 'left' | 'right' | 'top' | 'bottom'> = {
  rtl: 'right',
  ltr: 'left',
  ttb: 'top',
  btt: 'bottom',
}

/**
 * 两个底座专有键 + 关闭事件的分流；与 filteredAttrs（透传属性）合并成一个对象
 * （同一元素上不允许两个 v-bind）。
 *
 * a-modal 的关闭事件是 cancel，a-drawer 是 close（它没有 cancel），所以监听器也在这里
 * 按底座下发 —— 这也是下面 onUpdateOpen 只处理「打开」的原因（见其注释）。
 */
const hostBindings = computed<Record<string, unknown>>(() => {
  const merged = { ...(filteredAttrs.value as Record<string, unknown>) }
  if (isDrawer.value) {
    const horizontal = props.direction === 'rtl' || props.direction === 'ltr'
    return {
      ...merged,
      // D24：叠放顺序由本组件统一分配（显式键在透传之后，同名透传会被覆盖）
      zIndex: dialogZIndex.value ?? undefined,
      placement: DRAWER_PLACEMENT[props.direction] ?? 'right',
      // a-drawer teleport 到 body，scoped 样式穿不透；用 rootClassName 挂一个全局钩子，
      // 在下方 <style>（非 scoped）里给抽屉补上与弹窗一致的头部/正文/底部内边距。
      rootClassName: 'es-dialog-drawer',
      // a-drawer 横向用 width、纵向用 height；两者都取同一个尺寸旋钮（对齐 Element 的 size 语义）
      ...(horizontal ? { width: props.width } : { height: props.width }),
      onClose: handleClose,
    }
  }
  return {
    ...merged,
    // D24：叠放顺序由本组件统一分配（显式键在透传之后，同名透传会被覆盖）
    zIndex: dialogZIndex.value ?? undefined,
    wrapClassName: modalWrapClass.value,
    wrapStyle: wrapStyle.value,
    // 全屏不能用 100vw：vw 含经典滚动条宽度（Windows），比 wrap 内容宽 → wrap 出横向
    // 滚动条 → clientHeight 少 6px → 100vh 内容纵向溢出，最终弹窗被 antd centered 的
    // inline-block 基线布局顶到视口底部（2026-12-11 报障）。用 100% 贴合 wrap。
    width: isFullscreen.value ? '100%' : props.width,
    // 全屏关闭 centered：否则 .ant-modal-centered 的 ::before + vertical-align:middle
    // 在「modal 高度 >= wrap 高度」时会把 modal 基线溢出到容器底部；全屏改由全局
    // CSS 的 position:absolute; inset:0 铺满 wrap。
    centered: props.alignCenter !== false && !props.top && !isFullscreen.value,
    onCancel: handleClose,
  }
})

// ─── instance 结构（对齐 vue3 getCurrentInstanceModel）──
// 关键：不能用 computed 依赖 renderBodyRefsObject.currentRef —— 该值由 RenderJsx
// 子组件（render/renderHeader/renderFooter 各一个实例）在 mount/updated 时写入，
// 若 computed 依赖它并作为 :instance prop 回流给这些子组件，会形成
// 写 currentRef → computed 失效 → 子组件重渲染 → 再写 → "Maximum recursive updates" 死循环
// （多个 RenderJsx 写入同一 currentRef 槽位时尤其无法收敛）。
// 用稳定对象 + getter 惰性读取，切断响应式回环。
const getCurrentInstanceModel = {
  get renderBodyRefs() {
    return renderBodyRefsObject.currentRef
  },
  renderBodyRefsObject,
  lyFormInstance,
  dialogInstance,
  getRefs: (name?: string) => (name ? renderBodyRefsObject[name] || null : renderBodyRefsObject),
}

const slotComponents = { EsForm, EsTable }

// ─── 底部按钮 ───────────────────────────────────────
const footerBtns = computed(() => props.configBtn || [])

function mapBtnType(type?: string): ButtonType {
  return mapButtonType(type) as ButtonType
}
function mapBtnDanger(type?: string): boolean {
  return mapButtonDanger(type)
}
function mapBtnSize(size?: string): SizeType {
  return mapSize(size, 'small') as SizeType
}

function isDisabled(item: BtnConfig): boolean {
  if (typeof item.disabled === 'function') return item.disabled()
  return !!item.disabled
}

// 透传给 a-button 的额外属性：必须排除所有已显式绑定/自有语义的键，
// 否则会与显式绑定冲突（如 disabled 支持函数形式，原样透传会让 a-button 收到
// Function 触发 "Expected Boolean, got Function" 告警，并覆盖 :disabled 的求值结果）。
const BTN_OWN_KEYS = new Set([
  'icon', 'type', 'size', 'name', 'click', 'loading', 'disabled',
  'permissionValue', 'key', 'direction',
])
function filterOptions(it: BtnConfig): Record<string, unknown> {
  const opt: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(it as Record<string, unknown>)) {
    if (!BTN_OWN_KEYS.has(k)) opt[k] = v
  }
  return opt
}

// footer 按钮 click 签名对齐 vue3：
// 第一参 = renderBodyRefsObject.currentRef（body 组件实例）
// 第二参 = { close, getRefs, dialogInstance }
function handleFooterBtnClick(item: BtnConfig) {
  item.click?.(renderBodyRefsObject.currentRef, {
    close: handleClose,
    getRefs: (name?: string) => (name ? renderBodyRefsObject[name] || null : renderBodyRefsObject),
    dialogInstance,
  })
}

// ─── 透传 attrs ─────────────────────────────────────
const filteredAttrs = computed(() => {
  const ignored = new Set([
    'title', 'width', 'render', 'renderHeader', 'renderFooter',
    'configBtn', 'onClosed', 'isDraggable', 'hiddenFullBtn',
    'isHiddenFooter', 'maxHeight', 'appendTo', 'fullscreen', 'showClose',
    'loading',
    'destroyOnClose', 'modal', 'closeOnClickModal', 'closeOnPressEscape',
    'beforeClose', 'alignCenter', 'top', 'modalClass', 'visible',
    // 底座选择键：由 hostBindings 消费，不能当 DOM 属性落到 a-modal / a-drawer 根节点
    'type', 'direction',
  ])
  const attrs: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(props)) {
    if (!ignored.has(k) && v !== undefined) attrs[k] = v
  }
  return attrs
})

defineExpose({ close: handleClose, closed: handleClose, toggleFullscreen, doClose })
</script>

<style lang="scss" scoped>
.es-dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  user-select: none;
}

.es-dialog-draggable {
  cursor: move;
}

.es-dialog-title-text {
  font-size: 16px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.85);
}

.es-dialog-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.es-dialog-footer {
  display: flex;
  justify-content: flex-end;
}

.dialog_body_layouts {
  overflow-y: auto;
  overflow-x: hidden;
}

/* 全屏：覆盖 modal 的默认定位 */
/* a-modal teleport 到 body，scoped :deep() 无法穿透，需用全局样式 */
</style>

<style lang="scss">
.es-dialog-fullscreen {
  /* 全屏 wrap 自己绝不能出滚动条：经典滚动条（Windows 6px）会吃掉 clientHeight/Width，
     使 100vh/100vw 内容溢出，最终弹窗被顶到视口底部（2026-12-11 报障，headful 必现）。 */
  &.ant-modal-wrap {
    overflow: hidden;
  }
  .ant-modal {
    /* 绝对定位铺满 wrap：脱离 antd centered 的 inline-block 基线布局，
       高度/宽度都用 100%（贴合 wrap 内容盒），而不是 100vh/100vw。 */
    position: absolute;
    top: 0 !important;
    left: 0;
    width: 100% !important;
    max-width: 100% !important;
    height: 100%;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  /* antd 4.x（vc-dialog）在 .ant-modal 与 .ant-modal-content 之间还有一个**无类名的定位 div**
     （panel 容器），默认 height:auto —— 只给 .ant-modal-content 设 height:100% 时，它会按
     这层 auto 高度解析，全屏只剩「头部 + 正文」那点高度，底部一片遮罩（2026-12-11 二次反馈）。
     补齐这层高度链：modal → wrapper → content 全部 flex 填充。 */
  .ant-modal > div {
    height: 100%;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .ant-modal-content {
    height: 100%;
    flex: 1;
    min-height: 0;
    border-radius: 0;
    display: flex;
    flex-direction: column;
  }
  .ant-modal-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
}

/* 抽屉：与弹窗同一套视觉（头部下边线、正文/底部内边距），否则 render/configBtn
   在两种底座下会长得不一样。a-drawer 同样 teleport 到 body，故用全局样式 +
   rootClassName（hostBindings 里下发）做钩子。 */
.es-dialog-drawer {
  .ant-drawer-header {
    border-bottom: 1px solid #eee;
    padding: 10px;
  }

  .ant-drawer-body {
    padding: 10px;
  }

  .ant-drawer-footer {
    border-top: 1px solid #eee;
    padding: 10px;
  }
}
</style>

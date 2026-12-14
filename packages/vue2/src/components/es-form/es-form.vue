<template>
  <el-form ref="formRef" v-bind="formProps" :class="['es-form', { 'es-form--detail': isDetail }]">
    <div class="flex-center">
      <!-- P1-3 第一期：分组容器。layout 为空时 shell 退化成普通 el-row（与历史 DOM 一致） -->
      <form-group-shell
        :layout="formGroupInfo.layout"
        :groups="formGroupInfo.groups"
        :row-layout="rowLayout"
        :resolve-label="groupLabel"
      >
        <template #default="{ group }">
          <el-col
            v-for="(item, index) in group.items"
            v-show="!item.isFold"
            :key="item.prop || index"
            :span="item.span"
          >
            <div v-if="isNestedFormHead(item)" class="es-form__nested-title">
              {{ translateLabel(item) }}
            </div>
            <el-form-item
              v-else
              :label="translateLabel(item)"
              v-bind="initFormItemOptions(item)"
              :prop="item.prop"
              @click.native.stop="noop"
            >
              <template v-if="isDetail && item.formtype">
                <span class="es-form-detail__text">{{ detailText(item) }}</span>
              </template>
              <template v-else-if="item.formtype">
                <render-dom-form
                  :row="item"
                  :render="formInputComponents(item)"
                  :index="Number(index)"
                  :model="resolvedModel"
                />
              </template>
              <template v-else-if="item.render">
                <render-dom-form
                  :row="item"
                  :render="item.render"
                  :index="Number(index)"
                  :model="resolvedModel"
                />
              </template>
            </el-form-item>
          </el-col>
        </template>

        <template #actions>
          <template v-if="!isBtnHidden">
          <render-btn
            v-if="isRenderBtn"
            :row="{ isFold, folded, getBtnColSpan, getRowColsAlgorithm, changeFolded, refsForm: formInstance }"
            :form-model="resolvedModel"
            :form-item-list="formItem"
            :render="renderBtnFn"
          />
          <el-col v-else :span="btnColSpanRow ? 24 : getBtnColSpan">
            <!-- btnColSpanRow=true 时左右分布 -->
            <div
              v-if="btnColSpanRow && effectiveConfigBtn.length"
              class="buttonOperate leftRightBtn"
            >
              <div class="btn-left">
                <el-form-item label-width="0px" class="btn-formItem">
                  <template v-for="(it, inx) in colRightLeftList.colLeftBtn">
                    <el-button
                      v-if="checkPermission(it.permissionValue)"
                      :key="it.key || inx"
                      v-bind="filterOptions(it)"
                      :icon="getCompIcon(it.icon)"
                      :disabled="resolveDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="clickBtn(it)"
                    >
                      {{ it.name }}
                    </el-button>
                  </template>
                </el-form-item>
              </div>
              <div class="btn-right">
                <el-form-item label-width="0px" class="btn-formItem">
                  <template v-for="(it, inx) in colRightLeftList.colRightBtn">
                    <el-button
                      v-if="checkPermission(it.permissionValue)"
                      :key="it.key || inx"
                      v-bind="filterOptions(it)"
                      :icon="getCompIcon(it.icon)"
                      :disabled="resolveDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="clickBtn(it)"
                    >
                      {{ it.name }}
                    </el-button>
                  </template>
                  <el-button
                    v-if="isFold && !formGroupInfo.active"
                    type="text"
                    :icon="folded ? 'el-icon-arrow-down' : 'el-icon-arrow-up'"
                    style="padding-left: 0; border: none"
                    @click="changeFolded"
                  >
                    {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                  </el-button>
                </el-form-item>
              </div>
            </div>
            <!-- btnColSpanRow=false 时单行布局 -->
            <el-form-item
              v-if="!btnColSpanRow && effectiveConfigBtn.length"
              :label="' '"
              :label-width="formProps.labelBtnWidth ? formProps.labelBtnWidth : formProps.labelWidth"
              :class="{ formItemCols: btnColSpanRow ? true : getBtnColSpan === 24 }"
              class="btn-formItem"
            >
              <div
                class="buttonOperate"
                :style="{ 'text-align': getBtnColSpan === 24 ? 'right' : 'left' }"
              >
                <template v-for="(it, inx) in effectiveConfigBtn">
                  <el-button
                    v-if="checkPermission(it.permissionValue)"
                    :key="it.key || inx"
                    v-bind="filterOptions(it)"
                    :icon="getCompIcon(it.icon)"
                    :disabled="resolveDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                    @click="clickBtn(it)"
                  >
                    {{ it.name }}
                  </el-button>
                </template>
                <el-button
                  v-if="isFold && !formGroupInfo.active"
                  type="text"
                  :icon="folded ? 'el-icon-arrow-down' : 'el-icon-arrow-up'"
                  style="padding-left: 0; border: none"
                  @click="changeFolded"
                >
                  {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                </el-button>
              </div>
            </el-form-item>
          </el-col>
          </template>
        </template>
      </form-group-shell>
    </div>
  </el-form>
</template>

<script lang="ts">
/**
 * EsForm —— Vue 2 + Element UI 配置化表单
 *
 * 与 Vue 3 + Element Plus 版本（packages/vue3/.../es-form.vue）的功能等价点：
 *  - 24 栅格自动布局 / 折叠展开
 *  - 14 种内置 formtype
 *  - 远端 dataOptions 加载（apiParams + httpRequest）
 *  - 工具栏按钮（左右分布、权限过滤、内置 query/rest 行为）
 *  - 与 EsTable 联动（通过 inject TABLE_CONTEXT_INJECT_KEY）
 *  - exposed 方法：validate / resetFields / clearValidate / validateField / scrollToField
 *
 * Vue 2 关键差异点：
 *  - 使用 defineComponent + setup() 替代 <script setup>
 *  - 取 formRef 用 templateRefs().formRef（而非 Vue 3 的 ref()）
 *  - 图标改为字符串 class（el-icon-xxx）替代 Element Plus 图标组件
 *  - 工具栏 dropdown 暂未实现自定义查询/自定义表格 → 后续 phase 5 验证后再补
 */

import {
  defineComponent,
  ref,
  computed,
  watch,
  inject,
  getCurrentInstance,
  nextTick,
  h,
  onMounted,
  onBeforeUnmount,
  type PropType,
} from '../../vue-compat'
import { useFormInputs } from '../../composables/use-form-inputs'
import { useFormLayout } from '../../composables/use-form-layout'
import { useFormRequest } from '../../composables/use-form-request'
import { mapSize } from '../../utils/size'
import { wireFormItemA11y } from '@es-plus/core'
import {
  getGlobalConfig,
  resolveComponentConfig,
  resolveFieldOutputProvider,
  mergeLayoutFormProps,
  filterBtnProps,
  TABLE_CONTEXT_INJECT_KEY,
  resolveItemValidateProps,
  resolveFormRules,
  resolveFormLayProps,
  normalizeFormItem,
  resolveButtonSide,
  resolveHttpRequest,
  parsePathSegments,
  getNestedValue,
  looseEqual,
  resolveReactionItem,
  resolveReactionValues,
  collectReactionDependencies,
  checkPermissionValue,
  resolveFormDetailText,
  groupFormItems,
  flattenFormItems,
  isNestedFormHead,
  isNestedFormChild,
  pruneEmptyNestedContainers,
  calculateAutoSpan,
} from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../locale'
import type { FormItemOption, BtnConfig, LayoutFormProps, ModelData, FieldOutputProvider, ConfigFormFieldOut, FormGroupLayout, ResolvedFormGroup } from '@es-plus/core'

// 弃用告警去重：错拼 `isHiden` 每字段只提示一次，避免响应式重算刷屏
const warnedIsHiden = new Set<string>()

/**
 * 内联子组件：渲染 form-input 函数返回的 VNode
 *
 * 与 Vue 3 版本不同，Vue 2 中 render 函数签名为 (createElement, ctx)，
 * 因此这里把传入的 render（已是 useFormInputs 暴露的 (h, model, ctx) 风格）
 * 桥接为 functional 组件。
 */
const RenderDomForm = defineComponent({
  name: 'RenderDomForm',
  functional: true,
  props: {
    row: { type: Object as PropType<FormItemOption>, default: () => ({}) },
    index: { type: Number, default: 0 },
    render: { type: Function, default: undefined },
    model: { type: Object as PropType<ModelData>, default: () => ({}) },
  },
  render(createElement: any, ctx: any) {
    const { row, index, model, render } = ctx.props
    if (typeof render !== 'function') return null
    const safeRow = row || {}
    const renderContent = render(createElement, model || {}, { row: safeRow, index })
    return typeof renderContent === 'string' ? createElement('span', renderContent) : renderContent
  },
})

/**
 * 自定义按钮区渲染（用户传 renderBtn 时使用）
 */
const RenderBtn = defineComponent({
  name: 'RenderBtn',
  functional: true,
  props: {
    row: { type: Object, default: () => ({}) },
    formItemList: { type: Array, default: () => [] },
    formModel: { type: Object, default: () => ({}) },
    render: { type: Function, default: undefined },
  },
  render(createElement: any, ctx: any) {
    const { formItemList, formModel, row, render } = ctx.props
    if (typeof render !== 'function') return null
    const renderContent = render(row, formModel, formItemList, createElement) || ''
    return typeof renderContent === 'string' ? createElement('span', renderContent) : renderContent
  },
})

/**
 * P1-3 第一期：分组容器（Vue 2 版）。
 *
 * 与 Vue 3 版语义一致：`layout` 为空时退化成普通 `el-row`（字段 + 动作区），
 * 配置了容器形态才画 tabs / steps / collapse。分桶规则在 core `groupFormItems` 单源。
 */
const GROUP_NAME_FALLBACK = '__es_ungrouped'
const groupDomName = (key: string): string => key || GROUP_NAME_FALLBACK

const FormGroupShell = defineComponent({
  name: 'FormGroupShell',
  props: {
    layout: { type: Object as PropType<FormGroupLayout | null>, default: null },
    groups: { type: Array as PropType<ResolvedFormGroup<FormItemOption>[]>, default: () => [] },
    rowLayout: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    resolveLabel: {
      type: Function as PropType<(g: { key: string; label?: string; labelKey?: string }) => string>,
      required: true,
    },
  },
  data() {
    return { activeTab: '', collapsedKeys: [] as string[], step: 0 }
  },
  render(this: any, createElement: any) {
    const groups: ResolvedFormGroup<FormItemOption>[] = this.groups || []
    const layout: FormGroupLayout | null = this.layout
    const scoped = this.$scopedSlots && this.$scopedSlots.default
    // 插槽内容为空时 Vue 2 的作用域插槽会返回 undefined，统一归一成数组
    const toVNodes = (v: any): any[] => (Array.isArray(v) ? v : v == null ? [] : [v])
    const body = (g: ResolvedFormGroup<FormItemOption>) => toVNodes(scoped ? scoped({ group: g }) : [])
    // Vue 2.6 起所有 `v-slot` 模板都编译进 $scopedSlots（含具名、无作用域的），
    // 因此 `#actions` 不会出现在 $slots 里 —— 两处都要看。
    const actionsScoped = this.$scopedSlots && this.$scopedSlots.actions
    const actions: any[] = toVNodes(actionsScoped ? actionsScoped() : this.$slots.actions)
    // 注意 el-row 的 gutter/type 是**组件 props**，必须放进 props 而不是 attrs
    const row = (children: any[]) => createElement('el-row', { props: this.rowLayout || {} }, children)
    const label = (g: ResolvedFormGroup<FormItemOption>) => this.resolveLabel(g)

    if (!layout || !groups.length) {
      return row(groups.length ? [...body(groups[0]), ...actions] : [...actions])
    }
    const names = groups.map((g) => groupDomName(g.key))

    if (layout.type === 'tabs') {
      const active = names.indexOf(this.activeTab) >= 0 ? this.activeTab : names[0]
      return createElement('div', { class: 'es-form-groups es-form-groups--tabs' }, [
        createElement(
          'el-tabs',
          {
            props: { value: active },
            on: {
              input: (v: string) => {
                this.activeTab = String(v)
              },
            },
          },
          groups.map((g) =>
            createElement(
              'el-tab-pane',
              { key: groupDomName(g.key), props: { label: label(g), name: groupDomName(g.key) } },
              [row(body(g))]
            )
          )
        ),
        row(actions),
      ])
    }

    if (layout.type === 'collapse') {
      const expanded = names.filter((n) => this.collapsedKeys.indexOf(n) === -1)
      return createElement('div', { class: 'es-form-groups es-form-groups--collapse' }, [
        createElement(
          'el-collapse',
          {
            props: { value: expanded },
            on: {
              input: (v: string | string[]) => {
                const next = Array.isArray(v) ? v : [v]
                this.collapsedKeys = names.filter((n) => next.indexOf(n) === -1)
              },
            },
          },
          groups.map((g) =>
            createElement(
              'el-collapse-item',
              { key: groupDomName(g.key), props: { title: label(g), name: groupDomName(g.key) } },
              [row(body(g))]
            )
          )
        ),
        row(actions),
      ])
    }

    // steps：只渲染当前组，内置上一步/下一步
    const current = Math.min(Math.max(this.step, 0), groups.length - 1)
    const navBtn = (disabled: boolean, text: string, onClick: () => void, primary = false) =>
      createElement(
        'el-button',
        { props: { size: 'small', type: primary ? 'primary' : 'default', disabled }, on: { click: onClick } },
        [text]
      )
    return createElement('div', { class: 'es-form-groups es-form-groups--steps' }, [
        createElement(
        'el-steps',
        { props: { active: current, alignCenter: true }, style: { marginBottom: '16px' } },
        groups.map((g) =>
          createElement('el-step', {
            key: groupDomName(g.key),
            props: { title: label(g), description: g.description },
          })
        )
      ),
      row(body(groups[current])),
      createElement('div', { class: 'es-form-groups__nav', style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '8px' } }, [
        navBtn(
          current <= 0,
          resolveBuiltinText('prev'),
          () => {
            this.step = current - 1
          }
        ),
        navBtn(
          current >= groups.length - 1,
          resolveBuiltinText('next'),
          () => {
            this.step = current + 1
          },
          true
        ),
      ]),
      row(actions),
    ])
  },
})

export default defineComponent({
  name: 'EsForm',
  components: { RenderDomForm, RenderBtn, FormGroupShell },
  props: {
    /** 表单 model 数据 */
    model: { type: Object as PropType<ModelData>, default: () => ({}) },
    /** 表单字段配置 */
    formItemList: { type: Array as PropType<FormItemOption[]>, default: () => [] },
    /** 布局配置 */
    layoutFormProps: { type: Object as PropType<LayoutFormProps>, default: () => ({}) },
    /** 工具栏按钮 */
    configBtn: { type: Array as PropType<BtnConfig[]>, default: () => [] },
    /** 自定义按钮区渲染函数 */
    renderBtn: { type: [Function, Boolean] as PropType<((row: object, model: ModelData, list: FormItemOption[], h: Function) => unknown) | boolean>, default: false },
    /** 是否一行内左右分布按钮 */
    btnColSpanRow: { type: Boolean, default: true },
    /** 校验规则 */
    rules: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /**
     * 表单模式：`edit`（默认）渲染输入控件；`detail` 渲染只读文本。
     * detail 下 label 布局不变，`render` 字段仍走自定义函数，`triggerEvent` 按钮默认不渲染。
     */
    mode: { type: String as PropType<'edit' | 'detail'>, default: 'edit' },
    /** 字段映射注入函数 */
    fieldFieldOutput: { type: [Function, Object] as PropType<FieldOutputProvider>, default: undefined },
  },
  // P0-2b-2：submit/invalid 是 configBtn key='submit' 的 opt-in 校验结果事件（查询/重置仍不外发）
  emits: ['submit', 'invalid'],
  setup(props, ctx) {
    const emit = ctx.emit
    const instance = getCurrentInstance()
    /**
     * Vue 2.7 的 setup(props, ctx) 中 ctx 仅有 attrs/listeners/slots/emit/expose，
     * 并不存在 ctx.refs。模板里 ref="formRef" 拿到的实例只能从组件代理 vm.$refs 上读取。
     * 这里包一层 proxy 访问器，所有需要拿 formRef 的地方统一走 templateRefs.formRef。
     */
    const templateRefs = (): Record<string, unknown> => {
      const proxy = (instance as unknown as { proxy?: Record<string, unknown> } | null)?.proxy
      return ((proxy?.$refs as Record<string, unknown>) || {})
    }

    /**
     * 解析真实的 form data model —— 统一从两个来源回退：
     *
     * 1. `$vnode.data.model` —— 兼容 JSX `<es-form model={data} />`。
     *    背景：@vue/babel-preset-jsx@1.4.0 把 `model` 列为 rootAttribute，所以 JSX
     *    `<es-form model={x} />` 编译产物是 `h(EsForm, { attrs: {...}, model: x })`，
     *    `model` 落在 data 根级而非 attrs。Vue 2 运行时随后调用 transformModel，
     *    期待 v-model 形状 `{ value, callback }`，把 data.attrs.value = data.model.value
     *    写回；但用户传入的是普通数据对象，既无 .value 也无 .callback，结果
     *    props.model 收到默认 `{}`。判定：若值为非空对象且 .callback 不是函数，则视为
     *    用户数据对象。
     *
     * 2. `props.model`（兜底）—— template `:model="x"` 或真正的 v-model 走这里。
     */
    const resolvedModel = computed<ModelData>(() => {
      const proxy = (instance as unknown as { proxy?: { $vnode?: { data?: { model?: unknown } } } } | null)?.proxy
      const rawJsxModel = proxy?.$vnode?.data?.model
      if (
        rawJsxModel &&
        typeof rawJsxModel === 'object' &&
        typeof (rawJsxModel as { callback?: unknown }).callback !== 'function'
      ) {
        return rawJsxModel as ModelData
      }
      return props.model
    })
    // 回落到单例时必须展平 `methods`（configureEsPlus 路径），否则 fieldFieldOutput 恒 undefined
    const $esPlusForm = (inject('$esPlusForm', null) as Record<string, unknown> | null) ?? resolveComponentConfig(getGlobalConfig(), 'EsForm')
    const esPlus = (inject('$EsPlus', null) as Record<string, unknown> | null) ?? getGlobalConfig() ?? {}

    // 实际生效的表单布局配置：全局 EsForm.defaults 打底，实例 layoutFormProps 覆盖。
    // 没配 defaults 时原样返回实例对象引用；useFormLayout 与 resolveFormLayProps 都只读这里。
    const effectiveLayoutFormProps = computed(
      () =>
        mergeLayoutFormProps(
          $esPlusForm?.defaults as Record<string, unknown> | undefined,
          props.layoutFormProps as Record<string, unknown> | undefined
        ) as unknown as LayoutFormProps
    )

    // ─── 权限 / i18n ──
    const checkPermission = (pvalue?: string): boolean =>
      checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)
    const translateLabel = (item: FormItemOption): string => {
      if (item.labelKey && typeof esPlus.t === 'function') {
        return (esPlus.t as (k: string) => string)(item.labelKey)
      }
      return item.label
    }

    // ─── 与 EsTable 联动 ──
    const injectedTableInstant = inject<(() => unknown) | null>(TABLE_CONTEXT_INJECT_KEY, null)
    const getTableInstant = computed(() => {
      if (injectedTableInstant) {
        return typeof injectedTableInstant === 'function'
          ? injectedTableInstant()
          : injectedTableInstant
      }
      const proxy = (instance as unknown as { proxy?: Record<string, unknown> })?.proxy
      const fn = proxy?.getTableInstance
      if (typeof fn === 'function') return (fn as () => unknown)()
      return fn
    })
    const isParentTable = computed(() => {
      const t = getTableInstant.value as Record<string, unknown> | null | undefined
      return !!(t && Object.keys(t).length)
    })

    // ─── 图标处理（Element UI 用 class 字符串） ──
    const getCompIcon = (key?: string): string | undefined => {
      if (!key) return undefined
      // 兼容 Element Plus 图标名（如 'Plus'）→ 'el-icon-plus'
      // 已经是 el-icon-xxx 的直接返回
      if (key.startsWith('el-icon-')) return key
      // PascalCase → kebab-case
      const kebab = key.replace(/([a-z])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').toLowerCase()
      return `el-icon-${kebab}`
    }
    const filterOptions = (it: BtnConfig) => {
      const opt = filterBtnProps(it as unknown as Record<string, unknown>)
      // 把用户传入的 size 经 mapSize 翻译到 Element UI v2 语义；缺省时与表单默认尺寸
      // (mini) 对齐，避免按钮比表单输入大一截。详见 packages/vue2/src/utils/size.ts。
      if (opt.size !== undefined) {
        const mapped = mapSize(opt.size)
        if (mapped !== undefined) opt.size = mapped
      } else {
        opt.size = 'mini'
      }
      return opt
    }
    /** 提交进行中：防重入（重复点击被忽略，提交按钮自动 loading + disabled） */
    const submitting = ref(false)
    const isSubmitBtn = (it: BtnConfig) => it.key === 'submit'
    const resolveDisabled = (it: BtnConfig): boolean => {
      if (isSubmitBtn(it) && submitting.value) return true
      const d = it.disabled
      if (typeof d === 'function') return Boolean((d as () => boolean | undefined)())
      return Boolean(d)
    }
    const resolveBtnLoading = (it: BtnConfig): boolean =>
      Boolean(it.loading) || (isSubmitBtn(it) && submitting.value)

    // ─── refs ──
    const formInstance = ref<Record<string, unknown>>({})
    /**
     * P1-3 第二期：嵌套对象字段摊平（core 单源 `flattenFormItems`）。
     * 摊平后沿用既有扁平管线：容器是一行「只有标题」的项，子字段（绝对 prop）紧随其后；
     * 子字段 span 在容器内部单独计算，不被顶层 auto-span 拉平。
     */
    const flattenRows = (items: FormItemOption[]): FormItemOption[] =>
      flattenFormItems(items || [], calculateAutoSpan) as unknown as FormItemOption[]
    const formItemRowsList = ref<FormItemOption[]>(flattenRows(props.formItemList || []))

    // ─── composables ──
    const { formInputComponents } = useFormInputs()
    // 取值优先级：注入的 $esPlusForm.$httpRequest（更具体）→ core 的全局解析。
    // 此前只读 $esPlusForm.$httpRequest，而 $esPlusForm 默认就是 globalConfig().EsForm，
    // 于是顶层 `httpRequest`（core 权威字段）在 EsForm 里完全不可见 —— 远端下拉会挂起。
    // 回落顺序与「字段级 options.httpRequest 优先于全局」一致，不翻转既有优先级。
    const httpRequestGlobal =
      ($esPlusForm?.$httpRequest as ((p: Record<string, unknown>) => Promise<unknown>) | undefined) ||
      (resolveHttpRequest(getGlobalConfig()) as
        | ((p: Record<string, unknown>) => Promise<unknown>)
        | null) ||
      undefined
    const fieldFieldOutputGlobal = resolveFieldOutputProvider(
      (props.fieldFieldOutput || $esPlusForm?.fieldFieldOutput) as FieldOutputProvider | undefined
    ) as ((defaults: ConfigFormFieldOut) => ConfigFormFieldOut) | undefined
    const { getEveryFormQueryField } = useFormRequest(httpRequestGlobal)

    // ─── formProps （供 el-form 使用） ──
    // 与 vue3 / antdv 同源：`formLayProps` 是正确拼写（生成器与文档都发它），
    // 旧拼写 `fromLayProps` 仅作 fallback。此前这里只读旧拼写，导致任何按推荐写法
    // 传入的 `layoutFormProps.formLayProps`（labelWidth / minFoldRows …）在 vue2 上被**静默丢弃**。
    const formLayoutRef = ref<Record<string, unknown>>(
      resolveFormLayProps(effectiveLayoutFormProps.value as Parameters<typeof resolveFormLayProps>[0])
    )
    /**
     * Element UI v2 的 el-form 在 `labelWidth` 缺省时会让 label 浮动在自然位置，
     * 当外层是 flex/wrap 布局且 label 较长时会被挤到 input 上方（label 与 content 分行），
     * 严重破坏栅格视觉。原 es-eui 的 esForm 对此做了缺省 `labelWidth: 'auto'` 的兜底
     * （详见 es-eui/src/components/es-eui/esForm/src/esForm.vue 的 fromProps 计算属性）。
     *
     * 这里保持同样的兜底策略，确保未显式传 labelWidth 时 label 与 content 同行展示。
     *
     * 默认 size 与原 es-eui 对齐为 `mini`（el-form size=mini 时表单控件高度 ≈ 28px），
     * 同时通过 mapSize 把用户从 Vue 3 / Element Plus 习惯传来的 `large/default/small`
     * 自动转译为 Element UI v2 语义，避免两个版本"同一份配置渲染出明显不同尺寸"。
     */
    const formProps = computed<Record<string, unknown>>(() => {
      const userLayout = formLayoutRef.value || {}
      const merged: Record<string, unknown> = {
        size: 'mini',
        ...userLayout,
        model: resolvedModel.value,
        // 全局 EsForm.rules 作为 form 级规则兜底，组件 props.rules 按字段名优先
        rules: resolveFormRules($esPlusForm?.rules, props.rules),
        validateOnRuleChange: false,
      }
      const mapped = mapSize(merged.size)
      if (mapped !== undefined) merged.size = mapped
      // Element UI v2 的 `label-width` 是 **String** 类型；传 number 时不会像
      // Element Plus / antdv 那样自动补 `px`（三端产物应当等价）。这里显式归一，
      // 让 `labelWidth: 110` 与 `'110px'` 在 vue2 上也得到同一个宽度。
      if (typeof merged.labelWidth === 'number' && Number.isFinite(merged.labelWidth)) {
        merged.labelWidth = `${merged.labelWidth}px`
      }
      if (merged.labelWidth === undefined || merged.labelWidth === '' || merged.labelWidth === null) {
        merged.labelWidth = 'auto'
      }
      return merged
    })

    // ─── 远端选项加载（仅对未加载过的字段执行） ──
    const loadedApiProps = ref<Set<string>>(new Set<string>())

    watch(
      () => props.formItemList,
      async (val) => {
        const list = flattenRows(Array.isArray(val) ? val : [])
        const needLoadList = list.filter(
          (it) => it && it.isInitRun !== false && !loadedApiProps.value.has(it.prop)
        )
        if (!needLoadList.length) {
          formItemRowsList.value = list
            .map((it) => {
              if (!it) return null
              const existing = formItemRowsList.value.find((old) => old && old.prop === it.prop)
              return existing?.dataOptions?.length ? { ...it, dataOptions: existing.dataOptions } : it
            })
            .filter((it): it is FormItemOption => !!it)
          return
        }
        // 真会发请求的子集（与 core getEveryFormQueryField 内部的过滤条件保持一致）——
        // 只有这些字段才存在「请求失败」这回事。
        const needFetchList = needLoadList.filter((it) => it && it.apiParams && it.apiParams.url)

        // 取数失败不该走渲染错误通道：async watcher 回调里逃出去的 reject 会被 Vue 的
        // 错误处理冒泡到 errorCaptured，被外层错误边界接住后把整页替换掉。
        // （当前 core 的 getEveryFormQueryField 自带兜底 catch，所以这条通道暂时打不通；
        //  这里显式接住是为了不让它取决于 core 内部实现，且给下面的降级一个落点。）
        let rows: Awaited<ReturnType<typeof getEveryFormQueryField>> = []
        let loadThrew = false
        try {
          rows = await getEveryFormQueryField(needFetchList, fieldFieldOutputGlobal)
        } catch (e) {
          loadThrew = true
          if (process.env.NODE_ENV !== 'production') {
            console.warn('[es-plus] EsForm 远端字段选项加载失败，已降级为无选项：', e)
          }
        }

        // 「已加载」只记真正拿到结果的字段。此前无条件标记 needLoadList，于是一次失败
        // 就把这些字段永久钉成空选项：core 会把异常 catch 掉并返回 []，于是既无报错也不会重试。
        const returnedProps = new Set(rows.map((r) => r && r.prop))
        const missingProps: string[] = []
        for (const it of needLoadList) {
          if (!it) continue
          if (needFetchList.indexOf(it) !== -1 && !returnedProps.has(it.prop)) {
            missingProps.push(it.prop)
            continue
          }
          loadedApiProps.value.add(it.prop)
        }
        if (!loadThrew && missingProps.length && process.env.NODE_ENV !== 'production') {
          console.warn(
            `[es-plus] EsForm 以下字段的远端选项未取到数据（保持未加载，下次 formItemList 变化时重试）：${missingProps.join(', ')}`
          )
        }

        formItemRowsList.value = list
          .map((it) => {
            if (!it) return null
            const fromApi = rows.find((r) => r && r.prop === it.prop)
            const existing = formItemRowsList.value.find((old) => old && old.prop === it.prop)
            if (fromApi) {
              return {
                ...it,
                dataOptions: fromApi.listData as Array<{ label: string; value: unknown }>,
              }
            }
            if (existing?.dataOptions?.length) return { ...it, dataOptions: existing.dataOptions }
            return it
          })
          .filter((it): it is FormItemOption => !!it)
      },
      { immediate: true, deep: true }
    )

    // ─── 可见 + auto-span 计算 ──
    const formItemListFilter = computed(() => {
      const list = formItemRowsList.value || []
      const visible = list
        .map((it) => {
          if (!it) return null
          // AI-07 字段联动（显示派生）：overlay 必须**先于** normalizeFormItem 合并 —— normalize
          // 才把顶层 disabled 合进 attrs.disabled（FORM_ITEM_SHORTCUT_KEYS），后设的 disabled 到不了控件。
          // 必填文案由 label 派生（JSON 里没有 message 的位置，裸布尔会退化成英文兜底消息）。
          const withReactions = it.reactions ? resolveReactionItem(it, resolvedModel.value) : it
          return { ...normalizeFormItem(withReactions), dataOptions: withReactions.dataOptions || [] }
        })
        .filter((it): it is FormItemOption & { dataOptions: Array<{ label: string; value: unknown }> } => {
          if (!it) return false
          // 字段级 permissionValue 与 isHidden 同层过滤：无权限的字段整体不渲染（声明了门但宿主没配 permission() 时按 fail-closed 拒绝）。
          if (!checkPermission(it.permissionValue)) return false
          // 字段名兼容：原 es-eui 用 `isHiden`（少一个 d，原始拼写错误），
          // 后续规范化为 `isHidden`。两者都接受，原始拼写优先（保持旧文档案例可直接运行）。
          const legacyHide = (it as unknown as { isHiden?: unknown }).isHiden
          const fixedHide = it.isHidden
          if (typeof legacyHide === 'function' && !warnedIsHiden.has(it.prop)) {
            warnedIsHiden.add(it.prop)
            console.warn(
              `[@es-plus/vue2] 字段「${it.prop}」使用了拼写错误的 \`isHiden\`（少一个 d）。` +
                '该兼容写法仅 Vue 2 支持，vue3 / adapter-antdv 会静默忽略。请统一改用 `isHidden`。'
            )
          }
          const hideFn = typeof legacyHide === 'function'
            ? (legacyHide as (m: ModelData, item: FormItemOption, props: Record<string, unknown>) => boolean)
            : typeof fixedHide === 'function'
              ? fixedHide
              : null
          if (hideFn) {
            return !hideFn(resolvedModel.value, it, formProps.value)
          }
          return true
        })

      // 摊平早于过滤：子字段全被过滤掉的容器标题行在这里一并丢弃
      const pruned = pruneEmptyNestedContainers(visible)
      // 标题行（整行）与子字段（span 已由容器内部算好）不参与顶层的 auto-span
      const spanSource = pruned.filter((it) => !isNestedFormHead(it) && !isNestedFormChild(it))
      const itemsWithoutSpan = spanSource.filter((it) => !it.span)
      const autoCount = itemsWithoutSpan.length
      let autoSpan = 6
      if (autoCount > 0) {
        const fixedTotal = spanSource.reduce((sum, it) => sum + (it.span || 0), 0)
        const remaining = 24 - (fixedTotal % 24 || (fixedTotal ? 24 : 0))
        if (fixedTotal === 0) {
          if (autoCount === 1) autoSpan = 24
          else if (autoCount === 2) autoSpan = 12
          else if (autoCount === 3) autoSpan = 8
          else autoSpan = 6
        } else {
          autoSpan = remaining >= autoCount ? Math.floor(remaining / autoCount) : 6
          if (autoSpan > 12) autoSpan = 12
          if (autoSpan < 4) autoSpan = 6
        }
      }
      return pruned.map((it) => ({ ...it, span: it.span || autoSpan }))
    })

    // ─── AI-07 字段联动：值回写（Vue 2 反应式写入）──
    /**
     * Vue 2 专用：把 value 写到 model 的 path，**保证反应式**。
     *
     * `setNestedValue`（core）就地赋值、自述不触发 Vue 反应式；Vue 2 又检测不到**属性新增**
     * —— 目标键缺省（未初始化字段）时若不 `$set`，控件视图不更新。故末段赋值与每个新建的
     * 中间容器都经 `instance.proxy.$set`。此函数**不入 core**（`$set` 是 Vue 2 独有）。
     */
    const setReactiveModelValue = (target: ModelData, path: string, value: unknown): void => {
      const segs = parsePathSegments(path)
      if (!segs.length) return
      const $set = (instance as unknown as { proxy?: { $set?: (o: object, k: string, v: unknown) => void } } | null)
        ?.proxy?.$set
      const setKey = (o: Record<string, unknown>, k: string, v: unknown) => {
        if ($set) $set(o, k, v)
        else o[k] = v
      }
      let cur = target as unknown as Record<string, unknown>
      for (let i = 0; i < segs.length - 1; i++) {
        const key = segs[i]
        const next = cur[key]
        if (next && typeof next === 'object') {
          cur = next as Record<string, unknown>
        } else {
          const created: Record<string, unknown> = {}
          setKey(cur, key, created)
          cur = created
        }
      }
      setKey(cur, segs[segs.length - 1], value)
    }

    // watch source 是**依赖值的拼接串**（原始值，非数组）—— Vue 的 hasChanged 对原始值按值
    // 比较，故只在依赖真变时触发，无关字段编辑不重算、不覆盖用户手改。仅在结果与当前值不同
    // 才写 → 重算得同值 → 收敛终止。
    const reactionDepsKey = computed(() =>
      collectReactionDependencies(formItemRowsList.value)
        .map((p) => JSON.stringify(getNestedValue(resolvedModel.value, p)))
        .join('|')
    )
    // 防御性震荡上限：仅"变更时写"通常已收敛（写后重算得同值 → 不再写）；这里给一个硬上限，
    // 兜住理论上可能互相翻转的规则对（超限 warn-once 后停）。8 远超任何合法级联深度。
    const MAX_REACTION_PASSES = 8
    let warnedReactionCycle = false
    watch(reactionDepsKey, () => {
      for (let pass = 0; pass < MAX_REACTION_PASSES; pass++) {
        let wrote = false
        for (const w of resolveReactionValues(formItemRowsList.value, resolvedModel.value)) {
          if (!looseEqual(getNestedValue(resolvedModel.value, w.prop), w.value)) {
            setReactiveModelValue(resolvedModel.value, w.prop, w.value)
            wrote = true
          }
        }
        if (!wrote) return
      }
      if (!warnedReactionCycle) {
        warnedReactionCycle = true
        console.warn(
          `[es-plus] reactions 值回写在 ${MAX_REACTION_PASSES} 遍内未收敛，可能存在互相翻转的规则，已停止。`
        )
      }
    })

    const layoutResult = useFormLayout({
      get layoutFormProps() {
        return effectiveLayoutFormProps.value
      },
      get formItemList() {
        return formItemListFilter.value
      },
    } as never)

    const {
      folded,
      isBtnHidden,
      rowLayout,
      formLayout,
      getRowColsAlgorithm,
      isFold,
      getBtnColSpan,
      formItem,
      changeFolded,
    } = layoutResult

    watch(
      formLayout,
      (val: Record<string, unknown>) => {
        formLayoutRef.value = val
      },
      { immediate: true }
    )

    // P1-3 第一期：分组容器。分桶在 core 单源；分组生效时关闭折叠（折叠按整表行数，
    // 跨组会藏字段，折叠按钮同步隐藏）。
    const formGroupInfo = computed(() => {
      const layoutCfg = effectiveLayoutFormProps.value.layout as FormGroupLayout | undefined
      const result = groupFormItems(formItem.value as unknown as { group?: string }[], layoutCfg)
      if (!result.active) {
        return {
          active: false,
          layout: null as FormGroupLayout | null,
          groups: result.groups as unknown as ResolvedFormGroup<FormItemOption>[],
        }
      }
      return {
        active: true,
        layout: layoutCfg as FormGroupLayout,
        groups: result.groups.map((g) => ({
          ...g,
          items: (g.items as unknown as FormItemOption[]).map((it) => ({ ...it, isFold: undefined })),
        })) as unknown as ResolvedFormGroup<FormItemOption>[],
      }
    })

    /** 分组标题：labelKey 走宿主 `t`，未分组桶回落内置文案「其他」，其余回落 key。 */
    const groupLabel = (g: { key: string; label?: string; labelKey?: string }): string => {
      const t = (esPlus && esPlus.t) as ((k: string) => string) | undefined
      if (g.labelKey && typeof t === 'function') return t(g.labelKey)
      return g.label || g.key || resolveBuiltinText('other')
    }

    // ─── 按钮分组（左右） ──
    /**
     * 详情模式下的生效按钮：`triggerEvent` 按钮（查询/重置等取数动作）在只读表单里没有意义，
     * 默认不渲染；其余显式按钮（关闭/返回/打印…）照常。编辑模式原样返回。
     */
    const effectiveConfigBtn = computed(() =>
      props.mode === 'detail'
        ? (props.configBtn || []).filter((it) => !it.triggerEvent)
        : props.configBtn || []
    )
    const isDetail = computed(() => props.mode === 'detail')
    const detailText = (item: FormItemOption): string => resolveFormDetailText(item, resolvedModel.value)

    const colRightLeftList = computed(() => ({
      colRightBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'right'),
      colLeftBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'left'),
    }))

    const isRenderBtn = computed(() => typeof props.renderBtn === 'function')

    // 供模板绑定：把 Function | boolean 的 renderBtn 收敛为函数或 undefined。
    // 不要在模板里写 `renderBtn as Function` —— Vue2 模板表达式由 babel 解析，
    // TS 断言会导致 vite build 失败（tsc 不查模板故 typecheck 反而漏过）。
    const renderBtnFn = computed(() =>
      typeof props.renderBtn === 'function' ? props.renderBtn : undefined,
    )

    // ─── 按钮点击逻辑 ──
    const handleBtnClick = (it: BtnConfig) => {
      const formRef = (templateRefs().formRef as unknown) as Record<string, unknown> | null
      const httpFn = (getTableInstant.value as { httpRequestInstance?: (p: unknown) => void } | null)?.httpRequestInstance
      it.click?.(resolvedModel.value, formRef as unknown, httpFn)
    }

    const queryTableRequest = (model: ModelData, formRef: { resetFields?: () => void } | null, key?: string) => {
      const t = getTableInstant.value as {
        httpRequestInstance?: (p: unknown, o?: { keepPage?: boolean }) => Promise<unknown> | void
      } | null
      if (key === 'query') {
        if (isParentTable.value) {
          // 查询=新搜索，始终回到第 1 页（即使表级配置了 refetchKeepPage）
          // 失败已由 es-table 内部 emit('request-error') 暴露，这里吞掉 rejection 防 unhandled（对齐 vue3）
          t?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
        }
      } else if (key === 'rest' && formRef) {
        formRef.resetFields?.()
        if (isParentTable.value) {
          t?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
        }
      }
    }

    /**
     * 提交按钮（configBtn[].key === 'submit'）的 **opt-in** 管道（对齐 vue3/antdv）：
     * 校验通过 → emit('submit', { model }) → 若配了 click 再调用；校验失败 → emit('invalid', { errors })。
     * 提交进行中再次点击被忽略（按钮同时 loading + disabled）。
     */
    const clickBtn = async (it: BtnConfig) => {
      const formRef = (templateRefs().formRef as unknown) as {
        resetFields?: () => void
        validate?: () => Promise<unknown>
      } | null
      if (it.triggerEvent && ['query', 'rest'].includes(it.key || '')) {
        queryTableRequest(resolvedModel.value, formRef, it.key)
      } else if (it.key === 'submit') {
        if (submitting.value) return
        submitting.value = true
        try {
          if (formRef?.validate) await formRef.validate()
          emit('submit', { model: resolvedModel.value })
          const httpFn = (getTableInstant.value as { httpRequestInstance?: (p: unknown) => void } | null)?.httpRequestInstance
          it.click?.(resolvedModel.value, formRef as unknown, httpFn)
        } catch (errors) {
          emit('invalid', { errors })
        } finally {
          submitting.value = false
        }
      } else {
        if (it.key === 'rest' && formRef) {
          formRef.resetFields?.()
        }
        const httpFn = (getTableInstant.value as { httpRequestInstance?: (p: unknown) => void } | null)?.httpRequestInstance
        it.click?.(resolvedModel.value, formRef as unknown, httpFn)
      }
    }

    const initFormItemOptions = (item: FormItemOption) => {
      // required / rules 快捷字段只在 formItemOptions 未提供该键时才注入 ——
      // formItemOptions 是透传给 el-form-item 的低层逃生舱，优先级更高
      const opts: Record<string, unknown> = {
        ...((item.formItemOptions as Record<string, unknown> | undefined) || {}),
        ...resolveItemValidateProps(item)
      }
      if (isParentTable.value) {
        const { style, ...rest } = opts
        return { style: { marginBottom: '10px', ...((style as Record<string, unknown>) || {}) }, ...rest }
      }
      return opts
    }

    // ─── 暴露给外部的方法 ──
    const getFormRef = () => templateRefs().formRef as unknown as {
      validate: (cb?: (valid: boolean) => void) => Promise<boolean>
      resetFields: () => void
      clearValidate: (props?: string | string[]) => void
      validateField: (props: string | string[], cb?: (msg: string) => void) => void
    }

    /**
     * 把「错误文案」与控件的 aria 关联起来（D29）。
     *
     * 实测：校验失败后 input 的 `aria-describedby` / `aria-invalid` 都是 null，
     * 错误节点连 id 都没有 —— 读屏用户听不到错误文案。Element UI 同样不建这条关联。
     * 逻辑在 core 的 `wireFormItemA11y`（三端同一份），这里只传本端选择器。
     */
    const a11yRoot = () => (instance?.proxy?.$el as HTMLElement | null | undefined) ?? null
    const syncA11y = () => {
      nextTick(() => {
        wireFormItemA11y(a11yRoot(), {
          itemSelector: '.el-form-item',
          errorSelector: '.el-form-item__error',
          errorClassName: 'is-error',
          idPrefix: 'es-form-err',
        })
      })
    }

    let a11yObserver: MutationObserver | null = null
    onMounted(() => {
      syncA11y()
      const root = a11yRoot()
      if (!root || typeof MutationObserver === 'undefined') return
      a11yObserver = new MutationObserver(() => syncA11y())
      a11yObserver.observe(root, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true })
    })
    onBeforeUnmount(() => {
      a11yObserver?.disconnect()
      a11yObserver = null
    })

    const validate = (): Promise<boolean> => {
      const ref = getFormRef()
      // 无表单实例：与 vue3/antdv 的 getFormRef()?.validate()（await undefined）一致——放行
      if (!ref) return Promise.resolve(true)
      // Element UI el-form.validate 接受 callback；这里对齐 vue3(el-form)/antdv(a-form)
      // 原生 validate() 的 Promise 语义：校验通过 resolve(true)，不通过则 reject。
      // EsCrudPage 的提交流程只靠 await validate() 抛错来中止（返回值被忽略），
      // 若此处像旧实现那样 resolve(false)，非法的新增/编辑表单会被静默提交并关闭弹窗
      // （三端里唯独 vue2 绕过校验）。reject 才能与另两端一致地拦截非法提交。
      let settled = false
      const settle = (fn: () => void) => {
        if (settled) return
        settled = true
        syncA11y()
        fn()
      }
      return new Promise<boolean>((resolve, reject) => {
        try {
          const maybePromise = (ref as unknown as { validate: (cb: (valid: boolean) => void) => void | Promise<boolean> }).validate((valid: boolean) => {
            if (valid) settle(() => resolve(true))
            else settle(() => reject(new Error('EsForm validation failed')))
          })
          if (maybePromise && typeof (maybePromise as Promise<boolean>).then === 'function') {
            ;(maybePromise as Promise<boolean>)
              .then(() => settle(() => resolve(true)))
              .catch((e) => settle(() => reject(e)))
          }
        } catch (e) {
          settle(() => reject(e))
        }
      })
    }
    const resetFields = () => {
      const r = getFormRef()?.resetFields()
      syncA11y()
      return r
    }
    const clearValidate = (p?: string | string[]) => {
      const r = getFormRef()?.clearValidate(p)
      syncA11y()
      return r
    }

    // element-ui 的 validateField 是**纯 callback 式**（返回 undefined），而 vue3(Element Plus) /
    // antdv(Ant Design Vue) 的同名方法返回 Promise：通过 resolve(true)，不通过 reject。
    // 此前本端直接透传，导致 `await form.validateField('name')` 在 vue2 立刻返回、
    // 完全不等待校验 —— 三端里唯独 vue2 无法用 await 拦截字段级校验。
    // 这里把 callback 桥接成 Promise，语义与 validate() 保持同一套（见上方 validate 注释）。
    const validateField = (p: string | string[]): Promise<boolean> => {
      const ref = getFormRef()
      // 无表单实例：与 validate() 一致，放行
      if (!ref) return Promise.resolve(true)

      // element-ui 在「未匹配到任何字段」时只 console.warn 后 return，**不会调用 callback**。
      // 若直接包 Promise 会永不 settle（调用方 await 永久挂起），故先自行判定并在无匹配时放行。
      const propsList = Array.isArray(p) ? p : [p]
      const form = ref as unknown as { fields?: Array<{ prop?: string }> }
      const hasMatchedField = Array.isArray(form?.fields)
        ? form.fields.some((f) => f && f.prop !== undefined && propsList.includes(f.prop))
        : true
      if (!hasMatchedField) return Promise.resolve(true)

      return new Promise<boolean>((resolve, reject) => {
        try {
          ;(ref as unknown as {
            validateField: (
              props: string | string[],
              cb: (message?: string, invalidFields?: unknown) => void,
            ) => void
          }).validateField(p, (message?: string, invalidFields?: unknown) => {
            // element-ui 回调约定：校验通过时 message 为 ''（无规则时为 undefined），
            // 不通过时为错误文案。对齐 EP/ADV 的 reject 语义。
            if (message) reject(invalidFields ?? new Error(message))
            else resolve(true)
          })
        } catch (e) {
          reject(e)
        }
      })
    }
    // element-ui 2.15.14 的 el-form 没有原生 scrollToField；这里对齐 vue3/antdv 的 API，
    // 通过 el-form 内部维护的 fields 数组找到对应 el-form-item 实例后滚动到视口居中。
    const scrollToField = (prop: string) => {
      const form = getFormRef() as unknown as {
        fields?: Array<{ prop?: string; $el?: HTMLElement }>
      } | null
      const field = form?.fields?.find((f) => f && f.prop === prop)
      field?.$el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    }

    const formItmeRequestInstance = async (propsList: string[]) => {
      const list = formItemListFilter.value
      const targetItems = list.filter((it) => it && propsList.includes(it.prop))
      if (!targetItems.length) return
      const rows = await getEveryFormQueryField(targetItems, fieldFieldOutputGlobal)
      // Vue 2 无法拦截数组下标赋值（this.arr[i] = x 不触发依赖），必须整体替换数组引用。
      // 原实现 `formItemRowsList.value[itemIndex] = {...}` 使 formItemListFilter 这个
      // computed 不失效 —— 远端字段 dataOptions 重载后视图不刷新（Select 仍是旧选项）。
      const nextRows = formItemRowsList.value.slice()
      rows.forEach((apiOption) => {
        if (!apiOption) return
        const itemIndex = nextRows.findIndex((it) => it && it.prop === apiOption.prop)
        if (itemIndex !== -1) {
          nextRows[itemIndex] = {
            ...nextRows[itemIndex],
            dataOptions: apiOption.listData as Array<{ label: string; value: unknown }>,
          }
        }
      })
      formItemRowsList.value = nextRows
    }

    /**
     * 加固 Element UI el-form 的 label-width 拆卸逻辑，消除
     * `[ElementForm]unpected width` 报错。
     *
     * 背景：es-form 默认 labelWidth: 'auto'。auto 模式下 el-form-item 在 mounted
     * 时按「label 实测宽度」调用 elForm.registerLabelWidth——但当 form-item 处于
     * 隐藏容器（如 el-tabs 里非激活、display:none 的 tab-pane）时实测宽度为 0，
     * EUI 会跳过注册；而 beforeDestroy 仍无条件 deregisterLabelWidth(computedWidth)，
     * 于是在 potentialLabelWidthArr 里 indexOf 得到 -1，getLabelWidthIndex 抛错。
     *
     * 该错误发生在销毁阶段、被全局 errorHandler 捕获，不影响关闭功能，纯属噪音。
     * 这里包裹本 el-form 实例的 deregisterLabelWidth：仅当宽度确实在数组里才调用原
     * 实现，否则静默跳过。只影响本组件持有的 el-form 实例，行为安全且局部。
     */
    const hardenLabelWidthTeardown = (elForm: Record<string, unknown> | null) => {
      if (!elForm) return
      const orig = elForm.deregisterLabelWidth
      if (typeof orig !== 'function' || (elForm as Record<string, unknown>).__esDeregHardened)
        return
      ;(elForm as Record<string, unknown>).__esDeregHardened = true
      ;(elForm as Record<string, unknown>).deregisterLabelWidth = function (val: unknown) {
        const arr = (elForm as { potentialLabelWidthArr?: unknown[] }).potentialLabelWidthArr
        if (!Array.isArray(arr) || arr.indexOf(val) === -1) return
        return (orig as (v: unknown) => unknown).call(elForm, val)
      }
    }

    nextTick(() => {
      formInstance.value = templateRefs().formRef as unknown as Record<string, unknown>
      hardenLabelWidthTeardown(formInstance.value)
      const proxy = (instance as unknown as { proxy?: Record<string, unknown> })?.proxy
      const bodyFormFn = proxy?.bodyFormInstance as ((inst: Record<string, unknown>) => void) | undefined
      bodyFormFn?.(formInstance.value)
    })

    // 暴露给 ref 拿到的 expose（Vue 2 + composition-api 用 expose；Vue 2.7 setupContext 也支持）
    if (typeof (ctx as unknown as { expose?: (e: Record<string, unknown>) => void }).expose === 'function') {
      ;(ctx as unknown as { expose: (e: Record<string, unknown>) => void }).expose({
        formItmeRequestInstance,
        getFormRef,
        validate,
        resetFields,
        clearValidate,
        validateField,
        scrollToField,
        /** D29：手动触发一次 aria 关联（宿主自行渲染错误节点后可用）。 */
        syncA11y,
      })
    }

    return {
      // 模板使用
      formProps,
      rowLayout,
      formItem,
      formGroupInfo,
      groupLabel,
      isBtnHidden,
      isFold,
      folded,
      getBtnColSpan,
      isRenderBtn,
      renderBtnFn,
      effectiveConfigBtn,
      isDetail,
      isNestedFormHead,
      detailText,
      colRightLeftList,
      formInputComponents,
      formInstance,
      // 注意：不要在 setup return 中暴露与 props 同名的 key（configBtn / model /
      // btnColSpanRow / renderBtn）——Vue 2 已自动把 props 挂到 vm 实例，
      // 重复暴露会在 @vue/composition-api 下触发 "already declared as a prop" 警告。
      // 模板中的 :model 引用 resolvedModel（用于解析 v-model 兼容），其它 props 直接使用名称。
      resolvedModel,
      getRowColsAlgorithm,
      changeFolded,
      // 方法
      checkPermission,
      translateLabel,
      getCompIcon,
      filterOptions,
      resolveDisabled,
      resolveBtnLoading,
      handleBtnClick,
      clickBtn,
      initFormItemOptions,
      noop: () => {},
      // expose 公开方法（供 $refs.<esForm>.validate() 直接调用，不经过 ctx.expose）
      formItmeRequestInstance,
      getFormRef,
      validate,
      resetFields,
      clearValidate,
      validateField,
      scrollToField,
      resolveBuiltinText,
    }
  },
})
</script>

<style lang="scss" scoped>
.es-form {
  // 详情模式：值以文本呈现，行高与输入控件对齐，长文本换行而不撑破栅格
  &--detail {
    ::v-deep(.el-form-item) {
      margin-bottom: 12px;
    }
  }

  .es-form-detail__text {
    display: inline-block;
    width: 100%;
    min-height: 32px;
    line-height: 32px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  /**
   * 修复 Element UI v2 的栅格布局错乱问题。
   *
   * 默认的 el-row 是 float 布局，子 el-col 高度不一致时会出现「卡进上一列尾部留白」
   * 的换行错乱。我们在 use-form-layout 中默认给 el-row 加了 type="flex"，
   * 但 Element UI 的 .el-row--flex 没有自带 flex-wrap，需要这里补上。
   *
   * 这个写法只影响 .es-form 内部的 el-row，不污染外部的栅格布局。
   */
  ::v-deep(.el-row--flex) {
    flex-wrap: wrap;
  }
  ::v-deep(.el-form-item) {
    margin-bottom: 18px;
  }
  ::v-deep(.el-form-item__label) {
    font-weight: 500;
  }
  // P1-3 第二期：嵌套对象字段的标题行（容器自身不渲染输入控件）
  .es-form__nested-title {
    margin: 4px 0 16px;
    padding-left: 8px;
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
    color: #303133;
    border-left: 3px solid #409eff;
  }
  .buttonOperate {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .leftRightBtn {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    .btn-left,
    .btn-right {
      display: flex;
      align-items: center;
    }
  }
  .btn-formItem {
    margin-bottom: 0;
  }
  .formItemCols {
    width: 100%;
  }
}
</style>

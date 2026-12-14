<!--
  ADV 适配器：EsForm 动态表单组件（对齐 @es-plus/vue3 API）

  Ant Design Vue 版，与 vue3 结构对齐：
  - a-form / a-form-item / a-row / a-col / a-button / a-space / a-dropdown
  - 表单字段用 name 做校验字段标识（EP 用 prop）
  - 标签宽度通过 labelCol 控制
  - btnColSpanRow 左右分栏 / 单行两种按钮布局
  - setOptions 下拉（自定义查询/自定义表格/重置刷新）
  - 查询/重置由 EsForm 内部 triggerEvent 联动表格（单次请求），不 emit confirm/reset
-->
<template>
  <a-form :ref="setFormRef" v-bind="formProps" :class="['es-form', { 'es-form--detail': isDetail }]">
    <!-- P1-3 第一期：分组容器。layout 为空时 shell 退化成普通 a-row（与历史 DOM 一致） -->
    <FormGroupShell
      :layout="formGroupInfo.layout"
      :groups="formGroupInfo.groups"
      :row-layout="rowLayout"
      :resolve-label="groupLabel"
    >
      <template #default="{ group }">
        <a-col
          v-for="(item, index) in group.items"
          :key="item.prop || index"
          :span="item.span"
          :class="{ 'es-col--foldable': item?.isFold !== undefined, 'is-folded': item?.isFold && folded }"
        >
          <div v-if="isNestedFormHead(item)" class="es-form__nested-title">
            {{ translateLabel(item) }}
          </div>
          <a-form-item
            v-else
            :name="toAdvNamePath(item.prop)"
            :label="translateLabel(item)"
            :labelCol="labelColStyle"
            :wrapperCol="wrapperColStyle"
            v-bind="initFormItemOptions(item)"
            @click.stop="() => {}"
          >
            <template v-if="isDetail && item.formtype">
              <span class="es-form-detail__text">{{ detailText(item) }}</span>
            </template>
            <template v-else-if="item.formtype">
              <RenderDomForm :row="item" :render="formInputRenderer(item)" :index="Number(index)" :model="model" />
            </template>
            <template v-else>
              <RenderDomForm :row="item" :render="item.render" :index="Number(index)" :model="model" />
            </template>
          </a-form-item>
        </a-col>
      </template>

      <template #actions>
        <!-- 按钮区域 -->
        <template v-if="!isBtnHidden">
        <template v-if="isRenderBtn">
          <RenderBtn
            :row="{ isFold: isFold, folded, getBtnColSpan, getRowColsAlgorithm, changeFolded, refsForm: formRef }"
            :form-model="model"
            :form-item-list="formItem"
            :render="(renderBtn as Function)"
          />
        </template>
        <a-col v-else :span="btnColSpanRow ? 24 : getBtnColSpan">
          <!-- btnColSpanRow：左右分栏布局 -->
          <div v-if="btnColSpanRow && effectiveConfigBtn.length" class="buttonOperate leftRightBtn">
            <div class="btn-left">
              <a-form-item :labelCol="{ style: { width: '0px' } }" class="btn-formItem">
                <a-space :size="8" wrap>
                  <template v-for="(it, inx) in colRightLeftList.colLeftBtn" :key="it.key || inx">
                    <a-button
                      v-if="checkPermission(it.permissionValue)"
                      v-bind="filterOptions(it)"
                      :type="mapBtnType(it.type)"
                      :danger="mapBtnDanger(it.type)"
                      :size="mapBtnSize(it.size)"
                      :disabled="resolveBtnDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="() => clickBtn(it)"
                    >
                      <template #icon v-if="it.icon">
                        <component :is="getAdvIconComponent(it.icon)" />
                      </template>
                      {{ it.name }}
                    </a-button>
                  </template>
                </a-space>
              </a-form-item>
            </div>
            <div class="btn-right">
              <a-form-item :labelCol="{ style: { width: '0px' } }" class="btn-formItem">
                <a-space :size="8" wrap>
                  <template v-for="(it, inx) in colRightLeftList.colRightBtn" :key="it.key || inx">
                    <a-button
                      v-if="checkPermission(it.permissionValue)"
                      v-bind="filterOptions(it)"
                      :type="mapBtnType(it.type)"
                      :danger="mapBtnDanger(it.type)"
                      :size="mapBtnSize(it.size)"
                      :disabled="resolveBtnDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="() => clickBtn(it)"
                    >
                      <template #icon v-if="it.icon">
                        <component :is="getAdvIconComponent(it.icon)" />
                      </template>
                      {{ it.name }}
                    </a-button>
                  </template>
                  <!-- 折叠按钮 -->
                  <a-button
                    v-if="isFold && !formGroupInfo.active"
                    type="link"
                    @click="changeFolded"
                  >
                    {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                    <DownOutlined v-if="folded" />
                    <UpOutlined v-else />
                  </a-button>
                  <!-- setOptions 下拉 -->
                  <a-dropdown v-if="getSetOptionsStatus" placement="bottomLeft">
                    <a-button type="link">
                      <template #icon><component :is="getAdvIconComponent('Tools')" /></template>
                    </a-button>
                    <template #overlay>
                      <a-menu @click="handleSetOptionsClick">
                        <a-menu-item key="customerForm">自定义查询</a-menu-item>
                        <a-menu-item key="tableItem">自定义表格</a-menu-item>
                        <a-menu-item key="refresh">重置(刷新)</a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </a-space>
              </a-form-item>
            </div>
          </div>
          <!-- 非 btnColSpanRow：单行按钮布局 -->
          <a-form-item
            v-else-if="effectiveConfigBtn.length"
            :label="' '"
            :labelCol="{ style: { width: labelBtnWidth || 'auto' } }"
            :class="{ formItemCols: getBtnColSpan === 24 }"
            class="btn-formItem"
          >
            <div class="buttonOperate" :style="{ textAlign: getBtnColSpan === 24 ? 'right' : 'left' }">
              <a-space :size="8" wrap>
                <template v-for="(it, inx) in effectiveConfigBtn" :key="it.key || inx">
                  <a-button
                    v-if="checkPermission(it.permissionValue)"
                    v-bind="filterOptions(it)"
                    :type="mapBtnType(it.type)"
                    :danger="mapBtnDanger(it.type)"
                    :size="mapBtnSize(it.size)"
                    :disabled="resolveBtnDisabled(it)"
                    :loading="resolveBtnLoading(it)"
                    @click="() => clickBtn(it)"
                  >
                    <template #icon v-if="it.icon">
                      <component :is="getAdvIconComponent(it.icon)" />
                    </template>
                    {{ it.name }}
                  </a-button>
                </template>
                <a-button
                  v-if="isFold && !formGroupInfo.active"
                  type="link"
                  @click="changeFolded"
                >
                  {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                  <DownOutlined v-if="folded" />
                  <UpOutlined v-else />
                </a-button>
                <a-dropdown v-if="getSetOptionsStatus" placement="bottomLeft">
                  <a-button type="link">
                    <template #icon><component :is="getAdvIconComponent('Tools')" /></template>
                  </a-button>
                  <template #overlay>
                    <a-menu @click="handleSetOptionsClick">
                      <a-menu-item key="customerForm">自定义查询</a-menu-item>
                      <a-menu-item key="tableItem">自定义表格</a-menu-item>
                      <a-menu-item key="refresh">重置(刷新)</a-menu-item>
                    </a-menu>
                  </template>
                </a-dropdown>
              </a-space>
            </div>
            </a-form-item>
          </a-col>
        </template>
      </template>
    </FormGroupShell>
  </a-form>
</template>

<script lang="ts">
export default { name: 'EsForm' }
</script>

<script setup lang="ts">
import { ref, computed, watch, inject, getCurrentInstance, nextTick, h, defineComponent, onMounted, onBeforeUnmount, type PropType } from 'vue'
import type { VNode } from 'vue'
// 本地导入并按模板标签命名（AForm↔<a-form> 等），使模板解析为直接组件引用而非全局 resolveComponent。
// 对齐 @es-plus/vue3（其 EsForm 直接 import ElForm/ElFormItem…），确保在 useDialog 命令式渲染的
// 脱离子树（appContext 为 null，全局注册不可见）中仍能正常解析。Input 供脚本内 h(Input) 使用。
import {
  Form as AForm,
  FormItem as AFormItem,
  Row as ARow,
  Col as ACol,
  Button as AButton,
  Space as ASpace,
  Dropdown as ADropdown,
  Menu as AMenu,
  MenuItem as AMenuItem,
  Input,
  Tabs as ATabs,
  TabPane as ATabPane,
  Collapse as ACollapse,
  CollapsePanel as ACollapsePanel,
  Steps as ASteps,
  Step as AStep,
} from 'ant-design-vue'
import { DownOutlined, UpOutlined } from '@ant-design/icons-vue'
import { getGlobalConfig } from '../../../config'
import { useFormInputs } from '../../../composables/use-form-inputs'
import { useFormLayout } from '../../../composables/use-form-layout'
import { useFormRequest } from '../../../composables/use-form-request'
import {
  resolveFormLayProps,
  resolveComponentConfig,
  filterBtnProps,
  TABLE_CONTEXT_INJECT_KEY,
  resolveItemValidateProps,
  resolveFormRules,
  normalizeFormItem,
  parsePathSegments,
  resolveButtonSide,
  resolveHttpRequest,
  resolveFieldOutputProvider,
  mergeLayoutFormProps,
  resolveReactionItem,
  resolveReactionValues,
  collectReactionDependencies,
  setNestedValue,
  looseEqual,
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
import { resolveBuiltinText } from '../../../locale'
import { mapButtonType, mapButtonDanger, mapSize, getNestedValue, isObject } from '../../../utils/shared'
import type { ButtonType } from 'ant-design-vue/es/button/buttonTypes'
import type { SizeType } from 'ant-design-vue/es/config-provider/context'
import { getAdvIconComponent } from '../../../utils/icon'
import useDialog from '../../es-dialog/src/use-dialog'
import EsTable from '../../es-table'
import type { FormItemOption, BtnConfig, LayoutFormProps, FormGroupLayout } from '../../../types'
import { wireFormItemA11y } from '@es-plus/core'
import type { FieldOutputProvider, ResolvedFormGroup } from '@es-plus/core'
import { provideAntLocale } from '../../../use-ant-locale'

// D9：把 UI 库 locale 注入给子树的 ADV 控件（等价于 a-config-provider，但不改 DOM）。
// 此前 es-form **完全没有**注入点 —— ADV 的默认 locale 是 en_US，所以中文宿主里
// 日期面板 / 上传列表 / 下拉「无数据」全是英文，且没有地方能改。
// 宿主优先（`localeData` / `antLocale` / `elLocale`），见 use-ant-locale.ts。
provideAntLocale()

const emit = defineEmits<{
  /** configBtn 中 key='submit' 的按钮校验通过后派发（含当前 model） */
  submit: [payload: { model: Record<string, unknown> }]
  /** 上述提交按钮校验未通过时派发（不派发 submit，也不调用按钮 click） */
  invalid: [payload: { errors: unknown }]
}>()

// ─── Props（对齐 vue3，无 formProps prop）─────────────
const props = withDefaults(
  defineProps<{
    model: Record<string, unknown>
    formItemList: FormItemOption[]
    layoutFormProps?: LayoutFormProps
    configBtn?: BtnConfig[]
    renderBtn?: Function | boolean
    btnColSpanRow?: boolean
    rules?: Record<string, unknown>
    fieldFieldOutput?: FieldOutputProvider
    /**
     * 表单模式：`edit`（默认）渲染输入控件；`detail` 渲染只读文本。
     *
     * detail 下控件换成文本（`dataOptions` 翻译、日期格式化、空值占位），label 布局不变；
     * `render` 字段仍走自定义函数；`triggerEvent` 按钮（查询/重置等取数动作）默认不渲染。
     */
    mode?: 'edit' | 'detail'
  }>(),
  {
    model: () => ({}),
    formItemList: () => [],
    layoutFormProps: () => ({}),
    configBtn: () => [],
    renderBtn: false,
    btnColSpanRow: true,
    rules: () => ({}),
    mode: 'edit',
  },
)

const instance = getCurrentInstance()
const $esPlusForm = inject<Record<string, unknown> | null>('$esPlusForm', null) ?? resolveComponentConfig(getGlobalConfig(), 'EsForm')

// 实际生效的表单布局配置：全局 EsForm.defaults 打底，实例 layoutFormProps 覆盖。
// 没配 defaults 时原样返回实例对象引用；useFormLayout 与 resolveFormLayProps 都只读这里。
const effectiveLayoutFormProps = computed(
  () =>
    mergeLayoutFormProps(
      $esPlusForm?.defaults as Record<string, unknown> | undefined,
      props.layoutFormProps as Record<string, unknown> | undefined
    ) as unknown as LayoutFormProps
)
const esPlus = inject<Record<string, unknown> | null>('$EsPlus', null) ?? getGlobalConfig() ?? {}

// ─── 权限 ───────────────────────────────────────────
const checkPermission = (pvalue?: string): boolean =>
  checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)

// ─── 国际化 ─────────────────────────────────────────
const translateLabel = (item: FormItemOption): string => {
  if (item.labelKey && typeof esPlus.t === 'function') {
    return (esPlus.t as (k: string) => string)(item.labelKey)
  }
  return item.label
}

// ─── 嵌套 name path ─────────────────────────────────
/** ADV 的 NamePath：字符串或路径数组（对齐 ant-design-vue/es/form/interface NamePath） */
type AdvNamePath = string | number | (string | number)[]

/**
 * 把 es-plus 的 `prop` 转成 ADV 的 name path。
 *
 * ADV 的 `getNamePath = toArray` 不拆分 `'user.name'`，会整串当成单个键去读
 * `model['user.name']`（undefined），导致嵌套字段「能输入、校验必错」；
 * 转成 `['user', 'name']` 后 ADV 才按嵌套路径读值，与渲染层
 * `getNestedValue`/`setNestedValue` 的绑定语义一致（对齐 vue3/EP 原生 `prop="user.name"`）。
 */
const toAdvNamePath = (prop: string): AdvNamePath => {
  if (typeof prop !== 'string') return prop
  // 用 core 单源分词器，同时支持点号与方括号：'a[0].b' → ['a','0','b']。
  // 只认 '.' 会把 'a[0].b' 切成 ['a[0]','b']，ADV 读 model['a[0]'] → undefined（校验必错）。
  const segments = parsePathSegments(prop)
  return segments.length > 1 ? segments : prop
}

/** 同上，批量版本：供暴露的 validateField / clearValidate 使用，保持 `'user.name'` 入参可用 */
const toAdvNamePathList = (names: string | string[]): AdvNamePath | AdvNamePath[] =>
  Array.isArray(names) ? names.map((n) => toAdvNamePath(n)) : toAdvNamePath(names)

/**
 * 把 form 级 rules 里带点的扁平键展开成嵌套对象。
 *
 * ADV 的 form-item 用 namePath 逐层查 rules（FormItem.js `getPropByPath`），
 * 因此数组 name path `['user','name']` 要求 rules 形如 `{ user: { name: [...] } }`；
 * 而 es-plus 对外契约（与 vue3/EP 一致）是扁平键 `'user.name'`。
 * 这里在绑定给 `<a-form>` 前做形状转换，对外契约不变，同时保证嵌套 form 级规则继续生效。
 *
 * 极端冲突（同时存在 `'a'` 与 `'a.b'` 两个规则键）无嵌套结构可同时承载，后写入者覆盖，
 * 属于既有语义盲区，不在本次修复范围。
 */
function nestDottedRuleKeys(rules: Record<string, unknown>): Record<string, unknown> {
  const nested: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(rules)) {
    const parts = parsePathSegments(key)
    if (parts.length === 1) {
      nested[key] = value
      continue
    }
    let node = nested
    let conflict = false
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i]
      // 'a' 与 'a.b' 同时存在时，扁平规则数组与嵌套对象无法共存（数组会被覆盖成 {}）。
      // 保留先写入的扁平规则并告警，避免静默丢失规则。
      if (node[seg] !== undefined && !isObject(node[seg])) {
        console.warn(
          `[es-plus] form 级规则键冲突：'${key}' 与扁平键 '${parts.slice(0, i + 1).join('.')}' 无法共存，已跳过 '${key}'`
        )
        conflict = true
        break
      }
      if (!isObject(node[seg])) node[seg] = {}
      node = node[seg] as Record<string, unknown>
    }
    if (conflict) continue
    const leaf = parts[parts.length - 1]
    if (node[leaf] !== undefined && !isObject(node[leaf]) && !Array.isArray(node[leaf])) {
      console.warn(`[es-plus] form 级规则键冲突：'${key}' 覆盖了已存在的同名扁平规则`)
    }
    node[leaf] = value
  }
  return nested
}

// ─── 与 Table 的耦合（inject + ctx 双路径，对齐 vue3）──
const injectedTableInstant = inject<(() => any) | null>(TABLE_CONTEXT_INJECT_KEY, null)
const getTableInstant = computed(() => {
  if (injectedTableInstant) {
    return typeof injectedTableInstant === 'function' ? injectedTableInstant() : injectedTableInstant
  }
  const ctx = (instance as any)?.ctx as Record<string, any>
  return typeof ctx?.getTableInstance === 'function' ? ctx?.getTableInstance() : ctx?.getTableInstance
})

const isParentTable = computed(() => {
  return !!(getTableInstant.value && Object.keys(getTableInstant.value).length)
})

// ─── 图标 / 按钮选项（对齐 vue3）─────────────────────
const filterOptions = (it: BtnConfig) => {
  // 剥离编排字段（尤其 click 函数）；icon 由模板显式绑定
  const opt = filterBtnProps(it as Record<string, unknown>)
  if (!opt.size) opt.size = 'small'
  return opt
}

const isSubmitBtn = (it: BtnConfig) => it.key === 'submit'
const resolveBtnDisabled = (it: BtnConfig): boolean => {
  if (isSubmitBtn(it) && submitting.value) return true
  return typeof it.disabled === 'function' ? it.disabled() || false : it.disabled || false
}
const resolveBtnLoading = (it: BtnConfig): boolean =>
  Boolean(it.loading) || (isSubmitBtn(it) && submitting.value)

// 'danger' 属于 ADV 的 LegacyButtonType，type 槽不接受（danger 需独立布尔 prop 承载）；
// type='primary' + :danger 布尔 = 实心红，对齐 vue3/EP 的 danger 视觉。
function mapBtnType(type?: string): ButtonType {
  return mapButtonType(type) as ButtonType
}
function mapBtnDanger(type?: string): boolean {
  return mapButtonDanger(type)
}

function mapBtnSize(size?: string): SizeType {
  return mapSize(size || (formLayout.value.size as string) || 'small', 'small') as SizeType
}

// ─── Refs ───────────────────────────────────────────
const formRef = ref<unknown>(null)
/** 提交进行中：防重入（重复点击被忽略，提交按钮自动 loading + disabled） */
const submitting = ref(false)
const formInstance = ref<Record<string, unknown>>({})

/**
 * P1-3 第二期：嵌套对象字段摊平（core 单源 `flattenFormItems`）。
 * 摊平后沿用既有扁平管线：容器是一行「只有标题」的项，子字段（绝对 prop）紧随其后；
 * 子字段 span 在容器内部单独计算，不被顶层 auto-span 拉平。
 */
const flattenRows = (items: FormItemOption[]): FormItemOption[] =>
  flattenFormItems(items || [], (s) =>
    calculateAutoSpan(s as unknown as Parameters<typeof calculateAutoSpan>[0])
  ) as unknown as FormItemOption[]
const formItemRowsList = ref<FormItemOption[]>(flattenRows(props.formItemList))

const setFormRef = (el: unknown) => {
  if (el) formRef.value = el
}

// ─── Composables ────────────────────────────────────
const { formInputComponents } = useFormInputs()

// 取值优先级：注入的 $esPlusForm.$httpRequest（更具体）→ core 的全局解析（见下）。
// 与 vue3 / vue2 同源修复：$esPlusForm 默认就是 globalConfig().EsForm，
// 于是顶层 `httpRequest`（core 权威字段，config.ts 错误提示推荐的写法）此前 EsForm 看不到，
// 按文档配置的应用里远端下拉会整体挂起。回落顺序不翻转既有优先级。
const httpRequestGlobal =
  ($esPlusForm?.$httpRequest as ((params: Record<string, unknown>) => Promise<unknown>) | undefined) ||
  resolveHttpRequest(getGlobalConfig()) ||
  undefined
const fieldFieldOutputGlobal = resolveFieldOutputProvider(
  (props.fieldFieldOutput || $esPlusForm?.fieldFieldOutput) as FieldOutputProvider | undefined
)
const { getEveryFormQueryField } = useFormRequest(httpRequestGlobal)

function formInputRenderer(item: FormItemOption) {
  return formInputComponents(item)
}

// ─── 表单 Props（对齐 vue3：内联 model/rules）────────
const formLayoutRef = ref<Record<string, unknown>>(resolveFormLayProps(effectiveLayoutFormProps.value) as Record<string, unknown>)

const formProps = computed<Record<string, any>>(() => ({
  size: 'small' as const,
  ...formLayoutRef.value,
  model: props.model,
  // 全局 EsForm.rules 作为 form 级规则兜底，组件 props.rules 按字段名优先；
  // 带点的键（'user.name'）展开为嵌套对象，以匹配数组 name path（见 nestDottedRuleKeys）
  rules: nestDottedRuleKeys(resolveFormRules($esPlusForm?.rules, props.rules)),
  validateOnRuleChange: false,
}))

const labelColStyle = computed(() => {
  // 未配置 labelWidth 时，标签宽度取内容自适应（flex: 0 0 auto），对齐 @es-plus/vue3。
  // vue3 用 Element Plus，el-form 无 label-width 即为标签内容宽度；此前 antdv 硬编码 100px 固定标签，
  // 在弹窗窄列（span=8 ≈ 1/3）下会挤占输入框，导致表单项无法自动分配宽度。
  const w = (formLayoutRef.value.labelWidth as string | number) || (formLayout.value.labelWidth as string | number)
  if (w === undefined || w === null || w === '') return { flex: '0 0 auto' }
  const width = typeof w === 'number' ? `${w}px` : String(w)
  return { flex: `0 0 ${width}` }
})

const wrapperColStyle = computed(() => {
  return { flex: 'auto' }
})

// ─── 远程选项加载（缓存已加载 prop，对齐 vue3）────────
const loadedApiProps = ref<Set<string>>(new Set())

/**
 * P1-3 第二期：嵌套对象字段要求 model 上存在容器对象。
 *
 * ADV 的 `a-form-item` 名字路径解析是 **strict** 的（`getPropByPath`）：model 里没有
 * 中间对象时，每次渲染都会 `console.error('please transfer a valid name path...')`；
 * Element Plus / Element UI 都容忍缺路径，只有 ADV 会刷屏。这里按需补一个空对象，
 * 与 core `setNestedValue` 写入时「按需创建中间容器」的语义一致。
 */
watch(
  () => [props.model, props.formItemList],
  () => {
    for (const it of formItemRowsList.value) {
      if (!isNestedFormHead(it)) continue
      const prop = typeof it.prop === 'string' ? it.prop : ''
      if (!prop) continue
      if (!isObject(getNestedValue(props.model, prop))) setNestedValue(props.model, prop, {})
    }
  },
  { immediate: true }
)

watch(
  () => props.formItemList,
  async (val) => {
    const list = flattenRows(Array.isArray(val) ? val : [])
    const needLoadList = list.filter((it) => it && it.isInitRun !== false && !loadedApiProps.value.has(it.prop))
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
    // callWithAsyncErrorHandling 冒泡到 errorCaptured，被外层错误边界接住后把整页替换掉。
    // （当前 core 的 getEveryFormQueryField 自带兜底 catch，所以这条通道暂时打不通；
    //  这里显式接住是为了不让它取决于 core 内部实现，且给下面的降级一个落点。）
    let rows: Awaited<ReturnType<typeof getEveryFormQueryField>> = []
    let loadThrew = false
    try {
      rows = await getEveryFormQueryField(needFetchList, fieldFieldOutputGlobal)
    } catch (e) {
      loadThrew = true
      if (import.meta.env.DEV) {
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
    if (!loadThrew && missingProps.length && import.meta.env.DEV) {
      console.warn(
        `[es-plus] EsForm 以下字段的远端选项未取到数据（保持未加载，下次 formItemList 变化时重试）：${missingProps.join(', ')}`
      )
    }

    formItemRowsList.value = list
      .map((it) => {
        if (!it) return null
        const resultApiOption = rows.find((item) => item && item.prop === it.prop)
        const existing = formItemRowsList.value.find((old) => old && old.prop === it.prop)
        if (resultApiOption) return { ...it, dataOptions: resultApiOption.listData }
        if (existing?.dataOptions?.length) return { ...it, dataOptions: existing.dataOptions }
        return it
      })
      .filter((it): it is FormItemOption => !!it)
  },
  { immediate: true, deep: true },
)

// ─── 字段过滤与自动 span（对齐 vue3）─────────────────
const formItemListFilter = computed(() => {
  const list = formItemRowsList.value || []
  const visible = list
    .map((it) => {
      if (!it) return null
      // AI-07 字段联动（显示派生）：overlay 必须**先于** normalizeFormItem 合并 —— normalize
      // 才把顶层 disabled 合进 attrs.disabled（FORM_ITEM_SHORTCUT_KEYS），后设的 disabled 到不了控件。
      // 必填文案由 label 派生（JSON 里没有 message 的位置，裸布尔会退化成英文兜底消息）。
      const withReactions = it.reactions ? resolveReactionItem(it, props.model) : it
      return { ...normalizeFormItem(withReactions), dataOptions: withReactions.dataOptions || [] }
    })
    .filter((it): it is (FormItemOption & { dataOptions: Array<{ label: string; value: unknown }> }) => {
      if (!it) return false
      // 字段级 permissionValue 与 isHidden 同层过滤：无权限的字段整体不渲染（声明了门但宿主没配 permission() 时按 fail-closed 拒绝）。
      if (!checkPermission(it.permissionValue)) return false
      if (it.isHidden && typeof it.isHidden === 'function') {
        return !it.isHidden(props.model, it, formProps.value)
      }
      return true
    })

  // 自动 span 算法此前在本文件内联重写了一遍，与 @es-plus/core 的 calculateAutoSpan
  // 逐行等价（vue2 也曾各自内联）。改回调用 core，使三端共用同一套布局数学。
  // 双重断言：本文件的 FormItemOption 来自 `../../../types`（本包自有的类型声明），
  // 与 @es-plus/core 的 FormItemOption 并非同一名义类型，直接传参会被 TS 拒绝。
  // 二者结构一致（本包类型本就应转出 core 的契约，见 types/index.ts），此处只需跨过名义差异。
  // P1-3 第二期：标题行（整行）与子字段（span 已由容器内部算好）不参与顶层 auto-span。
  // 摊平早于过滤：子字段全被过滤掉的容器标题行在这里一并丢弃。
  const pruned = pruneEmptyNestedContainers(visible)
  const spanSource = pruned.filter((it) => !isNestedFormHead(it) && !isNestedFormChild(it))
  const autoSpan = calculateAutoSpan(spanSource as unknown as Parameters<typeof calculateAutoSpan>[0])
  return pruned.map((it) => ({ ...it, span: it.span || autoSpan })) as (FormItemOption & { span: number; dataOptions: Array<{ label: string; value: unknown }> })[]
})

// AI-07 字段联动（值回写）：watch source 是**依赖值的拼接串**（原始值，非数组）——
// Vue 的 hasChanged 对原始值按值比较，故只在依赖真变时触发，无关字段编辑不重算、
// 不覆盖用户手改。仅在结果与当前值不同才写 → 重算得同值 → 收敛终止。
const reactionDepsKey = computed(() =>
  collectReactionDependencies(formItemRowsList.value)
    .map((p) => JSON.stringify(getNestedValue(props.model, p)))
    .join('|')
)
// 防御性震荡上限：仅"变更时写"通常已收敛（写后重算得同值 → 不再写）；这里给一个硬上限，
// 兜住理论上可能互相翻转的规则对（超限 warn-once 后停）。8 远超任何合法级联深度。
const MAX_REACTION_PASSES = 8
let warnedReactionCycle = false
watch(reactionDepsKey, () => {
  for (let pass = 0; pass < MAX_REACTION_PASSES; pass++) {
    let wrote = false
    for (const w of resolveReactionValues(formItemRowsList.value, props.model)) {
      if (!looseEqual(getNestedValue(props.model, w.prop), w.value)) {
        setNestedValue(props.model, w.prop, w.value)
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

// ─── 布局（对齐 vue3 签名）──────────────────────────
const {
  folded,
  isBtnHidden,
  rowLayout,
  formLayout,
  getSetOptionsStatus,
  getRowColsAlgorithm,
  isFold,
  getBtnColSpan,
  formItem,
  changeFolded,
} = useFormLayout({
  get layoutFormProps() {
    return effectiveLayoutFormProps.value
  },
  get formItemList() {
    return formItemListFilter.value
  },
})

watch(
  formLayout,
  (val) => {
    formLayoutRef.value = val
  },
  { immediate: true },
)

// P1-3 第一期：分组容器（分桶在 core 单源；分组生效时关闭折叠）
const formGroupInfo = computed(() => {
  const layoutCfg = effectiveLayoutFormProps.value.layout as FormGroupLayout | undefined
  const result = groupFormItems(formItem.value, layoutCfg)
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
      items: g.items.map((it) => ({ ...it, isFold: undefined })),
    })) as unknown as ResolvedFormGroup<FormItemOption>[],
  }
})

/** 分组标题：labelKey 走宿主 `t`，未分组桶回落内置文案「其他」，其余回落 key。 */
const groupLabel = (g: { key: string; label?: string; labelKey?: string }): string => {
  if (g.labelKey && typeof esPlus.t === 'function') {
    return (esPlus.t as (k: string) => string)(g.labelKey)
  }
  return g.label || g.key || resolveBuiltinText('other')
}

const labelBtnWidth = computed(() => (formLayout.value.labelBtnWidth as string) || 'auto')

// ─── 按钮分流（委托 core 的唯一实现，三端一致）────────────
// 此前三端各自内联 `direction === 'right' || !direction`，只认 direction ——
// 配置里声明的 position/code 被静默丢弃，表单工具栏按钮永远渲到右侧。
/**
 * 详情模式下的生效按钮：`triggerEvent` 按钮（查询/重置等取数动作）在只读表单里没有意义，
 * 默认不渲染；其余显式按钮（关闭/返回/打印…）照常。编辑模式原样返回。
 */
const effectiveConfigBtn = computed(() =>
  props.mode === 'detail' ? (props.configBtn || []).filter((it) => !it.triggerEvent) : props.configBtn || [],
)

const colRightLeftList = computed(() => ({
  colRightBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'right'),
  colLeftBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'left'),
}))

const isDetail = computed(() => props.mode === 'detail')
const detailText = (item: FormItemOption): string => resolveFormDetailText(item, props.model)

const isRenderBtn = computed(() => typeof props.renderBtn === 'function')

// ─── 按钮点击（对齐 vue3 clickBtn / queryTableRequest）──
/**
 * 提交按钮（configBtn[].key === 'submit'）的 **opt-in** 管道（对齐 vue3）：
 * 校验通过 → emit('submit', { model }) → 若配了 click 再调用；校验失败 → emit('invalid', { errors })。
 * 提交进行中再次点击被忽略（按钮同时 loading + disabled）。
 */
const clickBtn = async (it: BtnConfig) => {
  if (it.triggerEvent && ['query', 'rest'].includes(it.key || '')) {
    queryTableRequest(props.model, formRef.value as any, it.key)
  } else if (it.key === 'submit') {
    if (submitting.value) return
    submitting.value = true
    try {
      const f = formRef.value as { validate?: () => Promise<unknown> } | null
      if (f?.validate) await f.validate()
      emit('submit', { model: props.model })
      it.click?.(props.model, formRef.value, getTableInstant.value?.httpRequestInstance)
    } catch (errors) {
      emit('invalid', { errors })
    } finally {
      submitting.value = false
    }
  } else {
    if (it.key === 'rest' && formRef.value) {
      ;(formRef.value as any).resetFields()
    }
    it.click?.(props.model, formRef.value, getTableInstant.value?.httpRequestInstance)
  }
}

const queryTableRequest = async (
  model: Record<string, unknown>,
  formRef: { resetFields: () => void; validate: () => Promise<boolean> } | null,
  key?: string,
) => {
  if (key === 'query') {
    if (isParentTable.value) {
      // 查询=新搜索，始终回到第 1 页（即使表级配置了 refetchKeepPage）（对齐 vue3）
      // 失败已由 es-table 内部 emit('request-error') 暴露，这里吞掉 rejection 防 unhandled
      getTableInstant.value?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
    }
  } else if (key === 'rest' && formRef) {
    formRef.resetFields()
    if (isParentTable.value) {
      getTableInstant.value?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
    }
  }
}

// ─── isParentTable 时注入 marginBottom（对齐 vue3）────
const initFormItemOptions = (item: FormItemOption) => {
  // required / rules 快捷字段只在 formItemOptions 未提供该键时才注入 ——
  // formItemOptions 是透传给 a-form-item 的低层逃生舱，优先级更高
  const opts: Record<string, unknown> = {
    ...((item.formItemOptions as Record<string, unknown> | undefined) || {}),
    ...resolveItemValidateProps(item)
  }
  if (isParentTable.value) {
    const { style, ...rest } = opts
    return { style: { marginBottom: '10px', ...(style as Record<string, unknown>) }, ...rest }
  }
  return opts
}

// ─── setOptions 下拉（自定义查询/自定义表格/重置刷新）──
const createDialogInstance = (() =>
  (instance as any)?.ctx?.dialogInstance ? (instance as any).ctx.dialogInstance() : useDialog)()
const customerForm = createDialogInstance()
const customerTable = createDialogInstance()

const handleRefresh = () => {
  // 「重置(刷新)」= 重置表单字段 + 刷新表格，复用 queryTableRequest 的 'rest' 分支
  queryTableRequest(props.model, formRef.value as any, 'rest')
}

const getFormRowsFun = () => {
  return {
    data: formItemRowsList.value.map((it) => ({
      ...it,
      label: it.label,
      prop: it.prop,
      isHidden: !!it.isHidden,
      width: it.width,
    })),
    columns: [
      { type: 'selection', width: 50 },
      { label: '名称(列)', key: 'label' },
      { label: '属性(Key)', key: 'prop' },
      {
        label: '列宽',
        width: 180,
        render: (_text: unknown, row: Record<string, unknown>) => {
          return h('div', [
            h(Input, {
              size: 'small',
              maxlength: 3,
              value: row.width as any,
              'onUpdate:value': (val: unknown) => {
                row.width = val
              },
            }, {
              addonBefore: () => '宽度',
              addonAfter: () => 'px',
            }),
          ])
        },
      },
    ],
  }
}

const getCustomerTableInfo = () => {
  return {
    dataSource: [],
    columns: [
      { type: 'selection', width: 50 },
      { label: '名称(列)', key: 'label' },
      { label: '属性(Key)', key: 'tableProp' },
      {
        label: '列宽',
        width: 180,
        render: (_text: unknown, row: Record<string, unknown>) => {
          return h('div', [
            h(Input, {
              size: 'small',
              maxlength: 3,
              value: row.width as any,
              'onUpdate:value': (val: unknown) => {
                row.width = val
              },
            }, {
              addonBefore: () => '宽度',
              addonAfter: () => 'px',
            }),
          ])
        },
      },
    ],
  }
}

const handleCustomerForm = () => {
  const formRows = getFormRowsFun()
  customerForm({
    title: '自定义查询',
    width: '800px',
    isDraggable: true,
    render: () =>
      h(EsTable, {
        dataSource: formRows.data,
        columns: formRows.columns as any,
        options: {
          multiSelect: true,
          expand: false,
          snIndex: false,
          loading: false,
          border: true,
          size: 'small',
        },
        pagination: {
          pageSize: 10,
          current: 1,
          total: formRows.data?.length || 0,
        },
      }),
    configBtn: [
      {
        name: resolveBuiltinText('cancel'),
        icon: 'Close',
        click: (_instance: unknown, { close }: { close: () => void }) => close(),
      },
      {
        name: resolveBuiltinText('confirm'),
        type: 'primary',
        icon: 'Check',
        click: (_instance: unknown, { close }: { close: () => void }) => close(),
      },
    ],
  })
}

const handleTableItemOption = () => {
  const formRows = getCustomerTableInfo()
  customerTable({
    title: '自定义表格',
    width: '800px',
    render: () =>
      h(EsTable, {
        dataSource: formRows.dataSource,
        columns: formRows.columns as any,
      }),
  })
}

// a-menu 的 MenuClickEventHandler 传入 MenuInfo（key 为 string | number）；
// 用宽于 MenuInfo 的结构类型接住，避免 TS2322。
const handleSetOptionsClick = ({ key }: { key: string | number }) => {
  if (key === 'customerForm') handleCustomerForm()
  else if (key === 'tableItem') handleTableItemOption()
  else if (key === 'refresh') handleRefresh()
}

// ─── 生命周期：上报 bodyFormInstance 给父 table（对齐 vue3）──
nextTick(() => {
  formInstance.value = formRef.value as Record<string, unknown>
  ;((instance as any)?.ctx as Record<string, any>)?.bodyFormInstance?.(formInstance.value)
})

// ─── 子组件定义 ─────────────────────────────────────
const RenderBtn = defineComponent({
  name: 'RenderBtn',
  props: {
    row: Object,
    formItemList: Array,
    formModel: Object,
    render: Function,
  },
  setup(props) {
    return () => {
      const { formItemList, formModel, row } = props
      const renderContent = props.render?.(row, formModel, formItemList, h) || ''
      return typeof renderContent === 'string' ? h('span', renderContent) : renderContent
    }
  },
})

const RenderDomForm = defineComponent({
  name: 'RenderDomForm',
  props: {
    row: Object,
    index: Number,
    datakey: String,
    render: Function,
    model: Object,
  },
  setup(props) {
    return (): VNode | string => {
      const { row, index, model } = props
      const renderContent = props.render?.(h, model, { row, index }) || ''
      return typeof renderContent === 'string' ? (h('span', renderContent) as unknown as VNode) : (renderContent as VNode)
    }
  },
})

/**
 * P1-3 第一期：分组容器（antdv 版）。
 *
 * 与 vue3 版语义一致：`layout` 为空时退化成普通 `a-row`（字段 + 动作区），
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
  setup(props, { slots }) {
    const activeTab = ref('')
    const collapsedKeys = ref<string[]>([])
    const step = ref(0)

    const body = (g: ResolvedFormGroup<FormItemOption>) => slots.default?.({ group: g }) ?? []
    const actions = () => slots.actions?.() ?? []
    const row = (children: () => unknown) => h(ARow, props.rowLayout, children)

    return (): unknown => {
      const groups = props.groups || []
      const layout = props.layout
      if (!layout || !groups.length) {
        return row(() => (groups.length ? [body(groups[0]), actions()] : actions()))
      }
      const names = groups.map((g) => groupDomName(g.key))

      if (layout.type === 'tabs') {
        const active = names.includes(activeTab.value) ? activeTab.value : names[0]
        return [
          h(
            ATabs,
            {
              class: 'es-form-groups es-form-groups--tabs',
              activeKey: active,
              'onUpdate:activeKey': (v: string | number) => {
                activeTab.value = String(v)
              },
            },
            () =>
              groups.map((g) =>
                h(
                  ATabPane,
                  { key: groupDomName(g.key), tab: props.resolveLabel(g) },
                  () => row(() => body(g))
                )
              )
          ),
          row(() => actions()),
        ]
      }

      if (layout.type === 'collapse') {
        const expanded = names.filter((n) => !collapsedKeys.value.includes(n))
        return [
          h(
            ACollapse,
            {
              class: 'es-form-groups es-form-groups--collapse',
              activeKey: expanded,
              'onUpdate:activeKey': (v: string | number | Array<string | number>) => {
                const next = (Array.isArray(v) ? v : [v]).map(String)
                collapsedKeys.value = names.filter((n) => !next.includes(n))
              },
            },
            () =>
              groups.map((g) =>
                h(
                  ACollapsePanel,
                  { key: groupDomName(g.key), header: props.resolveLabel(g) },
                  () => row(() => body(g))
                )
              )
          ),
          row(() => actions()),
        ]
      }

      // steps：只渲染当前组，内置上一步/下一步
      const current = Math.min(Math.max(step.value, 0), groups.length - 1)
      const navBtn = (disabled: boolean, label: string, onClick: () => void, primary = false) =>
        h(
          AButton,
          { size: 'small', type: primary ? 'primary' : 'default', disabled, onClick },
          () => label
        )
      return [
        h(ASteps, { class: 'es-form-groups es-form-groups--steps', current, style: { marginBottom: '16px' } }, () =>
          groups.map((g) =>
            h(AStep, {
              key: groupDomName(g.key),
              title: props.resolveLabel(g),
              description: g.description,
            })
          )
        ),
        row(() => body(groups[current])),
        h('div', { class: 'es-form-groups__nav', style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '8px' } }, [
          navBtn(current <= 0, resolveBuiltinText('prev'), () => {
            step.value = current - 1
          }),
          navBtn(current >= groups.length - 1, resolveBuiltinText('next'), () => {
            step.value = current + 1
          }, true),
        ]),
        row(() => actions()),
      ]
    }
  },
})

// ─── 暴露给外部的方法（对齐 vue3 defineExpose 全集）──
const formItmeRequestInstance = async (propsList: string[]) => {  const list = formItemListFilter.value
  const targetItems = list.filter((it) => it && propsList.includes(it.prop))
  if (!targetItems.length) return

  const rows = await getEveryFormQueryField(targetItems, fieldFieldOutputGlobal)
  rows.forEach((resultApiOption) => {
    if (!resultApiOption) return
    const itemIndex = formItemRowsList.value.findIndex((it) => it && it.prop === resultApiOption.prop)
    if (itemIndex !== -1) {
      formItemRowsList.value[itemIndex] = {
        ...formItemRowsList.value[itemIndex],
        dataOptions: resultApiOption.listData as Array<{ label: string; value: unknown }>,
      }
    }
  })
}

const getFormRef = () =>
  formRef.value as {
    validate: () => Promise<boolean>
    resetFields: () => void
    clearValidate: (props?: AdvNamePath | AdvNamePath[]) => void
    validateField: (props: AdvNamePath | AdvNamePath[]) => Promise<boolean>
    scrollToField: (prop: AdvNamePath) => void
  }

/**
 * 把「错误文案」与控件的 aria 关联起来（D29）。
 *
 * 实测：校验失败后 input 的 `aria-describedby` / `aria-invalid` 都是 null，
 * 错误节点连 id 都没有 —— 读屏用户听不到错误文案。ADV 同样不建这条关联。
 * 逻辑在 core 的 `wireFormItemA11y`（三端同一份），这里只传本端选择器。
 */
const a11yRoot = () => (instance?.proxy?.$el as HTMLElement | null | undefined) ?? null
const syncA11y = () => {
  nextTick(() => {
    wireFormItemA11y(a11yRoot(), {
      itemSelector: '.ant-form-item',
      errorSelector: '.ant-form-item-explain-error',
      errorClassName: 'ant-form-item-has-error',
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

defineExpose({
  formItmeRequestInstance,
  getFormRef,
  validate: async () => {
    try {
      return await getFormRef()?.validate()
    } finally {
      syncA11y()
    }
  },
  resetFields: () => {
    const r = getFormRef()?.resetFields()
    syncA11y()
    return r
  },
  // 嵌套字段保持 `'user.name'` 入参可用：转成数组 name path 后再交给 ADV
  clearValidate: (props?: string | string[]) => {
    const f = getFormRef()
    if (!f) return
    props === undefined ? f.clearValidate() : f.clearValidate(toAdvNamePathList(props))
    syncA11y()
  },
  validateField: async (props: string | string[]) => {
    try {
      return await getFormRef()?.validateField(toAdvNamePathList(props))
    } finally {
      syncA11y()
    }
  },
  scrollToField: (prop: string) => getFormRef()?.scrollToField(toAdvNamePath(prop)),
  /** 手动触发一次 aria 关联（宿主自行渲染错误节点后可用）。 */
  syncA11y,
})
</script>

<style lang="scss" scoped>
.es-form {
  width: 100%;
  // 详情模式：值以文本呈现，行高与输入控件对齐，长文本换行而不撑破栅格
  &--detail {
    :deep(.ant-form-item) {
      margin-bottom: 8px;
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
  :deep(.ant-form-item) {
    margin-bottom: 10px
  }
  :deep(.ant-form-item-row) {
    flex-wrap: nowrap;
  }

  :deep(.ant-form-item-label) {
    white-space: nowrap;
    flex-shrink: 0;
  }

  :deep(.ant-form-item-control) {
    min-width: 0;
  }

  // 表单控件铺满控制区，对齐 @es-plus/vue3（Element Plus 中 el-select/el-date-picker 等默认 100%）。
  // ant-design-vue 里仅 a-input 默认满宽，a-select/a-picker/a-input-number 默认按内容宽度，
  // 在弹窗窄列下会显得过窄，故统一强制满宽。
  :deep(.ant-select),
  :deep(.ant-picker),
  :deep(.ant-input-number),
  :deep(.ant-cascader-picker) {
    width: 100%;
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
        :deep(.ant-form-item) {
    margin-bottom: 0px
  }
    }
  }

  .btn-formItem {
    :deep(.ant-form-item-control-input) {
      min-height: auto;
    }
  }

  .formItemCols {
    width: 100%;
  }

  // 折叠展开平滑过渡
  .es-col--foldable {
    overflow: hidden;
    max-height: 200px;
    transition: max-height 0.3s ease, opacity 0.3s ease;

    &.is-folded {
      max-height: 0;
      opacity: 0;
      :deep(.ant-form-item) {
        margin-bottom: 0;
      }
    }
  }
}
</style>

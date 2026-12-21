<template>
  <el-form :ref="setFormRef" v-bind="(formProps as any)" :class="['es-form', { 'es-form--detail': isDetail }]">
    <div class="flex-center">
      <!--
        P1-3 第一期：分组容器。`layout` 为 null 时 shell 直接渲染 `<el-row>` + 字段 +
        动作区 —— DOM 与历史扁平布局一致；配置了 tabs/steps/collapse 才换成容器。
        el-row 由 shell 统一包裹，字段与按钮各自只写一份。
      -->
      <FormGroupShell
        :layout="formGroupInfo.layout"
        :groups="formGroupInfo.groups"
        :row-layout="rowLayout"
        :resolve-label="groupLabel"
      >
        <template #default="{ group }">
          <el-col
            v-for="(item, index) in group.items"
            :key="item.prop"
            :span="item.span"
            :class="{ 'es-col--foldable': item?.isFold !== undefined, 'is-folded': item?.isFold && folded }"
          >
            <div v-if="isNestedFormHead(item)" class="es-form__nested-title">
              {{ translateLabel(item) }}
            </div>
            <el-form-item
              v-else
              :label="translateLabel(item)"
              v-bind="initFormItemOptions(item)"
              :prop="item.prop"
              @click.stop="() => {}"
            >
              <template v-if="isDetail && item.formtype">
                <span class="es-form-detail__text">{{ detailText(item) }}</span>
              </template>
              <template v-else-if="item.formtype">
                <RenderDomForm :row="item" :render="formInputComponents(item)" :index="Number(index)" :model="model" />
              </template>
              <template v-else>
                <RenderDomForm :row="item" :render="item.render" :index="Number(index)" :model="model" />
              </template>
            </el-form-item>
          </el-col>
        </template>

        <template #actions>
          <template v-if="!isBtnHidden">
          <template v-if="isRenderBtn">
            <RenderBtn
              :row="{ isFold: isFold, folded, getBtnColSpan, getRowColsAlgorithm, changeFolded, refsForm: formInstance }"
              :form-model="model"
              :form-item-list="formItem"
              :render="(renderBtn as Function)"
            />
          </template>
          <el-col v-else :span="btnColSpanRow ? 24 : getBtnColSpan">
            <div v-if="btnColSpanRow && effectiveConfigBtn.length" class="buttonOperate leftRightBtn">
              <div class="btn-left">
                <el-form-item label-width="0px" class="btn-formItem">
                  <template v-for="(it, inx) in colRightLeftList.colLeftBtn" :key="it.key || inx">
                    <el-button
                      v-if="checkPermission(it.permissionValue)"
                      v-bind="filterOptions(it)"
                      :icon="getCompIcon(it.icon)"
                      :disabled="resolveBtnDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="() => clickBtn(it)"
                    >
                      {{ it.name }}
                    </el-button>
                  </template>
                </el-form-item>
              </div>
              <div class="btn-right">
                <el-form-item label-width="0px" class="btn-formItem">
                  <template v-for="(it, inx) in colRightLeftList.colRightBtn" :key="it.key || inx">
                    <el-button
                      v-if="checkPermission(it.permissionValue)"
                      v-bind="filterOptions(it)"
                      :icon="getCompIcon(it.icon)"
                      :disabled="resolveBtnDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="() => clickBtn(it)"
                    >
                      {{ it.name }}
                    </el-button>
                  </template>
                  <el-button
                    v-if="isFold && !formGroupInfo.active"
                    link
                    type="primary"
                    :icon="getCompIcon(folded ? 'ArrowDown' : 'ArrowUp')"
                    style="padding-left: 0; border: none"
                    @click="changeFolded"
                  >
                    {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                  </el-button>
                  <el-dropdown placement="bottom-start" v-if="getSetOptionsStatus">
                    <el-button
                      link
                      type="primary"
                      style="margin-left: 2px; margin-right: 5px; outline: none"
                      :icon="getCompIcon('Tools')"
                    />
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item @click="handleCustomerForm">自定义查询</el-dropdown-item>
                        <el-dropdown-item @click="handleTableItemOption">自定义表格</el-dropdown-item>
                        <el-dropdown-item @click="handleRefresh">重置(刷新)</el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </el-form-item>
              </div>
            </div>
            <el-form-item
              v-if="!btnColSpanRow && effectiveConfigBtn.length"
              :label="' '"
              :label-width="(formProps as any).labelBtnWidth ? (formProps as any).labelBtnWidth : (formProps as any).labelWidth"
              :class="{ formItemCols: btnColSpanRow ? true : getBtnColSpan === 24 }"
              class="btn-formItem"
            >
              <div class="buttonOperate" :style="{ 'text-align': getBtnColSpan === 24 ? 'right' : 'left' }">
                <template v-if="effectiveConfigBtn.length">
                  <template v-for="(it, inx) in effectiveConfigBtn" :key="it.key || inx">
                    <el-button
                      v-if="checkPermission(it.permissionValue)"
                      v-bind="filterOptions(it)"
                      :icon="getCompIcon(it.icon)"
                      :disabled="resolveBtnDisabled(it)"
                      :loading="resolveBtnLoading(it)"
                      @click="() => clickBtn(it)"
                    >
                      {{ it.name }}
                    </el-button>
                  </template>
                </template>
                <el-button
                  v-if="isFold && !formGroupInfo.active"
                  type="primary"
                  link
                  :icon="getCompIcon(folded ? 'ArrowDown' : 'ArrowUp')"
                  style="padding-left: 0; border: none"
                  @click="changeFolded"
                >
                  {{ folded ? resolveBuiltinText('fold') : resolveBuiltinText('unfold') }}
                </el-button>
                <el-dropdown placement="bottom-start" v-if="getSetOptionsStatus">
                  <el-button
                    link
                    type="primary"
                    style="margin-left: 2px; margin-right: 5px; outline: none"
                    :icon="getCompIcon('Tools')"
                  />
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item @click="handleCustomerForm">自定义查询</el-dropdown-item>
                      <el-dropdown-item @click="handleTableItemOption">自定义表格</el-dropdown-item>
                      <el-dropdown-item @click="handleRefresh">重置(刷新)</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </el-form-item>
          </el-col>
          </template>
        </template>
      </FormGroupShell>
    </div>
  </el-form>
</template>

<script lang="ts">
export default { name: 'EsForm' }
</script>

<script setup lang="ts">
// 注意：本组件**不向外派发** confirm / reset。查询与重置由内部 `clickBtn` →
// `queryTableRequest` 通过 triggerEvent 联动父级 es-table（三端同一行为，antdv 文件头
// 早已写明）。此前这里声明并定义了 confirm/reset 却零调用点 —— 宿主写 `@confirm`
// 只会得到静默。声明了却永不触发 = 承诺了不存在的能力，故一并删除（F5a）。
import { ref, computed, watch, inject, getCurrentInstance, nextTick, h, defineComponent, onMounted, onBeforeUnmount, type PropType } from 'vue'
import {
  ElRow,
  ElCol,
  ElFormItem,
  ElForm,
  ElButton,
  ElTabs,
  ElTabPane,
  ElCollapse,
  ElCollapseItem,
  ElSteps,
  ElStep,
  ElDropdownMenu,
  ElDropdownItem,
  ElDropdown,
  ElInput
} from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import { useFormInputs } from '../../../composables/use-form-inputs'
import { useFormLayout } from '../../../composables/use-form-layout'
import { useFormRequest } from '../../../composables/use-form-request'
import { isObject } from '../../../utils/shared'
import { getGlobalConfig } from '../../../config'
import useDialog from '../../es-dialog/src/use-dialog'
import EsTable from '../../es-table'
import type { FormItemOption, BtnConfig, LayoutFormProps, FormGroupLayout } from '../../../types'
import { wireFormItemA11y } from '@es-plus/core'
import type { FieldOutputProvider, ConfigFormFieldOut, ResolvedFormGroup } from '@es-plus/core'
import {
  resolveFormLayProps,
  calculateAutoSpan,
  filterBtnProps,
  TABLE_CONTEXT_INJECT_KEY,
  resolveItemValidateProps,
  resolveFormRules,
  normalizeFormItem,
  resolveButtonSide,
  resolveHttpRequest,
  resolveComponentConfig,
  resolveFieldOutputProvider,
  mergeLayoutFormProps,
  resolveReactionItem,
  resolveReactionValues,
  collectReactionDependencies,
  getNestedValue,
  setNestedValue,
  looseEqual,
  checkPermissionValue,
  resolveFormDetailText,
  groupFormItems,
  flattenFormItems,
  isNestedFormHead,
  isNestedFormChild,
  pruneEmptyNestedContainers,
} from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../../locale'
import { useElementLocale, provideElementLocale } from '../../../use-element-locale'

// D9：把 UI 库 locale 注入给子树的 EP 控件（等价于 el-config-provider，但不改 DOM）。
// 此前 es-form **完全没有**注入点 —— 英文宿主里 DatePicker/Upload 等内置文案仍是中文。
// 优先级见 use-element-locale.ts：宿主注入 > configureEsPlus({locale}) > zh-CN。
provideElementLocale()

const emit = defineEmits<{
  /** configBtn 中 key='submit' 的按钮校验通过后派发（含当前 model） */
  submit: [payload: { model: Record<string, unknown> }]
  /** 上述提交按钮校验未通过时派发（不派发 submit，也不调用按钮 click） */
  invalid: [payload: { errors: unknown }]
}>()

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
    mode: 'edit'
  }
)

const instance = getCurrentInstance()
// 同 es-table：回落到单例时必须展平 `methods`，否则 configureEsPlus 路径下
// `fieldFieldOutput` 恒为 undefined（docs/usage.md 模式二配了等于没配）。
const $esPlusForm = inject<Record<string, unknown> | null>('$esPlusForm', null) ?? resolveComponentConfig(getGlobalConfig(), 'EsForm')
const esPlus = inject<Record<string, unknown> | null>('$EsPlus', null) ?? getGlobalConfig() ?? {}

/**
 * 实际生效的表单布局配置：全局 `EsForm.defaults` 打底，实例 `layoutFormProps` 覆盖。
 *
 * 没有配置 `defaults` 时原样返回实例对象的引用。`useFormLayout` 与 `resolveFormLayProps`
 * 都只认这一个出口 —— 此前「全局默认 props」在类型注释里承诺了，实现却一处都没有。
 */
const effectiveLayoutFormProps = computed(
  () =>
    mergeLayoutFormProps(
      $esPlusForm?.defaults as Record<string, unknown> | undefined,
      props.layoutFormProps as Record<string, unknown> | undefined
    ) as LayoutFormProps
)

const checkPermission = (pvalue?: string): boolean =>
  checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)

const translateLabel = (item: FormItemOption): string => {
  if (item.labelKey && typeof esPlus.t === 'function') {
    return (esPlus.t as (k: string) => string)(item.labelKey)
  }
  return item.label
}

// 保留与 Table 的耦合（同时支持 inject 和 instance.ctx 两种获取方式）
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

// 图标扩展
const extendedIcon = Object.fromEntries(Object.entries(ElementPlusIconsVue))
const getCompIcon = (key?: string) => (key ? extendedIcon[key] || key : undefined)
const filterOptions = (it: BtnConfig) => {
  // 剥离编排字段（尤其 click 函数，避免遮蔽原生 <button>.click()）；icon/disabled/name 已在模板显式处理
  const opt = filterBtnProps(it as Record<string, unknown>)
  if (!opt.size) opt.size = 'small'
  return opt
}

// Refs
const refs = ref<unknown>(null)
/** 提交进行中：防重入（重复点击被忽略，提交按钮自动 loading + disabled） */
const submitting = ref(false)
const formInstance = ref<Record<string, unknown>>({})

/**
 * P1-3 第二期：嵌套对象字段摊平（core 单源 `flattenFormItems`）。
 *
 * 摊平之后，后续的 reactions / 权限 / isHidden / 分桶 / 折叠**全部沿用既有扁平管线**：
 * 容器变成一行「只有标题」的项，子字段（绝对 prop）紧跟在它后面。子字段的 span 在
 * 容器内部单独计算，因此嵌套块的列宽不会被顶层字段的 auto-span 拉平。
 */
const flattenRows = (items: FormItemOption[]): FormItemOption[] =>
  // 2026-12-20：FormItemOption 统一为 core 单源，无需跨边界 cast。
  flattenFormItems(items || [], calculateAutoSpan) as unknown as FormItemOption[]

const formItemRowsList = ref<FormItemOption[]>(flattenRows(props.formItemList))

const setFormRef = (el: unknown) => {
  if (el) refs.value = el
}

// Composables
const { formInputComponents } = useFormInputs()
// 取值优先级：注入的 $esPlusForm.$httpRequest（更具体）→ core 的全局解析（见下）。
// 此前这里只读 $esPlusForm.$httpRequest，而 $esPlusForm 默认就是 globalConfig().EsForm ——
// 于是顶层 `httpRequest`（core 权威字段，也是 config.ts 错误提示推荐的写法）与
// `EsTable/EsForm.methods.$httpRequest`（旧约定）这两种配置，EsForm 一律看不见：
// 按文档配了顶层 httpRequest 的应用里，EsTable 一切正常而 EsForm 的远端下拉整体挂起。
// 回落顺序刻意与「字段级 options.httpRequest 优先于全局」保持一致，不翻转既有优先级。
const httpRequestGlobal =
  ($esPlusForm?.$httpRequest as ((params: Record<string, unknown>) => Promise<unknown>) | undefined) ||
  resolveHttpRequest(getGlobalConfig()) ||
  undefined
const fieldFieldOutputGlobal = resolveFieldOutputProvider(
  (props.fieldFieldOutput || $esPlusForm?.fieldFieldOutput) as FieldOutputProvider | undefined
) as ((defaults: ConfigFormFieldOut) => ConfigFormFieldOut) | undefined
const { getEveryFormQueryField } = useFormRequest(httpRequestGlobal)

// Break circular dependency: formLayoutRef is populated after useFormLayout
const formLayoutRef = ref<Record<string, unknown>>(resolveFormLayProps(effectiveLayoutFormProps.value) as Record<string, unknown>)
const formProps = computed(() => ({
  size: 'small' as const,
  ...formLayoutRef.value,
  model: props.model,
  // 全局 EsForm.rules 作为 form 级规则兜底，组件 props.rules 按字段名优先
  rules: resolveFormRules($esPlusForm?.rules, props.rules),
  validateOnRuleChange: false
}))

// 缓存已加载数据的表单项 prop，避免 computed 重新计算时重复调用接口
const loadedApiProps = ref<Set<string>>(new Set())

watch(
  () => props.formItemList,
  async (val) => {
    const list = flattenRows(Array.isArray(val) ? val : [])
    // 只加载 isInitRun !== false 且尚未加载过数据的表单项
    const needLoadList = list.filter((it) => it && it.isInitRun !== false && !loadedApiProps.value.has(it.prop))
    if (!needLoadList.length) {
      // 无新表单项需要加载，保留已有的 dataOptions
      formItemRowsList.value = list.map((it) => {
        if (!it) return null
        const existing = formItemRowsList.value.find((old) => old && old.prop === it.prop)
        return existing?.dataOptions?.length ? { ...it, dataOptions: existing.dataOptions } : it
      }).filter((it): it is FormItemOption => !!it)
      return
    }
    // 真会发请求的子集（与 core getEveryFormQueryField 内部的过滤条件保持一致）——
    // 只有这些字段才存在「请求失败」这回事，无 apiParams 的字段只是没数据可加载。
    const needFetchList = needLoadList.filter((it) => it && it.apiParams && it.apiParams.url)

    // 取数失败不该走渲染错误通道：async watcher 回调里逃出去的 reject 会被 Vue 的
    // callWithAsyncErrorHandling 冒泡到 errorCaptured，被外层 EsErrorBoundary 接住后
    // 把**整页**替换成「组件渲染出错」——一次后端抖动就让整个表单页消失。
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

    // 「已加载」只记真正拿到结果的字段。此前无条件把 needLoadList 全部标记，于是一次失败
    // 就把这些字段**永久**钉成空选项：core 的 getEveryFormQueryField 会把异常 catch 掉并
    // 返回 []（与 wrapPromise 一起让单字段失败不影响其它字段），于是既没有任何报错、也永远
    // 不会再重试 —— 后续 watcher 触发时它们已被上面的 !loadedApiProps.has() 过滤掉。
    const returnedProps = new Set(rows.map((r) => r && r.prop))
    const missingProps: string[] = []
    for (const it of needLoadList) {
      if (!it) continue
      if (needFetchList.indexOf(it) !== -1 && !returnedProps.has(it.prop)) {
        // 保持「未加载」：下次 formItemList 变化时会重新请求这几个字段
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
        // 优先使用新加载的数据，其次保留已有数据
        if (resultApiOption) return { ...it, dataOptions: resultApiOption.listData }
        if (existing?.dataOptions?.length) return { ...it, dataOptions: existing.dataOptions }
        return it
      })
      .filter((it): it is FormItemOption => !!it)
  },
  { immediate: true, deep: true }
)

const formItemListFilter = computed(() => {
  const list = formItemRowsList.value || []
  const visible = list
    .map((it) => {
      if (!it) return null
      // AI-07 字段联动（显示派生）：overlay 必须**先于** normalizeFormItem 合并 —— required
      // 才能经 initFormItemOptions→resolveItemValidateProps 变成校验规则、disabled 才进 attrs。
      // 必填文案由 label 派生（JSON 里没有 message 的位置，裸布尔会退化成英文兜底消息）。
      const withReactions = it.reactions ? resolveReactionItem(it, props.model) : it
      return { ...normalizeFormItem(withReactions), dataOptions: withReactions.dataOptions || [] }
    })
    .filter((it): it is (FormItemOption & { dataOptions: Array<{ label: string; value: unknown }> }) => {
      if (!it) return false
      // 字段级 permissionValue 与 isHidden 同层过滤：无权限的字段整体不渲染（声明了门但宿主没配 permission() 时按 fail-closed 拒绝）。
      if (!checkPermission(it.permissionValue)) return false
      if (it.isHidden && typeof it.isHidden === 'function') {
        return !it.isHidden(props.model, it, formProps.value as any)
      }
      return true
    })

  // 摊平早于过滤：子字段全被过滤掉的容器标题行在这里一并丢弃
  const pruned = pruneEmptyNestedContainers(visible)

  // auto-span 算法统一走 core 单源（见 core/src/field-resolver.ts calculateAutoSpan）。
  // 标题行（整行）与子字段（span 已由容器内部算好）不参与顶层的 auto-span。
  const autoSpan = calculateAutoSpan(
    pruned.filter((it) => !isNestedFormHead(it) && !isNestedFormChild(it))
  )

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
  changeFolded
} = useFormLayout({
  get layoutFormProps() { return effectiveLayoutFormProps.value },
  get formItemList() { return formItemListFilter.value }
})

watch(
  formLayout,
  (val) => {
    formLayoutRef.value = val
  },
  { immediate: true }
)

/**
 * P1-3 第一期：分组容器（tabs / steps / collapse）。
 *
 * 分桶规则在 core `groupFormItems` 单源；这里只做两件事：
 * ① 分组生效时**关闭折叠**——折叠是「按整表行数」的语义，跨组叠加会把某个页签里的
 *    字段藏起来（且折叠按钮已同步隐藏）；
 * ② 把未分组桶（key 为 ''）的标题交给渲染层兜底为内置文案「其他」。
 */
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

/**
 * 详情模式下的生效按钮：`triggerEvent` 按钮（查询/重置等取数动作）在只读表单里没有意义，
 * 默认不渲染；其余显式按钮（关闭/返回/打印…）照常。编辑模式原样返回。
 *
 * 「默认只保留关闭/返回」不在这里硬编码按钮名：宿主给什么 action 就渲染什么，
 * 名字不是契约，行为（是否触发取数）才是。
 */
const effectiveConfigBtn = computed(() =>
  props.mode === 'detail' ? (props.configBtn || []).filter((it) => !it.triggerEvent) : props.configBtn || []
)

const colRightLeftList = computed(() => ({
  colRightBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'right'),
  colLeftBtn: effectiveConfigBtn.value.filter((it) => resolveButtonSide(it, 'form') === 'left'),
}))

const isDetail = computed(() => props.mode === 'detail')
const detailText = (item: FormItemOption): string => resolveFormDetailText(item, props.model)

const isRenderBtn = computed(() => typeof props.renderBtn === 'function')

const isSubmitBtn = (it: BtnConfig) => it.key === 'submit'
const resolveBtnDisabled = (it: BtnConfig): boolean => {
  if (isSubmitBtn(it) && submitting.value) return true
  return typeof it.disabled === 'function' ? it.disabled() || false : it.disabled || false
}
const resolveBtnLoading = (it: BtnConfig): boolean =>
  Boolean(it.loading) || (isSubmitBtn(it) && submitting.value)

/**
 * 提交按钮（configBtn[].key === 'submit'）的 **opt-in** 管道：
 *   校验通过 → emit('submit', { model }) → 若配了 click 再调用（兼容旧写法）；
 *   校验失败 → emit('invalid', { errors })，不触发 click、不发 submit；
 *   提交进行中再次点击被忽略（按钮同时 loading + disabled）。
 *
 * 普通按钮（无 key='submit'）与 query/rest 行为完全不变 —— 既有示例把校验写在 click 里，
 * 不能被内置校验改变语义。
 */
const clickBtn = async (it: BtnConfig) => {
  if (it.triggerEvent && ['query', 'rest'].includes(it.key || '')) {
    queryTableRequest(props.model, refs.value as any, it.key)
  } else if (it.key === 'submit') {
    if (submitting.value) return
    submitting.value = true
    try {
      const formRef = getFormRef()
      if (formRef?.validate) await formRef.validate()
      emit('submit', { model: props.model })
      it.click?.(props.model, refs.value, getTableInstant.value?.httpRequestInstance)
    } catch (errors) {
      emit('invalid', { errors })
    } finally {
      submitting.value = false
    }
  } else {
     // await refs.value.validate()
     if (it.key === 'rest' && refs.value) {
         ;(refs.value as any).resetFields()
      }
    it.click?.(props.model, refs.value, getTableInstant.value?.httpRequestInstance)
  }
}

const queryTableRequest = async (model: Record<string, unknown>, formRef: { resetFields: () => void; validate: () => Promise<boolean> } | null, key?: string) => {
  if (key === 'query') {
    if (isParentTable.value) {
      // 查询=新搜索，始终回到第 1 页（即使表级配置了 refetchKeepPage）
      // 失败已由 es-table 内部 surfaceRequestError 暴露，这里吞掉 rejection 避免 unhandled
      getTableInstant.value?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
    }
    //  else if (formRef) {
    //   await formRef.validate()
    // }
  } else if (key === 'rest' && formRef) {
    // 先重置表单字段，确保 model 已恢复初始值后再触发查询
    formRef.resetFields()
    if (isParentTable.value) {
      getTableInstant.value?.httpRequestInstance?.(model, { keepPage: false })?.catch(() => {})
    }
  }
}

const initFormItemOptions = (item: FormItemOption) => {
  // required / rules 快捷字段只在 formItemOptions 未提供该键时才注入 ——
  // formItemOptions 是透传给 el-form-item 的低层逃生舱，优先级更高
  // （与 attrs > placeholder/clearable/disabled 的既有约定同构）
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

// 自定义弹窗
const createDialogInstance = (() =>
  (instance as any)?.ctx?.dialogInstance ? (instance as any).ctx.dialogInstance() : useDialog)()
const customerForm = createDialogInstance()
const customerTable = createDialogInstance()

const handleRefresh = () => {
  // 「重置(刷新)」= 重置表单字段 + 刷新表格，复用 queryTableRequest 的 'rest' 分支
  queryTableRequest(props.model, refs.value as any, 'rest')
}

const getFormRowsFun = () => {
  return {
    data: formItemRowsList.value.map((it) => ({
      ...it,
      label: it.label,
      prop: it.prop,
      isHidden: !!it.isHidden,
      width: it.width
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
            h(ElInput, {
              size: 'small',
              maxlength: 3,
              formatter: (value: string) => value.replace(/^0|[^0-9]/g, ''),
              modelValue: row.width as any,
              'onUpdate:modelValue': (val: unknown) => {
                row.width = val
              }
            }, {
              prepend: () => '宽度',
              append: () => 'px'
            })
          ])
        }
      }
    ]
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
            h(ElInput, {
              size: 'small',
              maxlength: 3,
              formatter: (value: string) => value.replace(/^0|[^0-9]/g, ''),
              modelValue: row.width as any,
              'onUpdate:modelValue': (val: unknown) => {
                row.width = val
              }
            }, {
              prepend: () => '宽度',
              append: () => 'px'
            })
          ])
        }
      }
    ]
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
        columns: (formRows.columns as any),
        options: {
          multiSelect: true,
          expand: false,
          snIndex: false,
          loading: false,
          border: true,
          size: 'small'
        },
        pagination: {
          pageSize: 10,
          current: 1,
          total: formRows.data?.length || 0
        }
      }),
    configBtn: [
      {
        name: resolveBuiltinText('cancel'),
        icon: 'Close',
        click: (_instance: unknown, { close }: { close: () => void }) => close()
      },
      {
        name: resolveBuiltinText('confirm'),
        type: 'primary',
        icon: 'Check',
        click: (_instance: unknown, { close }: { close: () => void }) => close()
      }
    ]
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
        columns: (formRows.columns as any)
      })
  })
}

// 生命周期
nextTick(() => {
  formInstance.value = refs.value as Record<string, unknown>
  ;((instance as any)?.ctx as Record<string, any>)?.bodyFormInstance?.(formInstance.value)
})

// 子组件定义
const RenderBtn = defineComponent({
  props: {
    row: Object,
    formItemList: Array,
    formModel: Object,
    render: Function,
    ellipsis: Boolean
  },
  setup(props) {
    return () => {
      const { formItemList, formModel, row } = props
      const renderContent = props.render?.(row, formModel, formItemList, h) || ''
      return typeof renderContent === 'string' ? h('span', renderContent) : renderContent
    }
  }
})

const RenderDomForm = defineComponent({
  props: {
    row: Object,
    index: Number,
    datakey: String,
    render: Function,
    model: Object,
    ellipsis: Boolean
  },
  setup(props) {
    return () => {
      const { row, index, model } = props
      const renderContent = props.render?.(h, model, { row, index }) || ''
      return typeof renderContent === 'string' ? h('span', renderContent) : renderContent
    }
  }
})

/**
 * P1-3 第一期：分组容器渲染层。
 *
 * 只负责「怎么画容器」：`layout` 为空时退化成一个普通 `<el-row>`（字段 + 动作区），
 * 与历史扁平布局拥有**完全相同的 DOM 结构**；配置了容器形态才换成 tabs / steps / collapse。
 * 字段与按钮的标记都只写一份（父模板的两个插槽），容器不重复它们。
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
      required: true
    }
  },
  setup(props, { slots }) {
    const activeTab = ref('')
    const collapsedKeys = ref<string[]>([])
    const step = ref(0)

    // 插槽里的字段 VNode / 动作区 VNode
    const body = (g: ResolvedFormGroup<FormItemOption>) => slots.default?.({ group: g }) ?? []
    const actions = () => slots.actions?.() ?? []
    const row = (children: () => unknown) => h(ElRow, props.rowLayout, children)

    return () => {
      const groups = props.groups || []
      const layout = props.layout
      if (!layout || !groups.length) {
        // 扁平：字段与动作区仍在同一个 el-row 里，和历史行为一致
        // noUncheckedIndexedAccess：上面的 groups.length 已保证 groups[0] 存在。
        return row(() => (groups.length ? [body(groups[0]!), actions()] : actions()))
      }
      const names = groups.map((g) => groupDomName(g.key))

      if (layout.type === 'tabs') {
        const active = names.includes(activeTab.value) ? activeTab.value : names[0]
        return [
          h(
            ElTabs,
            {
              class: 'es-form-groups es-form-groups--tabs',
              modelValue: active,
              'onUpdate:modelValue': (v: string | number) => {
                activeTab.value = String(v)
              }
            },
            () =>
              groups.map((g) =>
                h(
                  ElTabPane,
                  { key: groupDomName(g.key), name: groupDomName(g.key), label: props.resolveLabel(g) },
                  () => row(() => body(g))
                )
              )
          ),
          row(() => actions())
        ]
      }

      if (layout.type === 'collapse') {
        // modelValue = 展开的组；缺省全部展开（未登记在 collapsedKeys 的组视为展开）
        const expanded = names.filter((n) => !collapsedKeys.value.includes(n))
        return [
          h(
            ElCollapse,
            {
              class: 'es-form-groups es-form-groups--collapse',
              modelValue: expanded,
              'onUpdate:modelValue': (v: unknown) => {
                // ElCollapse 的 modelValue 形参在 Element Plus 类型里更宽（string | string[] | ...）；
                // 运行时仍是字符串/数组，这里按既有分支收窄，不改行为。
                const next = (Array.isArray(v) ? v : [v]) as string[]
                collapsedKeys.value = names.filter((n) => !next.includes(n))
              }
            },
            () =>
              groups.map((g) =>
                h(
                  ElCollapseItem,
                  { key: groupDomName(g.key), name: groupDomName(g.key), title: props.resolveLabel(g) },
                  () => row(() => body(g))
                )
              )
          ),
          row(() => actions())
        ]
      }

      // steps：只渲染当前组，内置上一步/下一步
      const current = Math.min(Math.max(step.value, 0), groups.length - 1)
      const navBtn = (disabled: boolean, label: string, onClick: () => void, primary = false) =>
        h(ElButton, { size: 'small', type: primary ? 'primary' : 'default', disabled, onClick }, () => label)
      return [
        h(ElSteps, { class: 'es-form-groups es-form-groups--steps', active: current, 'align-center': true, style: { marginBottom: '16px' } }, () =>
          groups.map((g) =>
            h(ElStep, {
              key: groupDomName(g.key),
              title: props.resolveLabel(g),
              description: g.description
            })
          )
        ),
        // current 已夹在 [0, groups.length-1]；noUncheckedIndexedAccess 下显式断言非空。
        row(() => body(groups[current]!)),
        h('div', { class: 'es-form-groups__nav', style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '8px' } }, [
          navBtn(current <= 0, resolveBuiltinText('prev'), () => {
            step.value = current - 1
          }),
          navBtn(current >= groups.length - 1, resolveBuiltinText('next'), () => {
            step.value = current + 1
          }, true)
        ]),
        row(() => actions())
      ]
    }
  }
})

// 暴露给外部的方法，用于手动触发指定表单项的请求
const formItmeRequestInstance = async (propsList: string[]) => {
  const list = formItemListFilter.value
  const targetItems = list.filter((it) => it && propsList.includes(it.prop))
  if (!targetItems.length) return

  const rows = await getEveryFormQueryField(targetItems, fieldFieldOutputGlobal)
  rows.forEach((resultApiOption) => {
    if (!resultApiOption) return
    const itemIndex = formItemRowsList.value.findIndex((it) => it && it.prop === resultApiOption.prop)
    const existing = itemIndex === -1 ? undefined : formItemRowsList.value[itemIndex]
    if (existing) {
      formItemRowsList.value[itemIndex] = {
        ...existing,
        dataOptions: resultApiOption.listData as Array<{ label: string; value: unknown }>
      }
    }
  })
}

// 暴露组件实例方法
const getFormRef = () => refs.value as { validate: () => Promise<boolean>; resetFields: () => void; clearValidate: (props?: string | string[]) => void; validateField: (props: string | string[]) => Promise<boolean>; scrollToField: (prop: string) => void }

/**
 * 把「错误文案」与控件的 aria 关联起来（D29）。
 *
 * 实测（真实浏览器）：校验失败后 input 的 `aria-describedby` / `aria-invalid` 都是 null，
 * 错误 div 连 id 都没有 —— 读屏用户永远听不到「请输入姓名」。EP 只给表单项加 `is-error` 类，
 * 不建这条关联，只能由我们在错误节点出现后补。
 *
 * 覆盖两条路径：
 *   ① 宿主调 `validate()` / `validateField()`（暴露方法里包一层）；
 *   ② **库自己触发**的校验（`rules` 带 `trigger: 'blur'`、或 `reactions` 派生的必填规则）——
 *      这类不走暴露方法，故用 MutationObserver 盯 `is-error` 类的出现/消失。
 */
const a11yRoot = () => (instance?.proxy?.$el as HTMLElement | null | undefined) ?? null
const syncA11y = () => {
  nextTick(() => {
    wireFormItemA11y(a11yRoot(), {
      itemSelector: '.el-form-item',
      errorSelector: '.el-form-item__error',
      errorClassName: 'is-error',
      idPrefix: 'es-form-err'
    })
  })
}

let a11yObserver: MutationObserver | null = null
onMounted(() => {
  syncA11y()
  const root = a11yRoot()
  if (!root || typeof MutationObserver === 'undefined') return
  // 只关心「表单项错误态」的增删：class 变化 + 子节点变化；回调里统一后处理（幂等）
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
  clearValidate: (props?: string | string[]) => {
    const r = getFormRef()?.clearValidate(props)
    syncA11y()
    return r
  },
  validateField: async (props: string | string[]) => {
    try {
      return await getFormRef()?.validateField(props)
    } finally {
      syncA11y()
    }
  },
  scrollToField: (prop: string) => getFormRef()?.scrollToField(prop),
  /** 手动触发一次 aria 关联（宿主自行渲染错误节点后可用）。 */
  syncA11y
})
</script>

<style lang="scss" scoped>
.es-form {
  // 详情模式：值以文本呈现，行高与输入控件对齐，长文本换行而不撑破栅格
  &--detail {
    :deep(.el-form-item) {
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

  :deep(.el-form-item) {
    margin-bottom: 18px;
  }

  :deep(.el-form-item__label) {
    font-weight: 500;
  }

  // 折叠展开平滑过渡：用 max-height 动画替代 v-show 的瞬时显隐，
  // 让 vxe-grid 等依赖容器高度的引擎在 form 高度渐变中逐步重排，避免抖动
  .es-col--foldable {
    overflow: hidden;
    max-height: 200px; // 足够容纳单行表单项，作为动画起点/终点
    transition: max-height 0.3s ease, opacity 0.3s ease;

    &.is-folded {
      max-height: 0;
      opacity: 0;
      :deep(.el-form-item) {
        margin-bottom: 0; // 折叠时消除 form-item 底部间距
      }
    }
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

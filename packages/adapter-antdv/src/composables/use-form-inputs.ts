/**
 * Ant Design Vue 表单控件渲染映射
 *
 * 对齐 @es-plus/vue3 use-form-inputs.ts 的结构与行为：
 * - row.props / row.attrs 合并透传，row.on 的事件名统一转成 onXxx（对齐 vue3 的 rowPassThrough）
 * - v-model 绑定字段按 ADV 各组件适配（value/checked/targetKeys）
 * - DatePicker/TimePicker value 必须 dayjs（ADV 4.x），toDayjsValue/fromDayjsValue 做防御转换；
 *   配置 valueFormat 时回写字符串（对齐 EP value-format），未配置则回写**原生 Date**
 *   （对齐 vue3/vue2 的 Element 语义，避免三端 model 形状分歧）
 * - DatePicker 单选 type→ADV picker 映射；range→RangePicker
 * - EP Cascader props / Switch active-* / Rate texts→tooltips 等做 EP→ADV 字段映射
 * - Upload customRequest 替代 http-request；itemRender 用 actions.remove 替代 handleRemove
 */
import { h } from 'vue'
import dayjs from 'dayjs'
// ⚠️ 这一行**不是**在修一个现存 bug —— 写清楚免得后人误判。
//
// `dayjs(str, fmt)` 只有装了 customParseFormat 才真的按 fmt 解析，否则第二参被静默
// 忽略、退回原生 Date 解析（实测 dayjs('28/09/2026','DD/MM/YYYY') → Invalid Date）。
// 但本模块**已经**通过依赖链拿到了它：顶部 import 的 ant-design-vue 的
//   node_modules/ant-design-vue/es/vc-picker/generate/dayjs.js:8-10
//   import customParseFormat from 'dayjs/plugin/customParseFormat'
//   dayjs.extend(customParseFormat)
// 在模块初始化时就 extend 了同一个 dayjs 单例（构建时 externalize，三端共用）。
// 所以即使删掉这一行，toDayjsValue 的 `dayjs(parsed, fmt)` 今天也是正确的。
//
// 保留它是为了不把自己的解析正确性建立在**第三方的副作用**上：ADV 哪天不再 extend、
// 或这段解析被挪进一个不 import ADV 的模块，症状是静默返回 Invalid Date（不抛错）。
// 显式声明依赖的成本是一行，收益是这处不再依赖别人。
import customParseFormat from 'dayjs/plugin/customParseFormat'

dayjs.extend(customParseFormat)
import {
  Input,
  InputPassword,
  InputNumber,
  Select,
  SelectOption,
  DatePicker,
  RangePicker,
  TimePicker,
  TimeRangePicker,
  Slider,
  Transfer,
  Cascader,
  TreeSelect,
  RadioGroup,
  Radio,
  CheckboxGroup,
  Checkbox,
  Switch,
  Rate,
  Upload,
  Button,
} from 'ant-design-vue'
import type { FormItemOption } from '../types'
import { normalizeFormType, VALID_FORM_TYPES } from '@es-plus/core'
import { getNestedValue, setNestedValue, isObject } from '../utils/shared'
// Upload 默认触发器文案从**包内** locale 桥取（core 的静态函数拿不到响应式依赖）。
import { resolveBuiltinText } from '../locale'

type FormInputCtx = { row: FormItemOption; index: number }

/**
 * 把事件名转换为 Vue 3 `h()` 需要的 `onXxx` 形式。
 * 已经是 `onXxx` 的键名原样返回，避免二次加前缀（例如 `onUpdate:value`）。
 */
function toOnKey(key: string): string {
  return /^on[A-Z]/.test(key) ? key : `on${key.charAt(0).toUpperCase()}${key.slice(1)}`
}

/**
 * 构建表单项透传给输入控件的属性：合并 `props` 与 `attrs`，并把 `on` 的事件名转成 `onXxx`。
 *
 * 与 @es-plus/vue3 的 rowPassThrough 行为对齐：
 * - `props` 与 `attrs` 合并后透传（core 的 FormItemOption 文档承诺两个适配器都会合并二者）
 * - `on` 的裸事件名（如 `change`）会被 h() 当成普通 prop，必须转成 onXxx 才是事件监听器
 *
 * 注意：调用方若还需要读配置键做 EP→ADV 字段映射（Cascader 的 props、Switch 的
 * active-value、DatePicker 的 type/start-placeholder 等），请用 `mergedRowAttrs(row)`
 * 而不是本函数的返回值 —— 本函数结果含事件监听器，拿去解析组件类型会误判；
 * `mergedRowAttrs` 只合并 props/attrs，且 attrs 同名优先，保留原始解析边界。
 *
 * 调用方需在返回值之后展开内部的 v-model 绑定事件，由它接管双向绑定。
 */
function rowPassThrough(row: FormItemOption): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...row.props, ...row.attrs }
  applyEpAttrMap(normalizeFormType((row.formtype as string) || ''), merged)
  if (row.on) {
    for (const [key, handler] of Object.entries(row.on)) {
      merged[toOnKey(key)] = handler
    }
  }
  // 显式双向绑定优先：剔除用户经 props/attrs/on 透传的 v-model 键。
  // ADV 各控件的 v-model 键不同（value / checked / targetKeys / fileList），
  // 若不移除，用户透传值会覆盖内部 model 绑定，输入控件与 model 静默脱钩
  // （与 vue3 `rowPassThrough` 剔除 `modelValue` 同构）。
  for (const key of ['value', 'checked', 'targetKeys', 'fileList']) {
    delete merged[key]
  }
  // disabled 的函数形式求值（对齐 vue2 resolveAttrs / es-eui 约定，见 vue2 composables.spec.ts）：
  // 不求值的话函数会原样落到控件 disabled prop，函数恒为真值 → 控件被永久禁用，
  // 同一份 `attrs: { disabled: () => cond }` 配置在 vue2 可用、在 ADV 永久禁用（三端不一致）。
  if (typeof merged.disabled === 'function') {
    merged.disabled = (merged.disabled as () => unknown)()
  }
  return merged
}

/**
 * 合并 `props` 与 `attrs`，用于 EP→ADV 字段映射的**判定值**读取。
 *
 * 与 `rowPassThrough` 使用相同的合并顺序（attrs 同名键优先），因此：
 * - `props` 里的同名配置（如 `props.type`、`props['active-value']`）也能被识别，不再静默失效；
 * - 同时 `attrs` 始终覆盖 `props`，历史坑（`props.type` 污染 `attrs.type` 导致 DatePicker
 *   误判组件）不会被重新引入（回归守卫见 use-form-inputs.spec.ts 的 DatePicker 用例）。
 *
 * 与 `rowPassThrough` 的区别：不含 `on` 事件监听器，避免把事件对象误当配置键读取。
 */
function mergedRowAttrs(row: FormItemOption): Record<string, unknown> {
  return { ...(row.props || {}), ...(row.attrs || {}) }
}

/**
 * EP / EUI → ADV 属性名映射（按 formtype 限定作用域）
 *
 * 背景：`clearable` / `filterable` 这类 Element 专有属性此前被原样透传给 ADV 组件，
 * 而 ADV 不认识它们 → **无告警地静默失效**（`grep allowClear` 曾为 0 命中）。
 * 同一份配置在 vue3/vue2 正常、在 antdv 无反应，是本适配器最伤信任的失败模式。
 *
 * 为什么必须按 formtype 限定：ADV 并非所有控件都支持 `allowClear`
 * （InputNumber / Slider / Switch / Rate / Radio / Checkbox / Transfer 均无），
 * 不加限定地全局改名会给这些组件塞入未知 prop，最终落到根 DOM 上变成
 * 无意义的 `allowclear="true"` 属性。
 */
const EP_ATTR_MAP: Record<string, Record<string, string>> = {
  Input: { clearable: 'allowClear', 'show-word-limit': 'showCount' },
  Select: { clearable: 'allowClear', filterable: 'showSearch' },
  Cascader: { clearable: 'allowClear', filterable: 'showSearch' },
  DatePicker: { clearable: 'allowClear' },
  TimePicker: { clearable: 'allowClear' },
}

/** 已告警过的「无 ADV 对应」EP 属性，避免在渲染循环里刷屏 */
const warnedEpAttrs = new Set<string>()

/** 开发期一次性告警：该 EP 属性在本 formtype 上无 ADV 对应，已丢弃。生产构建静默。 */
function warnUnmappableEpAttr(formtype: string, key: string): void {
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') return
  const id = `${formtype}.${key}`
  if (warnedEpAttrs.has(id)) return
  warnedEpAttrs.add(id)
  // eslint-disable-next-line no-console
  console.warn(
    `[@es-plus/adapter-antdv] ${formtype} 的 "${key}" 在 Ant Design Vue 无对应属性，已忽略。` +
      `该配置在 vue3/vue2 生效，在此端不会生效 —— 如需 ADV 语义请改用其原生属性名。`,
  )
}

/**
 * 就地改写 `merged`：把 EP 专有属性名换成 ADV 属性名。
 *
 * 约定（与 Upload 分支的 show-file-list / limit 映射保持一致）：
 * - 用户已显式写了 ADV 原生名时不覆盖，只删掉 EP 别名；
 * - 无论是否映射成功都删除 EP 别名，避免它作为未知 prop 落到 DOM 上。
 */
function applyEpAttrMap(formtype: string, merged: Record<string, unknown>): void {
  const map = EP_ATTR_MAP[formtype]
  if (map) {
    for (const [epKey, advKey] of Object.entries(map)) {
      if (merged[epKey] !== undefined && merged[advKey] === undefined) {
        merged[advKey] = merged[epKey]
      }
      delete merged[epKey]
    }
  }

  // filterable 的语义对齐（Wave 3·C3）：EP 的选择器按 **label** 过滤，而 ADV 的
  // showSearch 默认按 **value**（optionFilterProp 缺省 = 'value'）。同一份配置在 EP 里
  // 输入「北」能筛到「北京」，在 ADV 里却得到空列表 —— 用户会以为远程搜索坏了。
  // 只在用户未显式指定 optionFilterProp 时补默认，保持逃生口。
  // 仅 Select：Cascader 的 showSearch 是另一套 API（filter 函数/对象），不适用本键。
  if (formtype === 'Select' && merged.showSearch === true && merged.optionFilterProp === undefined) {
    merged.optionFilterProp = 'label'
  }

  // EP `collapse-tags`（布尔）→ ADV `maxTagCount`（number | 'responsive'）：
  // 语义转换而非改名 —— EP 折叠后显示首个标签 + 「+N」，对应 ADV maxTagCount: 1。
  if (formtype === 'Select' && merged['collapse-tags'] !== undefined) {
    const collapse = merged['collapse-tags']
    if (merged.maxTagCount === undefined) {
      merged.maxTagCount = typeof collapse === 'number' ? collapse : collapse ? 1 : undefined
    }
    delete merged['collapse-tags']
  }
  // EP `collapse-tags-tooltip` 需要渲染 Tooltip 组件，ADV 无布尔等价物 —— 显式告警后丢弃。
  if (formtype === 'Select' && merged['collapse-tags-tooltip'] !== undefined) {
    delete merged['collapse-tags-tooltip']
    warnUnmappableEpAttr(formtype, 'collapse-tags-tooltip')
  }
}

/**
 * EP / es-plus 选项 → ADV `TransferItem` 字段映射：
 * - `label` → `title`（ant-design-vue 的 TransferItem 展示字段是 `title`，无 `label`）
 * - `value` → `key`（ADV Transfer 依赖 `key` 作为唯一标识；EP 同样用 key，但 es-plus 标准
 *   `dataOptions` 用的是 `value`，必须补齐）
 *
 * 原字段一并保留，避免丢失调用方数据（ADV 会忽略不认识的键）。
 */
function normalizeTransferDataSource(list: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(list)) return undefined
  return list.map((raw, idx) => {
    const item = (raw || {}) as Record<string, unknown>
    const next: Record<string, unknown> = { ...item }
    if (next.title === undefined && next.label !== undefined) next.title = next.label
    if (next.key === undefined && next.value !== undefined) next.key = next.value
    if (next.key === undefined) next.key = String(idx)
    return next
  })
}

/**
 * ADV 各组件的 v-model 绑定字段映射
 * EP 统一用 modelValue / onUpdate:modelValue，ADV 各组件字段名不同
 */
const V_MODEL_BINDING: Record<string, { prop: string; event: string }> = {
  Input: { prop: 'value', event: 'onUpdate:value' },
  Select: { prop: 'value', event: 'onUpdate:value' },
  DatePicker: { prop: 'value', event: 'onUpdate:value' },
  RangePicker: { prop: 'value', event: 'onUpdate:value' },
  TimePicker: { prop: 'value', event: 'onUpdate:value' },
  Slider: { prop: 'value', event: 'onUpdate:value' },
  Rate: { prop: 'value', event: 'onUpdate:value' },
  Cascader: { prop: 'value', event: 'onUpdate:value' },
  Radio: { prop: 'value', event: 'onUpdate:value' },
  Checkbox: { prop: 'value', event: 'onUpdate:value' },
  Switch: { prop: 'checked', event: 'onUpdate:checked' },
  Transfer: { prop: 'targetKeys', event: 'onUpdate:targetKeys' },
}

/** 解析 EP 风格的值格式（valueFormat / value-format）。传入 mergedRowAttrs，props 与 attrs 均可识别。 */
function resolveValueFormat(attrs: Record<string, unknown>): string | undefined {
  return (attrs.valueFormat as string) || (attrs['value-format'] as string) || undefined
}

/**
 * model → ADV：把字符串/Date/数字转成 dayjs 对象
 * ADV 4.x DatePicker/RangePicker/TimePicker 的 value 必须是 dayjs，直接传字符串会触发
 * `date.locale is not a function`。dayjs 与 ant-design-vue 共用同一实例（构建时 externalize）。
 *
 * 空值统一返回 null：
 * - null/undefined/'' → null（避免被 dayjs('') 误转为 dayjs(now)，且 ADV DatePicker 只接受 dayjs|null）
 * - 空数组 [] → null（ADV RangePicker 期望 null 或 [dayjs, dayjs]，传入 [] 会在内部
 *   formatValue 时对 undefined 元素调用 .locale() 触发 `date.locale is not a function` 崩溃）
 */
function toDayjsValue(value: unknown, fmt?: string): unknown {
  if (value == null || value === '') return null
  if (Array.isArray(value)) {
    if (value.length === 0) return null
    return value.map((v) => toDayjsValue(v, fmt))
  }
  if (dayjs.isDayjs(value)) return value
  const parsed = value as string | number | Date
  return fmt ? dayjs(parsed, fmt) : dayjs(parsed)
}

/**
 * ADV → model：把 ADV 回传的 dayjs 转回 model 期望的形态。
 *
 * - 配置了 `valueFormat` → 字符串（对齐 EP `value-format`）
 * - 未配置 → **原生 Date**（对齐 vue3/vue2 的 Element 语义：EP/EUI 的 DatePicker
 *   在无 value-format 时回写 Date）。此前返回 dayjs，导致同一份配置在 antdv 下
 *   model 是 dayjs、在 vue3/vue2 下是 Date —— `model.date.getTime()` 在 antdv 会抛错。
 */
function fromDayjsValue(value: unknown, fmt?: string): unknown {
  if (value == null || value === '') return value
  if (Array.isArray(value)) return value.map((v) => fromDayjsValue(v, fmt))
  if (dayjs.isDayjs(value)) return fmt ? value.format(fmt) : (value as dayjs.Dayjs).toDate()
  return value
}

/** EP type → ADV picker 映射（单选模式） */
function epTypeToAdvPicker(type: string | undefined): string | undefined {
  const map: Record<string, string> = {
    date: 'date',
    datetime: 'date',
    month: 'month',
    year: 'year',
    week: 'week',
  }
  return type ? map[type] : undefined
}

/**
 * 解析 DatePicker 组件：range 类型→RangePicker；单选 type→picker + showTime
 */
function resolveDatePickerComponent(attrs: Record<string, unknown>): {
  component: any
  binding: { prop: string; event: string }
  picker?: string
  showTime?: boolean
  isRange?: boolean
} {
  const type = attrs.type as string | undefined
  if (type === 'daterange' || type === 'datetimerange' || type === 'monthrange' || type === 'yearrange') {
    return { component: RangePicker, binding: V_MODEL_BINDING.RangePicker, showTime: type === 'datetimerange', isRange: true }
  }
  return {
    component: DatePicker,
    binding: V_MODEL_BINDING.DatePicker,
    picker: epTypeToAdvPicker(type),
    showTime: type === 'datetime',
    isRange: false,
  }
}

/**
 * 解析 Input 组件变体：textarea→Input.TextArea，password→InputPassword，默认→Input
 */
function resolveInputComponent(attrs: Record<string, unknown>): {
  component: any
  binding: { prop: string; event: string }
} {
  const type = attrs.type as string | undefined
  if (type === 'textarea') {
    return { component: (Input as any).TextArea || Input, binding: V_MODEL_BINDING.Input }
  }
  if (type === 'password') {
    return { component: InputPassword, binding: V_MODEL_BINDING.Input }
  }
  return { component: Input, binding: V_MODEL_BINDING.Input }
}

export function useFormInputs() {
  const formInputComponents = (item: FormItemOption) => {
    const normalizedType = normalizeFormType(item.formtype || '')

    const formPutList = new Map<string, (hFn: typeof h, model: Record<string, unknown>, ctx: FormInputCtx) => ReturnType<typeof h>>([

      // ─── Input ─────────────────────────────────────────────
      [
        'Input',
        (hFn, model, { row }: FormInputCtx) => {
          const { component: InputComp, binding } = resolveInputComponent(mergedRowAttrs(row))
          return hFn(InputComp, {
            [binding.prop]: getNestedValue(model, row.prop),
            ...rowPassThrough(row),
            [binding.event]: (val: unknown) => { setNestedValue(model, row.prop, val) },
          })
        },
      ],

      // ─── Select ────────────────────────────────────────────
      [
        'Select',
        (hFn, model, { row }: FormInputCtx) => {
          return hFn(
            Select as any,
            {
              value: getNestedValue(model, row.prop),
              ...rowPassThrough(row),
              'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
            },
            () =>
              // 选项文案必须走默认插槽：`children` 形态的选项在 antdv 里
              // `fieldNames.label` 被改写为 `'children'`（vc-select/utils/valueUtil 的
              // fillFieldNames），只传 `label` prop 会被忽略，下拉与回显都会退化成 value。
              row.dataOptions?.map((opt, idx) =>
                hFn(
                  SelectOption,
                  { key: idx, value: opt.value, label: opt.label, disabled: opt.disabled },
                  () => opt.label ?? String(opt.value),
                ),
              ),
          )
        },
      ],

      // ─── InputNumber ──────────────────────────────────────
      [
        'InputNumber',
        (hFn, model, { row }: FormInputCtx) => {
          const raw = getNestedValue(model, row.prop)
          return hFn(InputNumber as any, {
            // 空串不是合法数值：antdv InputNumber 会把 `Number('')=0` 写回 model，
            // 于是「必填的金额」永远通过校验、还会以 0 提交。空值一律传 undefined。
            value: raw === '' ? undefined : raw,
            ...rowPassThrough(row),
            'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
          })
        },
      ],

      // ─── DatePicker (含 range→RangePicker，type→picker) ────
      [
        'DatePicker',
        (hFn, model, { row }: FormInputCtx) => renderDatePicker(hFn, model, row),
      ],

      // ─── TimePicker (含 is-range→TimePicker.RangePicker) ───
      [
        'TimePicker',
        (hFn, model, { row }: FormInputCtx) => renderTimePicker(hFn, model, row),
      ],

      // ─── Slider ────────────────────────────────────────────
      [
        'Slider',
        (hFn, model, { row }: FormInputCtx) => {
          return hFn(Slider, {
            value: getNestedValue(model, row.prop) as any,
            ...rowPassThrough(row),
            'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
          })
        },
      ],

      // ─── ColorPicker — ADV 4.x 无内置，使用 input[type=color] 降级 ──
      [
        'ColorPicker',
        (hFn, model, { row }: FormInputCtx) => {
          const attrs = mergedRowAttrs(row)
          return hFn('input', {
            value: getNestedValue(model, row.prop) as string || '#000000',
            type: 'color',
            ...rowPassThrough(row),
            onInput: (e: Event) => {
              const val = (e.target as HTMLInputElement)?.value
              setNestedValue(model, row.prop, val)
            },
            style: {
              width: '42px',
              height: '32px',
              padding: '2px',
              border: '1px solid #d9d9d9',
              borderRadius: '6px',
              cursor: 'pointer',
              ...((attrs.style as Record<string, unknown>) || {}),
            },
          })
        },
      ],

      // ─── Transfer ──────────────────────────────────────────
      [
        'Transfer',
        (hFn, model, { row }: FormInputCtx) => {
          const props: Record<string, unknown> = {
            targetKeys: getNestedValue(model, row.prop) as string[] || [],
            ...rowPassThrough(row),
            'onUpdate:targetKeys': (val: unknown) => { setNestedValue(model, row.prop, val) },
          }
          // 数据源：EP data → ADV dataSource；es-plus 标准选项字段 row.dataOptions 也是一源。
          // 优先级沿用「低层透传袋优先于标准快捷字段」：显式 dataSource > data > dataOptions。
          const rawSource = props.dataSource ?? props.data ?? row.dataOptions
          const dataSource = normalizeTransferDataSource(rawSource)
          if (dataSource !== undefined) props.dataSource = dataSource
          delete props.data
          return hFn(Transfer, props)
        },
      ],

      // ─── Cascader (EP props → ADV fieldNames/changeOnSelect/multiple) ──
      [
        'Cascader',
        (hFn, model, { row }: FormInputCtx) => {
          const attrs = mergedRowAttrs(row)
          const props: Record<string, unknown> = {
            value: getNestedValue(model, row.prop),
            options: row.dataOptions,
            ...rowPassThrough(row),
            'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
          }
          // EP Cascader 的 props 配置 → ADV 扁平字段
          const epProps = attrs.props as Record<string, unknown> | undefined
          if (isObject(epProps)) {
            if (epProps.multiple !== undefined && props.multiple === undefined) props.multiple = epProps.multiple
            if (epProps.checkStrictly !== undefined && props.checkStrictly === undefined) props.checkStrictly = epProps.checkStrictly
            if (epProps.expandTrigger !== undefined && props.expandTrigger === undefined) props.expandTrigger = epProps.expandTrigger
            if (epProps.emitPath === false && props.changeOnSelect === undefined) props.changeOnSelect = true
            if (epProps.label || epProps.value || epProps.children) {
              props.fieldNames = {
                label: epProps.label || 'label',
                value: epProps.value || 'value',
                children: epProps.children || 'children',
              }
            }
          }
          return hFn(Cascader, props)
        },
      ],

      // ─── TreeSelect — 树形数据、任意层级可选、值 = 节点 value ──
      [
        'TreeSelect',
        (hFn, model, { row }: FormInputCtx) => {
          const props: Record<string, unknown> = {
            value: getNestedValue(model, row.prop),
            treeData: row.dataOptions,
            // ADV 默认把节点文案读 `title`；es-plus 的 dataOptions 统一是 label/value/children
            fieldNames: { label: 'label', value: 'value', children: 'children' },
            ...rowPassThrough(row),
            'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
          }
          return hFn(TreeSelect, props)
        },
      ],

      // ─── Autocomplete — 在选项集上边输边筛（值 = option.value）──
      [
        'Autocomplete',
        (hFn, model, { row }: FormInputCtx) => {
          return hFn(
            Select as any,
            {
              value: getNestedValue(model, row.prop),
              showSearch: true,
              // ADV 默认按 value 过滤；es-plus 的选项文案在 label 上，按 label 过滤才符合直觉
              filterOption: (input: string, option?: Record<string, unknown>) =>
                String(option?.label ?? '').toLowerCase().includes(String(input ?? '').toLowerCase()),
              ...rowPassThrough(row),
              'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
            },
            () =>
              row.dataOptions?.map((opt, idx) =>
                hFn(
                  SelectOption,
                  { key: idx, value: opt.value, label: opt.label, disabled: opt.disabled },
                  () => opt.label ?? String(opt.value),
                ),
              ),
          )
        },
      ],

      // ─── Radio ─────────────────────────────────────────────
      [
        'Radio',
        (hFn, model, { row }: FormInputCtx) => {
          return hFn(
            RadioGroup,
            {
              value: getNestedValue(model, row.prop),
              ...rowPassThrough(row),
              'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
            },
            () =>
              row.dataOptions?.map((opt, idx) =>
                hFn(Radio, { key: idx, value: opt.value, disabled: opt.disabled }, () => opt.label),
              ),
          )
        },
      ],

      // ─── Checkbox ──────────────────────────────────────────
      [
        'Checkbox',
        (hFn, model, { row }: FormInputCtx) => {
          return hFn(
            CheckboxGroup,
            {
              value: getNestedValue(model, row.prop) as any,
              ...rowPassThrough(row),
              'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
            },
            () =>
              row.dataOptions?.map((opt, idx) =>
                hFn(Checkbox, { key: idx, value: opt.value, disabled: opt.disabled }, () => opt.label),
              ),
          )
        },
      ],

      // ─── Switch (EP active-*/inactive-* → ADV checked-*/un-checked-*) ──
      [
        'Switch',
        (hFn, model, { row }: FormInputCtx) => {
          const attrs = mergedRowAttrs(row)
          const props: Record<string, unknown> = {
            ...rowPassThrough(row),
            checked: getNestedValue(model, row.prop),
            'onUpdate:checked': (val: unknown) => { setNestedValue(model, row.prop, val) },
          }
          if (attrs['active-value'] !== undefined && props['checked-value'] === undefined) {
            props['checked-value'] = attrs['active-value']
          }
          if (attrs['inactive-value'] !== undefined && props['un-checked-value'] === undefined) {
            props['un-checked-value'] = attrs['inactive-value']
          }
          if (attrs['active-text'] && !props['checked-children']) props['checked-children'] = attrs['active-text']
          if (attrs['inactive-text'] && !props['un-checked-children']) props['un-checked-children'] = attrs['inactive-text']
          return hFn(Switch, props)
        },
      ],

      // ─── Rate (EP texts→tooltips, max→count) ───────────────
      [
        'Rate',
        (hFn, model, { row }: FormInputCtx) => {
          const attrs = mergedRowAttrs(row)
          const props: Record<string, unknown> = {
            ...rowPassThrough(row),
            value: getNestedValue(model, row.prop),
            'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, val) },
          }
          if (attrs.texts && !props.tooltips) props.tooltips = attrs.texts
          if (attrs.max !== undefined && props.count === undefined) props.count = attrs.max
          return hFn(Rate, props)
        },
      ],

      // ─── Upload — ADV 用 customRequest 替代 http-request，itemRender 用 actions.remove ──
      [
        'Upload',
        (hFn, model, { row }: FormInputCtx) => {
          const { props: uploadProps, httpRequest, triggerRender, fileRender, ...restRow } = row as FormItemOption & {
            props?: Record<string, unknown>
            httpRequest?: (options: Record<string, unknown>) => Promise<unknown>
            triggerRender?: (h: typeof hFn) => ReturnType<typeof hFn>
            fileRender?: (h: typeof hFn, file: Record<string, unknown>, onRemove: () => void) => ReturnType<typeof hFn>
          }

          // 构建 AUpload 属性
          const uploadCfg: Record<string, unknown> = {
            ...uploadProps,
            ...restRow.attrs,
          }

          // EP http-request → ADV customRequest。
          // 注意：二者契约不同——EP 依据「返回的 Promise resolve」标记上传成功；
          // ADV customRequest 忽略返回值，必须显式调用 onSuccess/onError。
          // 故此处桥接：Promise resolve→onSuccess、reject→onError，并用 settled 去重，
          // 兼容「仅 resolve」「自行调用 onSuccess」「两者皆有」三种写法（对齐 vue3 http-request）。
          if (httpRequest) {
            uploadCfg.customRequest = (options: Record<string, unknown>) => {
              const opts = options as {
                onSuccess?: (res: unknown, file?: unknown) => void
                onError?: (err: unknown) => void
                file?: unknown
              }
              let settled = false
              const rawSuccess = opts.onSuccess
              const rawError = opts.onError
              const onSuccess = (res: unknown) => {
                if (settled) return
                settled = true
                rawSuccess?.(res, opts.file)
              }
              const onError = (err: unknown) => {
                if (settled) return
                settled = true
                rawError?.(err)
              }
              const ret = httpRequest({ ...options, onSuccess, onError })
              if (ret && typeof (ret as { then?: unknown }).then === 'function') {
                ;(ret as Promise<unknown>).then(onSuccess, onError)
              }
              return ret
            }
          }

          // EP show-file-list → ADV showUploadList；EP list-type → ADV listType
          if (uploadCfg['show-file-list'] !== undefined && uploadCfg.showUploadList === undefined) {
            uploadCfg.showUploadList = uploadCfg['show-file-list']
          }
          if (uploadCfg['list-type'] !== undefined && uploadCfg.listType === undefined) {
            uploadCfg.listType = uploadCfg['list-type']
          }
          // EP limit → ADV maxCount（ADV 用 maxCount 限制文件数，此前 limit 被静默忽略）
          if (uploadCfg.limit !== undefined && uploadCfg.maxCount === undefined) {
            uploadCfg.maxCount = uploadCfg.limit
          }
          delete uploadCfg.limit

          // 事件转换（对齐 vue3 Upload 分支：onXxx 形式）
          if (restRow.on) {
            for (const [key, handler] of Object.entries(restRow.on)) {
              // EP 的 on-exceed 在 ADV 无对应事件，透传 onExceed 会被当作无效 prop 静默忽略 —— 显式告警
              if (key === 'exceed') {
                console.warn(
                  '[es-plus] Upload 的 on-exceed 在 Ant Design Vue 无对应事件，已忽略；如需超限处理请用 ADV 的 beforeUpload / onChange'
                )
                continue
              }
              uploadCfg[toOnKey(key)] = handler
            }
          }

          // ── file-list 与 model 的双向绑定 ──
          //
          // 此前这个分支**连 fileList 都没绑**（`_model` 参数根本没用），上传成功后
          // model[prop] 仍是初始值 —— 表单提交上去是空的，且不报错。vue2 的实现一直是
          // 完整的（三个生命周期回调都 setNestedValue 写回），这里补齐到同水平。
          //
          // ADV 与 EP 的差异：ADV 把所有生命周期收敛成一个内部函数 onInternalChange
          // （upload/Upload.js 的 add 201 / success 222 / progress 233 / error 245 /
          // remove 268 四处调用），它统一走 props['onUpdate:fileList'] 抛出最新列表 ——
          // 绑这一个就覆盖增、改、错、删全部路径，不需要像 vue3 那样分别接管
          // onSuccess/onError/onRemove。注意它是 Function **prop**（interface.js:19
          // 的 `'onUpdate:fileList': functionType()`），不是 $emit 事件。
          //
          // 传 `[]` 而不是 undefined：ADV 内部对 fileList 直接做数组操作。
          const modelFileList = getNestedValue(model, row.prop)
          uploadCfg.fileList = Array.isArray(modelFileList) ? modelFileList : []

          // 用户若在 `on: { 'update:fileList': fn }` 里给了回调（上面的 toOnKey 循环
          // 原样放过该键），先取出来，避免下面的接管把它吃掉。
          const userOnUpdateFileList = uploadCfg['onUpdate:fileList'] as
            | ((list: unknown[]) => void)
            | undefined

          uploadCfg['onUpdate:fileList'] = (list: unknown[]) => {
            userOnUpdateFileList?.(list)
            // 换新数组引用而不是原地改：与 vue3/vue2 三端一致
            setNestedValue(model, row.prop, Array.isArray(list) ? [...list] : [])
          }

          // ADV Upload 插槽
          //
          // D2：**没有 triggerRender 时也必须给默认触发器**。ADV Upload 的可点击区就是
          // #default slot —— 不给她，`formtype: 'Upload'` 会渲染成一个看不见、点不到的
          // 控件（配置合法、零告警）。vue2 端一直有默认「选择文件」，三端因此不一致。
          // 文案走内置字典（`selectFile`），英文宿主不会拿到中文按钮。
          const slots: Record<string, (...args: unknown[]) => ReturnType<typeof hFn>> = {}
          // ADV Upload 触发区用 #default slot（ADV 无 #trigger，必要偏离）
          slots.default = () =>
            triggerRender
              ? triggerRender(hFn)
              : hFn(Button, { size: 'small', type: 'primary' }, () => resolveBuiltinText('selectFile'))
          if (fileRender) {
            // ADV itemRender 自定义文件项；onRemove 调用 actions.remove（ADV Upload 实例无 handleRemove）
            ;(uploadCfg as any).itemRender = ({ file, actions }: { file: Record<string, unknown>; actions?: { remove?: (file: unknown) => void } }) => {
              return fileRender(hFn, file, () => actions?.remove?.(file))
            }
          }

          return hFn(Upload, uploadCfg, slots)
        },
      ],
    ])

    const resolved = formPutList.get(normalizedType)
    if (!resolved && item.formtype) {
      warnUnknownFormType(String(item.formtype), String(item.prop ?? ''))
    }
    return resolved || (() => null)
  }

  return { formInputComponents }
}

/**
 * 未知 formtype 的告警（dev-only，按值去重）。
 *
 * 此前是 `formPutList.get(...) || (() => null)` —— 未知 formtype **静默**渲染成空，
 * 配置写错时只表现为「这个字段不见了」。三端统一告警，与 vue3 / vue2 保持一致。
 * 生产构建下 `import.meta.env.DEV` 为 false，不产生日志。
 *
 * 注意：本文件里另有两处 console.warn 是 Element→AntDV 属性映射的告警（属另一主题），
 * 不要把两者混为一谈 —— 那两处不覆盖「未知 formtype」。
 */
const warnedFormTypes = new Set<string>()
function warnUnknownFormType(formtype: string, prop: string): void {
  if (!import.meta.env.DEV || warnedFormTypes.has(formtype)) return
  warnedFormTypes.add(formtype)
  console.warn(
    `[es-plus] 未知的 formtype「${formtype}」${prop ? `（字段 ${prop}）` : ''}：该字段不会被渲染。` +
      `合法值：${VALID_FORM_TYPES.join(', ')}。`,
  )
}

// ─── DatePicker / TimePicker 渲染（共享逻辑） ────────────────
function renderDatePicker(hFn: typeof h, model: Record<string, unknown>, row: FormItemOption) {
  // 用 mergedRowAttrs：props.type 等同名配置也生效；attrs 同名键优先，
  // 故不会发生 props.type 污染 attrs.type 导致组件误判（回归守卫同下）。
  const attrs = mergedRowAttrs(row)
  const { component: DateComp, binding, picker, showTime, isRange } = resolveDatePickerComponent(attrs)
  const fmt = resolveValueFormat(attrs)
  const props: Record<string, unknown> = {
    ...rowPassThrough(row),
    [binding.prop]: toDayjsValue(getNestedValue(model, row.prop), fmt),
    [binding.event]: (val: unknown) => { setNestedValue(model, row.prop, fromDayjsValue(val, fmt)) },
  }
  if (picker) props.picker = picker
  if (showTime) props.showTime = true
  // EP valueFormat → ADV format
  if (props.valueFormat && !props.format) {
    props.format = props.valueFormat
  }
  // EP range placeholder → ADV：RangePicker 的 placeholder 必须是 [start, end] 数组，
  // 且无 start-placeholder/end-placeholder。单选 DatePicker 沿用 EP 的 placeholder 字符串。
  if (isRange) {
    const startPh = (attrs['start-placeholder'] ?? attrs.startPlaceholder) as string | undefined
    const endPh = (attrs['end-placeholder'] ?? attrs.endPlaceholder) as string | undefined
    if (startPh !== undefined || endPh !== undefined) {
      props.placeholder = [startPh ?? '', endPh ?? '']
    } else if (typeof props.placeholder === 'string') {
      props.placeholder = [props.placeholder, props.placeholder]
    }
  }
  // ADV DatePicker/RangePicker 不认 EP 的 type/start-placeholder/end-placeholder
  delete props.type
  delete props['start-placeholder']
  delete props.startPlaceholder
  delete props['end-placeholder']
  delete props.endPlaceholder
  return hFn(DateComp as any, props)
}

function renderTimePicker(hFn: typeof h, model: Record<string, unknown>, row: FormItemOption) {
  // 同 renderDatePicker：props 与 attrs 合并读取（attrs 同名优先）。
  const attrs = mergedRowAttrs(row)
  const isRange = attrs['is-range'] || attrs.isRange
  // ADV 4.x 的范围组件是独立导出的 TimeRangePicker（TimePicker.RangePicker 已不存在，
  // 旧写法会静默降级为单选 TimePicker）。对齐 renderDatePicker 的 RangePicker 用法。
  const TimeComp = isRange ? TimeRangePicker : TimePicker
  const fmt = resolveValueFormat(attrs)
  const props: Record<string, unknown> = {
    ...rowPassThrough(row),
    value: toDayjsValue(getNestedValue(model, row.prop), fmt),
    'onUpdate:value': (val: unknown) => { setNestedValue(model, row.prop, fromDayjsValue(val, fmt)) },
  }
  if (props.valueFormat && !props.format) {
    props.format = props.valueFormat
  }
  // EP range placeholder → ADV：与 renderDatePicker 对齐，TimeRangePicker 的
  // placeholder 必须是 [start, end] 数组，且不认 EP 的 start-placeholder/end-placeholder。
  if (isRange) {
    const startPh = (attrs['start-placeholder'] ?? attrs.startPlaceholder) as string | undefined
    const endPh = (attrs['end-placeholder'] ?? attrs.endPlaceholder) as string | undefined
    if (startPh !== undefined || endPh !== undefined) {
      props.placeholder = [startPh ?? '', endPh ?? '']
    } else if (typeof props.placeholder === 'string') {
      props.placeholder = [props.placeholder, props.placeholder]
    }
  }
  // ADV TimePicker 不认 EP 的 is-range/start-placeholder/end-placeholder，避免作为未知 attr 透传
  delete props['is-range']
  delete props.isRange
  delete props['start-placeholder']
  delete props.startPlaceholder
  delete props['end-placeholder']
  delete props.endPlaceholder
  return hFn(TimeComp as any, props)
}

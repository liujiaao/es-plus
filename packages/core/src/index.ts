/**
 * @es-plus/core 入口
 *
 * 框架无关核心层 —— 不依赖 vue / element-plus / element-ui，
 * 由 @es-plus/vue3 (Vue 3) 与 @es-plus/vue2 (Vue 2) 共同消费。
 *
 * 子路径导出与本入口保持同步：
 *   import { isObject } from '@es-plus/core/shared'
 *   import { isObject } from '@es-plus/core'    // 也可以
 */

// ─── 工具函数 ─────────────────────────────────────────────────
// locale 热切换的响应式桥工厂（三端 locale.ts 的单源，只读元数据 + 纯函数）
export {
  createReactiveLocaleBridge,
  type ReactiveLocaleBridgeDeps,
  type LocaleTickRef,
} from './locale-bridge.js'

export {
  isObject,
  isArray,
  isFunction,
  isString,
  isNumber,
  isEmpty,
  firstWordUpperCase,
  kebabToCamel,
  toPascalCase,
  findValueByKey,
  wrapPromise,
  getNestedValue,
  setNestedValue,
  parsePathSegments,
} from './shared.js'

// ─── 类型定义（跨渲染器契约 barrel，单一权威源）─────────────
// 所有跨渲染器契约类型统一从 ./public-types 透传，三个渲染器 index.ts
// 必须导出同名类型，由 scripts/check-type-exports.mjs 强制校验。
export type * from './public-types.js'
export { PUBLIC_CONTRACT_TYPES } from './public-types.js'
export type { PublicContractTypeName } from './public-types.js'

// ─── 全局配置 ─────────────────────────────────────────────────
export {
  configureEsPlus,
  getGlobalConfig,
  resetGlobalConfig,
  getLocaleVersion,
  subscribeLocaleChange,
  httpRequest,
  resolveHttpRequest,
  resolveComponentConfig,
  createGlobalConfigView,
  createComponentConfigView,
  resolveComponentDefaults,
  mergeComponentDefaults,
  mergeLayoutFormProps,
  resolveConfigProvider,
  resolveFieldOutputProvider,
  normalizeSectionConfig,
  normalizeEsPlusOptions,
} from './config.js'
// ─── 内置文案 / locale（W3-1）─────────────────────────────────
export {
  resolveBuiltinText,
  resolveLocaleName,
  getDefaultToolbarBtns,
  getDefaultRowBtns,
  ZH_CN_MESSAGES,
  EN_US_MESSAGES,
} from './locale.js'
export type { BuiltinTextKey, BuiltinMessages, LocaleOption } from './locale.js'
export type {
  EsPlusGlobalConfig,
  HttpRequestFn,
  EsTableGlobalConfig,
  EsFormGlobalConfig,
  EsTablePaginationLayout,
  ConfigProvider,
  FieldOutputMap,
  FieldOutputProvider,
} from './config.js'

// ─── 常量 ─────────────────────────────────────────────────────
export {
  VALID_FORM_TYPES,
  FORM_TYPE_ALIASES,
  SPECIAL_BTN_KEYS,
  BUILT_IN_BTN_KEYS,
  TABLE_CONTEXT_INJECT_KEY,
  OPERATION_COLUMN_PROP_SFC,
  OPERATION_COLUMN_PROP_CRUD_PAGE,
  VALID_CRUD_ACTIONS,
  DEFAULT_CONFIG_TABLE_OUT,
  CRUD_PAGE_BTN_CLICK_KEYS,
  CRUD_PAGE_DIALOG_KEYS,
  DEFAULT_TOOLBAR_BTNS,
  DEFAULT_ROW_BTNS,
} from './constants.js'
export type { FormTypeLiteral, CrudActionLiteral } from './constants.js'

// ─── 表单布局算法 ─────────────────────────────────────────────
export {
  getRowColsAlgorithm,
  shouldShowFoldButton,
  getBtnColSpan,
  applyFoldFlags,
} from './form-layout.js'
export type { RowLayoutInfo, FormLayoutResult } from './form-layout.js'

// ─── 表单分组容器（P1-3 第一期）：分桶规则单源，三端只画容器 ──────
export { groupFormItems, UNGROUPED_FORM_GROUP_KEY } from './form-groups.js'
export type { FormGroupItemLike, ResolvedFormGroup, FormGroupResult } from './form-groups.js'

// ─── 嵌套对象字段（P1-3 第二期）：一层摊平单源，三端只画标题 ──────
export {
  flattenFormItems,
  resolveNestedProp,
  isNestedFormHead,
  isNestedFormChild,
  pruneEmptyNestedContainers,
  NESTED_FORM_HEAD,
  NESTED_FORM_PARENT,
} from './form-nested.js'
export type { NestedFormItemLike, NestedRenderItem } from './form-nested.js'

// ─── EsCrudPage action 面解析（三端共用，AN-06）───────────────
export { resolveCrudActions, LEGACY_CRUD_ACTIONS, isRowButtonVisible } from './crud-actions.js'
export type { CrudActionsSource } from './crud-actions.js'

// ─── 表格高度计算（纯算法层，三端 use-table-resize 的单源）─────────────
export {
  parseTabHeight,
  computeTableHeight,
  DEFAULT_TABLE_HEIGHT,
  NEGATIVE_SLACK,
} from './table-height.js'
export type { TabHeightParse, TableHeightInput } from './table-height.js'

// ─── 无障碍（表单错误的 aria 关联，三端同一份 DOM 后处理）─────────────
export { wireFormItemA11y, assertClientSide } from './a11y.js'
export type { FormA11ySelectors } from './a11y.js'

// ─── 弹窗叠放顺序（D24：三端 es-dialog 共用一个号码池）───────────────
// 只保证「我们自己的 dialog 之间后开的在上」；不接管底层库的全局 z-index
// 上下文（与 popup 层级协调仍归库）。三端只做「打开取号 / 关闭归还」。
export { Z_INDEX_BASE, nextZIndex, releaseZIndex, resetZIndex } from './z-index.js'

// ─── 跨页选择 ─────────────────────────────────────────────────
export {
  createSelectionState,
  applySelectionChange,
  restoreSelectionForPage,
  clearAllSelection,
  wantsCrossPageSelection,
  mergeSelectedRows,
  removeSelectionByKeys,
  pruneSelectionForPage,
} from './table-selection.js'
export type { SelectionState, TableRefLike } from './table-selection.js'
// 跨页选择的**无渲染逻辑层**（三端 composable 的单源，注入 ref/nextTick）
export {
  createTableSelectionBridge,
} from './table-selection-bridge.js'
export type {
  TableSelectionBridge,
  TableSelectionBridgeDeps,
  SelectionTableRef,
  MaybeGetter,
} from './table-selection-bridge.js'

// ─── 分页请求判定 ─────────────────────────────────────────────
export { resolveKeepPage, computeBoundaryRollback } from './pagination.js'
export type { BoundaryRollbackInput, BoundaryRollbackResult } from './pagination.js'

// ─── 请求相关 ─────────────────────────────────────────────────
export {
  DEFAULT_CONFIG_FORM_FIELD_OUT,
  checkQueryFields,
  checkConfigTableOut,
  mapConfigTableOut,
  runQueryTableList,
  invokeListenToCallBack,
  type QueryTableListRunnerContext,
  CONFIG_FORM_FIELD_KEYS,
  CONFIG_TABLE_OUT_KEYS,
  configFormField,
  formatConfigOut,
  queryTableListMethod,
  httpRequestFormInstance,
  getEveryFormQueryField,
} from './request.js'
export type {
  RequestConfig,
  ConfigFormFieldOut,
  FormFieldOptionResult,
} from './request.js'

// ─── 字段/按钮解析 ────────────────────────────────────────────
export {
  filterVisibleFormItems,
  calculateAutoSpan,
  applyAutoSpan,
  splitButtonsByDirection,
  splitToolbarButtonsByCode,
  getButtonPosition,
  resolveButtonSide,
  checkPermissionValue,
  filterButtonsByPermission,
  normalizeButtonsHideState,
  resolveButtonDisabled,
  applyConfigTableOut,
  resolveItemValidateProps,
  resolveFormRules,
  matchHiddenCondition,
  compileHiddenCondition,
} from './field-resolver.js'

// ─── 表达式求值器（AI-16 底座：JSON 表达式 DSL）───────────────
// 零依赖、无 eval / new Function 的闭白名单求值器（JSONLogic 形态 / CEL 语义子集）。
// `isHidden` 的表达式形态由 field-resolver 委托此处求值；此处对外暴露求值器本身，
// 供宿主在代码侧静态求值（AI-07 联动将由它承载）。
// `looseEqual` 亦在此透出：AI-07 的「仅在变更时写回」判定（收敛终止的前提）
// 由渲染层在调用点完成，需与求值器同源的相等语义（严格 + 仅放宽 number↔string）。
export { evalExpr, validateExpr, ExprEvalError, isHiddenExpr, isExprNode, EXPR_OPS, looseEqual } from './expr.js'
export type { FieldHiddenExpr, FieldHiddenExprNode, FieldHiddenExprOp } from './types.js'

// ─── 字段联动规划器（AI-07：声明式 reactions，纯 JSON、无回调）────────
// 在 AI-16 求值器之上：显示派生（dataOptions/required/disabled）合入三端
// formItemListFilter；值回写（fulfill.value）由渲染层 model watcher 落盘。
// 本模块只读 model、从不写 model —— 响应式与写入均属渲染层。
export {
  resolveReactionOverlay,
  resolveReactionItem,
  buildReactionRequiredRule,
  resolveReactionValues,
  collectReactionDependencies,
} from './reactions.js'
export type { ReactionValue } from './reactions.js'
export type { FieldReaction, FieldReactionFulfill } from './types.js'
// 行泛型（D12 可增量部分）：类型辅助，运行时零成本，见 types.ts 的说明。
// 默认泛型参数是 `AnyRow`，因此既有代码不需要任何改动。
export type {
  AnyRow,
  RowPath,
  TableColumnOf,
  TableQueryResultOf,
  TableSelectionOf,
} from './types.js'

// ─── vxe 引擎纯函数（跨包共享）──────────────────────────────
export { buildFirstClassGridOptions } from './vxe-engine/index.js'

// ─── 声明式合并单元格（AI-23：跨端窄子集 mergeConfig.rowsBy）──
// 求值全在本模块，三端只做「取值 → 调用 → 交给各自组件」（el-table spanMethod /
// a-table customCell / vxe mergeMethod），故三端等价由构造保证。
export {
  buildColumnSpans,
  buildRowSpanMethod,
  resolveMergeConfig,
  normalizeSpanResult,
} from './merge-span.js'
export type { MergeConfig, MergeRow } from './merge-span.js'

// ─── 前置非数据列合成（AN-09：选择 / 序号 / 展开，五个列产出路径共用一个判据）──
export {
  synthesizeLeadingColumns,
  buildLeadingColumns,
  leadingColumnToTableColumn,
  LEADING_COLUMN_ORDER,
  LEADING_COLUMN_DEFAULTS,
  OPERATION_COLUMN_PROPS,
  isOperationColumn,
} from './table-columns.js'
export type { LeadingColumnSpec, LeadingColumnType } from './table-columns.js'

// ─── 表格单元格「码值 → 展示」解析（TableColumn.dataOptions，三端 × 各引擎同规）──
export { findTableDataOption, resolveTableCellDisplay } from './table-cell.js'
export type { TableCellDisplay } from './table-cell.js'

// ─── 表单详情模式（W3-3）：只读展示解析单源，三端只渲染文本 ──────
export { resolveFormDetailText, formatDetailDate } from './form-detail.js'
export {
  VXE_ONLY_TABLE_KEYS,
  findVxeOnlyKeysOutsideVxe,
  warnVxeOnlyKeysOutsideVxe,
  __resetVxeOnlyWarnings,
} from './table-engine-keys.js'
export type { VxeOnlyTableKey } from './table-engine-keys.js'

// ─── 表格内部键单源（P2-1）：三端都剥掉、不透传到底座表格的公共键 ──────
export {
  BASE_TABLE_INTERNAL_KEYS,
} from './table-internal-keys.js'
export type { BaseTableInternalKey } from './table-internal-keys.js'

// ─── 列筛选（W3-2）：本地匹配语义单源，三端各引擎只做签名适配 ──────
export {
  normalizeFilterMode,
  matchesColumnFilter,
  columnFilterKey,
  hasColumnFilters,
  withAutoFilters,
  buildColumnFilterMethod,
} from './table-filter.js'

// ─── 默认引擎 CSV 导出兜底（`exportData()` 在 el-table / a-table 上没有实现）──
export {
  buildCsv,
  downloadCsv,
  ensureCsvExtension,
  exportTableCsv,
  isCsvExportableColumn,
} from './csv.js'
export type { BuildCsvOptions, CsvColumnLike, TableCsvExportParams } from './csv.js'

// ─── 服务端排序契约（`tableOptions.sortParam`，三端窄子集）──────────────
// 排序状态机与参数拼装全在本模块，三端只做「存状态 → 请求时调 buildSortParams →
// 表头变化时重取」，故三端等价由构造保证。
export {
  DEFAULT_SORT_PARAM_NAMES,
  resolveSortParam,
  normalizeSortOrder,
  toTableSortState,
  sameSortState,
  seedSortState,
  buildSortParams,
} from './table-sort.js'
export type { SortParamNames, SortParamOption, TableSortOrder, TableSortState } from './table-sort.js'

// ─── 行内编辑提交归一（`cell-edit` 载荷，三端同一求值点）───────────────
// 三份 vxe 引擎只做「进会话拍快照 / 出会话比一遍」，判定全在 table-edit。
export { resolveEditProp, snapshotEditRow, diffEditRow } from './table-edit.js'

// ─── vxe 打印辅助（纯 DOM 字符串变换，三端共享）───────────────
export { patchHtmlRowSpans } from './vxe-print.js'

// ─── 向后兼容适配层 ──────────────────────────────────────────
export {
  normalizeFormType,
  resolveFormLayProps,
  toCssSize,
  getCallback,
  normalizeFormItem,
  normalizeFormItemList,
  filterBtnProps,
  BTN_ORCHESTRATION_KEYS,
} from './compat.js'
// compat 中的 getButtonPosition/isButtonLeft/isButtonRight 也在 field-resolver 中导出
export {
  getButtonPosition as resolveButtonPosition,
  isButtonLeft,
  isButtonRight,
} from './compat.js'
// 行点击 vs 行内交互控件的边界（三端共用；见 dom-interactive.ts 头注）
export { isInteractiveEventTarget } from './dom-interactive.js'

// ─── 产物运行时契约 + 组合接线 / 运行时（P0-3：与 shared 生成器单源）───────
export { ARTIFACT_RUNTIME, RUNTIME_ARTIFACT_KINDS, runtimeOf } from './artifact-runtime.js'
export type {
  ArtifactRuntimeContract,
  ArtifactSuccessContract,
  RuntimeArtifactKind,
  SuccessKind,
} from './artifact-runtime.js'
export {
  COMPOSITION_BEHAVIORS,
  COMPOSITION_NODE_ID_RE,
  COMPOSITION_ROLE_RE,
  camelOf,
  deriveCompositionWiring,
  pascalOf,
  validateCompositionDescriptors,
} from './composition-wiring.js'
export type {
  CompositionBehavior,
  CompositionFaces,
  CompositionNodeDescriptor,
  CompositionWiringInput,
  CompositionWiringResult,
  CompositionWire,
} from './composition-wiring.js'
export { useComposition, compositionChannelsOf } from './composition-runtime.js'
export type {
  CompositionDialogComponentNode,
  CompositionDialogComposableNode,
  CompositionFormNode,
  CompositionOpenOptions,
  CompositionRefLike,
  CompositionRowActionPayload,
  CompositionDebugDispatch,
  CompositionDebugRoute,
  CompositionDebugSnapshot,
  CompositionRuntimeNode,
  CompositionRuntimeResult,
  CompositionRuntimeWireInput,
  CompositionTableNode,
  UseCompositionOptions,
} from './composition-runtime.js'

// ─── P1-1a：单一 CrudPageIR（es-plus.crud@4）+ 与 CrudPageSchema 的双向投影 ───
export {
  CRUD_PAGE_IR_CONTRACT,
  validateCrudIR,
  toCrudPageSchema,
  fromCrudPageSchema,
  resolveCrudRequest,
  runCrudIrWrite,
  bindCrudIrSchema,
} from './crud-ir.js'
export type {
  CrudActionName,
  CrudApiParams,
  CrudButtonSpec,
  CrudDataOption,
  CrudDialogButtonSpec,
  CrudDialogSpec,
  CrudFieldRule,
  CrudFieldSpec,
  CrudFormLayout,
  CrudHostSpec,
  CrudHttpMethod,
  CrudIrBindHooks,
  CrudIrWriteOptions,
  CrudIrWriteResult,
  CrudOperationColumnSpec,
  CrudPageIR,
  CrudProjectionLoss,
  CrudRequestBody,
  CrudRequestContext,
  CrudRequestOnSuccess,
  CrudRowButtonSpec,
  CrudTableButtonSpec,
  FromCrudPageSchemaOptions,
  FromCrudPageSchemaResult,
  JsonValue,
  RequestSpec,
  ResolvedCrudRequest,
  ToCrudPageSchemaResult,
} from './crud-ir.js'

// ─── P1-2a：defineCrudService（接后端三件套 + 错误三通道收敛） ───
export { CrudServiceError, defineCrudService } from './crud-service.js'
export type {
  CrudResponseMapping,
  CrudService,
  CrudServiceAction,
  CrudServiceEndpoints,
  CrudServiceErrorInit,
  CrudServiceErrorKind,
  CrudServiceOptions,
  CrudServiceRequest,
  CrudServiceTransport,
} from './crud-service.js'

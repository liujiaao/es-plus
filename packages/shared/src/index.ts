export { generateCrudConfig, generateCode, type GeneratedConfig } from './crud-engine.js'
export { generateScaffold, generateAppEntry } from './scaffold-generator.js'
export { generateCrudSchema, type CrudSchemaResult } from './schema-generator.js'
export { FORM_TYPES, COMPONENT_LIST, type ComponentName } from './constants.js'
export {
  createSchemaValidator,
  validateConfig,
  listAvailableSchemas,
  getSchemasLoadFailure,
  type ValidationResult,
} from './schema-validator.js'
export {
  generateFromConfig,
  type GenerateFromConfigOptions,
  type StructuredCrudConfig,
  type StructuredGenerateResult,
} from './structured-generator.js'
// P2-2：esplus.verify@1（MCP verify_artifact 与 CLI verify 共用同一份裁判）
export {
  VERIFY_ARTIFACT_CONTRACT,
  verifyArtifact,
  type VerifyArtifactInput,
  type VerifyCheck,
  type VerifyArtifactResult,
} from './verify-artifact.js'
// W1：可验证交付证据包（es-plus.evidence@1）
export {
  EVIDENCE_CONTRACT,
  evidenceCommandSchema,
  evidenceFileSchema,
  evidenceReportSchema,
  validateEvidenceReport,
  type EvidenceCommand,
  type EvidenceFile,
  type EvidenceReport,
} from './evidence.js'
// W3：第一公里 intake（抽取在外、裁判在库）
export {
  SPEC_INVENTORY_CONTRACT,
  SPEC_SOURCE_KINDS,
  validateSpecInventory,
  classifySpecInventory,
  type SpecSourceKind,
  type SpecEvidence,
  type SpecInventorySource,
  type SpecPage,
  type SpecInventory,
} from './spec-inventory.js'
export {
  DESIGN_TRANSCRIPT_CONTRACT,
  DESIGN_SOURCE_KINDS,
  validateDesignTranscript,
  designTranscriptToCandidates,
  type DesignSourceKind,
  type DesignControl,
  type DesignSlot,
  type DesignRegion,
  type DesignScreen,
  type DesignTranscript,
  type DesignCandidates,
} from './design-transcript.js'
// P1-1c：StructuredCrudConfig → CrudPageIR（:ir 运行时 / 生成器 IR 出口）
export { crudIrFromConfig, type CrudIrFromConfigResult } from './crud-ir-from-config.js'
export {
  buildCrudHostFromConfig,
  crudIrFromSchema,
  type CrudIrHostResult,
} from './crud-ir-host.js'
// P1-3a：handoff@1 —— 托管分区（managed / host）+ 重生成保留宿主区（MCP 接线在 P1-3b）
export {
  HANDOFF_CONTRACT,
  HANDOFF_META_MARK,
  HANDOFF_HOST_TOOLBAR,
  HANDOFF_MANAGED_PAGE,
  HANDOFF_MANAGED_SCHEMA,
  HandoffError,
  applyHandoff,
  claimRegion,
  ejectPage,
  extractHostRegions,
  handoffHash,
  insertHostRegion,
  inspectHandoff,
  readHandoffMeta,
  regionFreeCode,
  writeHandoffMeta,
  type ApplyHandoffInput,
  type ApplyHandoffResult,
  type ClaimRegionResult,
  type EjectPageResult,
  type HandoffErrorCode,
  type HandoffFile,
  type HandoffFileMeta,
  type HandoffHostRegion,
  type HandoffInspection,
  type HandoffMeta,
  type HandoffRegion,
} from './handoff.js'
// P1-2b：actionsDetail → 显式动作请求表（生成器 / IR 写请求面共用）
export {
  normalizeActionRequest,
  planActionRequests,
  type ActionRequestPlan,
} from './action-requests.js'
// P1-2a：defineCrudService 从 core 再导出（三件套 + 错误三通道收敛）
export { CrudServiceError, defineCrudService } from '@es-plus/core'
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
} from '@es-plus/core'
// W4 回读闭环：生成物的出处（`__esPlusSource`）—— 构造 + 解压。`read_page` 工具与
// 生成器共用同一份实现；浏览器端（站点内联预览）也可 import，无 node 依赖。
export {
  buildPageSource,
  readPageSource,
  stripPageSourceArtifact,
  configToSurfaces,
  type ConfigToSurfacesResult,
  PAGE_SOURCE_CONTRACT,
  PAGE_SOURCE_KEY,
  PAGE_SOURCE_MARK,
  COMPOSITION_SOURCE_CONTRACT,
  COMPOSITION_SOURCE_MARK,
  buildCompositionSource,
  compositionSourceLine,
  readCompositionSource,
  type EsPlusPageSource,
  type EsPlusLossyEntry,
  type EsPlusCompositionSource,
  type CompositionSourceRead,
  type ReadPageSourceResult,
  type BuildPageSourceInput,
} from './page-source.js'
// 预览边界（事实声明）：配置里声明了、但实时预览画不出来 / 需宿主补一步的特性。
// 站点预览与 MCP 工具摘要共用这一份判据 —— 不能在各自的 UI 里另写一遍白名单。
export { describeUnrenderedFeatures } from './preview-hints.js'
// AN-22:顶层键 × mode 的发射账本（生成器消费；check:render-plan 对账）
export {
  buildRenderPlan,
  RENDER_PLAN_CONTRACT,
  type RenderDisposition,
  type RenderMode,
  type RenderPlan,
  type RenderPlanEntry,
  type RenderPlanKey,
} from './render-plan.js'
// AN-15:宿主前置清单（httpRequest / permission / t / JSX / UI 库）—— 生成物与 scaffold_page 共用
export {
  buildPreflight,
  buildScaffoldPreflight,
  checkPreflightShape,
  formatPreflight,
  type PreflightId,
  type PreflightCarrier,
  type PreflightInput,
  type PreflightItem,
  type PreflightReport,
  type PreflightShapeIssue,
} from './preflight.js'
// AN-15③:宿主入口静态检查（doctor_page）—— 字面量扫描，三态 ok/missing/unverified
export {
  doctorPage,
  formatDoctor,
  type DoctorFinding,
  type DoctorInput,
  type DoctorReport,
  type DoctorStatus,
} from './doctor.js'
export {
  StructuredCrudConfigSchema,
  SurfaceFieldSchema,
  DialogBlockOptionsSchema,
  normalizeTableBtn,
  type StructuredCrudConfigInput,
} from './structured-config.schema.js'
// AN-08:未知键判定(沿 Zod 形状只读收集)+ 宽松入口归一(有据可查的别名/搬迁)
export {
  collectUnknownKeys,
  suggestKey,
  levenshtein,
  formatUnknownKey,
  isExtensionKey,
  type UnknownKeyFinding,
} from './unknown-keys.js'
export { normalizeConfig, type ConfigRename, type NormalizeConfigResult } from './normalize-config.js'
// AN-24：确定性修复环（schema 驱动、只做有据可查的修复；与 validate 分离）
export {
  repairConfig,
  type ConfigRepair,
  type ConfigRepairKind,
  type RepairConfigResult,
} from './repair-config.js'
// Wave 3 · A1：唯一配置准备管线（normalize → 有界 repair → 严格校验），四个宿主共用
export { prepareConfig, type PreparedConfig } from './prepare-config.js'
// Wave 3 · B1：NL 证据表（单一出处）+ 需求覆盖对账（确定性、不调模型）
export {
  extractSurfaceList,
  listMentions,
  listMentionsStrict,
  statesSurface,
  sentencesOf,
  clausesOf,
  controlEvidence,
  detectVerbs,
  COVERAGE_SURFACES,
  VERB_CUES,
  FORM_TYPE_CUES,
  CONSTRAINT_CUES,
  type SurfaceName,
} from './nl-evidence.js'
export {
  extractRequirements,
  checkRequirementCoverage,
  summarizeCoverage,
  coverageTargetOfConfig,
  type RequirementKind,
  type RequirementItem,
  type CoverageTarget,
  type CoverageResult,
} from './requirement-coverage.js'
// Wave 3 · B2：欠定预算（模型替用户做了哪些决定）
export {
  assessUndetermined,
  surfaceEntriesOfConfig,
  surfaceEntriesOfIntent,
  type Assumption,
  type AssumptionReason,
  type SurfaceEntry,
  type UndeterminedField,
} from './undetermined.js'
// Wave 3 · P0/P2：请求形状检测（整页 CRUD vs 独立表单/表格/弹窗）——
// 站点回退拦截与生成后对账共用；纯字符串规则，无模型依赖。
export {
  detectRequestShape,
  fragmentNeedsModelMessage,
  shapeMismatchWarning,
  isFragmentShape,
  type RequestShape,
  type ShapeVerdict,
} from './intent-shape.js'
// 组合层:三面字段表 → 一份合法 StructuredCrudConfig（含表格的子集走 generateFromConfig）
export {
  composeCrudConfig,
  type ComposeCrudInput,
  type ComposeResult,
  type SurfaceField,
} from './compose-crud-config.js'
// 摄取层:结构化 schema(OpenAPI / JSON Schema / 样例 JSON)→ 字段表 → composeCrudConfig
export {
  ingestSchema,
  defaultFormtypeForType,
  INGEST_FORM_TYPES,
  type SchemaKind,
  type IngestResult,
  type TypeDescriptor,
} from './schema-ingest.js'
// 摄取 → 草稿：MCP `ingest_schema` 与 CLI `es-plus ingest` 共用同一份实现（占位符/告警文案不得漂）
export {
  buildIngestDraft,
  INGEST_KINDS,
  type BuildIngestDraftInput,
  type BuildIngestDraftResult,
} from './ingest-draft.js'
// 精修层(B3):两份 StructuredCrudConfig 的结构化差异 —— refine_config 工具 + eval 收敛判定旁证
export {
  diffConfig,
  summarizeDiff,
  type ConfigDiff,
  type FieldChange,
  type FieldAttrChange,
} from './config-diff.js'
// P2-1：配置级 JSON-Patch 子集（patch@1）+ SHA-256 内容哈希（浏览器安全）
export {
  CONFIG_PATCH_CONTRACT,
  applyConfigPatch,
  configHash,
  configRegionHashes,
  type ConfigPatchError,
  type ConfigPatchErrorCode,
  type ConfigPatchFieldDiff,
  type ConfigPatchOpName,
  type ConfigPatchOperation,
  type ConfigPatchResult,
} from './config-patch.js'
export { sha256Hex, stableStringify } from './content-hash.js'
// 生产安全网(C2·A3):确定性前门校验 —— 权威 Zod 判定 + 结构化错误/建议(只判不改、无模型)
export {
  validateAndRepair,
  codeTableWarnings,
  formatIssuePath,
  zodIssuesToResult,
  type ZodIssueLike,
} from './validate-and-repair.js'
// 生成前/后的确定性反馈文案（语义告警 + 校验失败正文）—— 前门与场景路由器共用
export { buildSemanticWarnings, formatValidationError } from './config-feedback.js'
// 片段发射层:独立 es-form / es-table / useDialog（不含表格的子集 + 与原生/第三方混排）
export {
  generateFormBlock,
  generateTableBlock,
  generateDialogBlock,
  type FragmentResult,
  type FormBlockInput,
  type TableBlockInput,
  type TableRowButton,
  type DialogBlockInput,
  // Wave 4：独立场景的完整配置类型 + 容器级数据子集
  type EsTableConfig,
  type EsFormConfig,
  type EsDialogConfig,
  type TableBlockOptions,
  type EsTablePagination,
  type EsFormLayout,
} from './fragment-generator.js'
export {
  buildNlToConfigSystemPrompt,
  NL_TO_CONFIG_FEWSHOT,
  type NlToConfigFewShot,
} from './ai-nl-to-config-prompt.js'
// 目标框架定义 + Vue 2/Vue 3 代码改写工具（供 CLI / MCP / 外部集成消费）
export {
  type TargetFramework,
  type CodegenContext,
  DEFAULT_TARGET,
  getEsPlusPackageName,
  getElementPackageName,
  buildElementImport,
  mapElementNameToV2,
  rewriteElementUsage,
  rewriteVModelSync,
  transformScriptSetupToOptions,
} from './target.js'
// 能力矩阵（AN-09）：key × target × 支持级别，生成器据此发 target 级告警
export {
  type CapabilityTarget,
  type CapabilityLevel,
  type CapabilityCell,
  type CapabilityEntry,
  CAPABILITY_TARGETS,
  CAPABILITIES,
  capabilityOf,
  capabilityLevel,
  capabilityWarnings,
} from './capability.js'
export * from './contract.js'
// 场景注册表（AI 全场景单一真源）：场景 → 产物 → 入口 → 评测腿 → 运行时见证。
// 单独子路径 `@es-plus/shared/scene` 亦可用；barrel 导出方便 MCP / CLI / eval 直接消费。
export * from './scene/index.js'
// 场景发射层（P2）：ScenePlan → 既有发射器的确定性落地。只从 barrel 导出，
// **不**进 `@es-plus/shared/scene` —— 场景元数据的消费者（eval/守卫）不该被拉进生成器。
export * from './scene/emit.js'
// R6：`surfaces` 意图 → `StructuredCrudConfig` 的确定性逆函数（`configToSurfaces` 的反向）。
// emit 与出处度量共用这一份实现。
export * from './scene/surfaces-to-config.js'
// 组合契约（P6b）：多节点装配 + `Page.vue` 胶水。与 emit 同理只从 barrel 导出 ——
// 它会拉进生成器，不能让「只要场景常量」的消费者（eval / 守卫）被动加载。
export * from './scene/composition.js'
export * from './scene/composition-v4.js'
export * from './scene/composition-v4-emit.js'

// 教学单源（A33）：formtype 决策规则由 prompt 与 schema.describe() 共用；
// 导出它同时也是「单源可被独立断言」的前提（check:eval-prompt / prompt-teaching.test）。
export {
  FORM_CONTROL_RULES,
  FORM_CONTROL_EXCEPTION,
  formControlTeachingLines,
  FORM_TYPE_DESCRIBE,
} from './teaching/form-controls.js'
export type { FormControlRule } from './teaching/form-controls.js'
// few-shot 版本/指纹（A37）：写进 prompt 头部，宿主与评测都能读。
export { FEW_SHOT_VERSION, fewShotFingerprint, fnv1aHex8, fewShotMetaLine } from './teaching/few-shot-meta.js'
// 教学单源（A33 块 B8：列宽 / formLayout）
export {
  SPAN_TEACHING_FULL,
  SPAN_DESCRIBE_QUERY_SPAN,
  SPAN_DESCRIBE_FORM_SPAN,
  SPAN_DESCRIBE_FORM_LAYOUT,
  SPAN_SHARED_ANCHORS,
} from './teaching/span.js'
// 教学单源（A33 块 B5：表格结构 merge/tree/expand）
export {
  MERGE_CONFIG_TEACHING,
  TREE_CONFIG_TEACHING,
  EXPAND_CONFIG_TEACHING,
  MERGE_ROWS_BY_DESCRIBE,
  MERGE_CONFIG_DESCRIBE,
  TREE_CHILDREN_FIELD_DESCRIBE,
  EXPAND_TITLE_DESCRIBE,
  TABLE_STRUCTURE_SHARED_ANCHORS,
} from './teaching/table-structures.js'
// 教学单源（A33 块 B2：弹窗底座数据键）
export {
  DIALOG_BASE_TEACHING,
  SHOW_CLOSE_DESCRIBE,
  DESTROY_ON_CLOSE_DESCRIBE,
  MODAL_DESCRIBE,
  CLOSE_ON_CLICK_MODAL_DESCRIBE,
  CLOSE_ON_PRESS_ESCAPE_DESCRIBE,
  HIDDEN_FULL_BTN_DESCRIBE,
  APPEND_TO_DESCRIBE,
  CACHE_KEY_DESCRIBE,
  IS_DRAGGABLE_DESCRIBE,
  DIALOG_MAX_HEIGHT_DESCRIBE,
  DIALOG_FULLSCREEN_DESCRIBE,
  IS_HIDDEN_FOOTER_DESCRIBE,
  DIALOG_BASE_SHARED_ANCHORS,
} from './teaching/dialog.js'
// 教学单源（A33 块 B3：按钮面）
export {
  TOOLBAR_PLACEMENT_TEACHING,
  TWO_BUTTON_SURFACES_TEACHING,
  TABLE_BTNS_ONLY_NAMED_TEACHING,
  BUTTON_BINDING_TEACHING,
  TOOLBAR_BTNS_DESCRIBE,
  TABLE_BTNS_DESCRIBE,
  OPERATION_COLUMN_DESCRIBE,
  BTN_POSITION_DESCRIBE,
  BTN_CODE_DESCRIBE,
  BUTTONS_SHARED_ANCHORS,
} from './teaching/buttons.js'
// 教学单源（A33 块 B4：列与筛选）
export {
  COLUMNS_ESCAPE_HATCH_TEACHING,
  COLUMN_FILTERS_TEACHING,
  COLUMNS_DESCRIBE,
  COLUMN_PROP_DESCRIBE,
  COLUMN_TYPE_DESCRIBE,
  COLUMN_GROUPS_DESCRIBE,
  COLUMNS_SHARED_ANCHORS,
} from './teaching/columns.js'
// 教学单源（A33 块 B9：权限门控）
export { PERMISSION_VALUE_TEACHING, PERMISSION_VALUE_DESCRIBE, COLUMN_PERMISSION_VALUE_DESCRIBE, PERMISSION_SHARED_ANCHORS } from './teaching/permission.js'
// 教学单源（A33 块 B6：字段联动）
export {
  REACTIONS_TEACHING,
  FULFILL_REQUIRED_TEACHING,
  ISHIDDEN_TEACHING,
  REACTIONS_DESCRIBE,
  ISHIDDEN_DESCRIBE,
  REACTION_REQUIRED_DESCRIBE,
  REACTION_DISABLED_DESCRIBE,
  REACTION_VALUE_DESCRIBE,
  REACTION_DATA_OPTIONS_DESCRIBE,
  REACTIONS_SHARED_ANCHORS,
} from './teaching/reactions.js'
// 教学单源（A33 块 B1：三区归属）
export { THREE_AREAS_TEACHING, IN_QUERY_DESCRIBE, IN_TABLE_DESCRIBE, IN_FORM_DESCRIBE, THREE_AREAS_SHARED_ANCHOR_PAIRS } from './teaching/three-areas.js'
// 教学单源（A33 块 B10a：嵌套对象分区）
export { CHILDREN_TEACHING, CHILDREN_DESCRIBE, CHILDREN_SHARED_ANCHORS } from './teaching/children.js'
// 教学单源（A33 块 B10b：vxe 行内编辑 + render 契约）
export {
  INLINE_EDITING_TEACHING,
  RENDER_CONTRACT_TEACHING,
  VXE_COLUMN_CONFIG_TEACHING,
  TABLE_EDIT_CONFIG_DESCRIBE,
  FIELD_RENDER_DESCRIBE,
  EDIT_RENDER_PROPS_DESCRIBE,
  TABLE_VXE_SHARED_ANCHORS,
} from './teaching/table-vxe.js'


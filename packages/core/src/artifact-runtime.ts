/**
 * 产物运行时契约 —— 片段「挂上页面之后能做什么」的单一真源。
 *
 * 历史位置：此前这份契约住在 `@es-plus/shared/src/scene/runtime.ts`。P0-3 起下移到
 * `@es-plus/core`：
 *
 *   - `useComposition`（运行时组合 SDK）需要与生成器**共用同一份**通道词表与校验；
 *     `@es-plus/shared` 依赖生成器重依赖（ajv / esbuild / zod），`@es-plus/vue3` 不能
 *     为了复用一张表去依赖它；
 *   - core 是零依赖底座，三端渲染器都已依赖它，下移后 `useComposition` 与生成器读的是
 *     同一张 `ARTIFACT_RUNTIME`（shared 的 `scene/runtime.ts` 只做再导出）。
 *
 * 契约不是文档，是**被见证**的断言：每一条都必须在生成器产物里真的出现
 * （`scripts/check-artifact-runtime.mjs` 静态断言），并在三端运行时真的可用。
 *
 * 四类组合接线都建立在这张表上：
 *
 *   1. `table` 的 `row-action` → 宿主 `dialog.open(title, row)`
 *   2. `form` 的 `submit`（校验通过才发）→ 宿主保存
 *   3. `form` 的 `query` → 宿主 `table.reload()`（新搜索回第 1 页）
 *   4. `dialog` 的 `onSuccess` → 宿主在 `onSuccess` 里 `table.refresh()`
 */

/** 本契约覆盖的产物形态（与 shared 的 `ARTIFACT_KINDS` 同集；core 不反向依赖 shared）。 */
export const RUNTIME_ARTIFACT_KINDS = [
  'crud-page',
  'table',
  'form',
  'dialog-composable',
  'dialog-component',
] as const
export type RuntimeArtifactKind = (typeof RUNTIME_ARTIFACT_KINDS)[number]

/** 「提交成功」的通知通道类型：事件（片段自派发）/ 回调（open 的第三参）/ 无。 */
export type SuccessKind = 'event' | 'callback' | 'none'

export interface ArtifactSuccessContract {
  kind: SuccessKind
  /** `kind !== 'none'` 时的通道名；`none` 时省略。 */
  name?: string
}

export interface ArtifactRuntimeContract {
  /**
   * 宿主通过模板 ref（vue3/antdv `defineExpose`、vue2 setup return）可拿到的一切：
   * 方法**和数据**。`form.model` 是 reactive 数据，不是可调用方法。
   */
  expose: readonly string[]
  /**
   * `expose` 里**可被当方法调用**的子集。
   *
   * `expose` 回答「宿主能拿到什么」，`invokable` 回答「接线能调用什么」，两者不可
   * 互相替代。不变式（`check-artifact-runtime` 断言）：`invokable ⊆ expose`。
   */
  invokable: readonly string[]
  /** 片段组件向宿主派发的事件（三端同一套名字）。 */
  emits: readonly string[]
  /** 提交成功通道。 */
  success: ArtifactSuccessContract
}

/**
 * 五种 artifact 的运行时契约。
 *
 * `crud-page` 刻意是空契约：整页的能力由 `CrudPageSchema` 声明（表格/表单/弹窗的
 * 行为都已编码进 schema），生成物不向宿主二次暴露片段式方法。
 */
export const ARTIFACT_RUNTIME: Readonly<Record<RuntimeArtifactKind, ArtifactRuntimeContract>> = Object.freeze({
  'crud-page': Object.freeze({
    expose: Object.freeze([]),
    invokable: Object.freeze([]),
    emits: Object.freeze([]),
    success: Object.freeze({ kind: 'none' }),
  }),
  table: Object.freeze({
    expose: Object.freeze(['refresh', 'reload']),
    invokable: Object.freeze(['refresh', 'reload']),
    emits: Object.freeze(['row-action']),
    success: Object.freeze({ kind: 'none' }),
  }),
  form: Object.freeze({
    expose: Object.freeze(['model', 'validate', 'resetFields']),
    invokable: Object.freeze(['validate', 'resetFields']),
    emits: Object.freeze(['submit', 'query', 'reset']),
    success: Object.freeze({ kind: 'event', name: 'submit' }),
  }),
  'dialog-composable': Object.freeze({
    expose: Object.freeze(['open']),
    invokable: Object.freeze(['open']),
    emits: Object.freeze([]),
    success: Object.freeze({ kind: 'callback', name: 'onSuccess' }),
  }),
  'dialog-component': Object.freeze({
    expose: Object.freeze(['open', 'close']),
    invokable: Object.freeze(['open', 'close']),
    emits: Object.freeze([]),
    success: Object.freeze({ kind: 'callback', name: 'onSuccess' }),
  }),
})

export function runtimeOf(kind: RuntimeArtifactKind): ArtifactRuntimeContract {
  const contract = ARTIFACT_RUNTIME[kind]
  if (!contract) throw new Error(`未知 artifact 形态：${kind}`)
  return contract
}

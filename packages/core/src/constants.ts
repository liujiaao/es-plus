/**
 * 框架无关的常量定义。
 *
 * **数据常量由生成器产出**（Wave 3·C1）：`contract.generated.ts` 从
 * `packages/shared/src/contract.ts` 的运行时导出生成，`npm run contract:sync` 重生成、
 * `npm run contract:check` 在 CI 里防止漂移。手写部分只剩：
 *
 *   1. `normalizeFormType` —— 行为（不是数据）；
 *   2. `TABLE_CONTEXT_INJECT_KEY` —— core 独有（provide/inject key）。
 *
 * 为什么是生成而不是 import：`@es-plus/core` 必须保持零依赖（它会被打进 vue2/vue3/antdv
 * 三个渲染器的产物），而 `@es-plus/shared` 依赖 ajv + zod。生成的是**源码**，
 * 因而既拿到单一真源，又不把重依赖拖进用户的应用包。
 *
 * 维护规则：
 * 1. 改契约常量 → 改 `packages/shared/src/contract.ts`，再跑 `npm run contract:sync`；
 *    手改 `contract.generated.ts` 会被 `contract:check` 当场拒掉。
 * 2. 这里只能存放"无副作用、无 Vue/Element 依赖"的纯常量与纯函数。
 * 3. `check:schema-contract` 仍保留：它从**运行时导出**深比较 core 与 shared，
 *    是生成链路之外的独立交叉验证（防止生成器本身写错）。
 */
import {
  FORM_TYPE_ALIASES,
  VALID_CRUD_ACTIONS,
  VALID_FORM_TYPES,
} from './contract.generated.js'

export * from './contract.generated.js'

/**
 * 将 FormType 归一化为 PascalCase
 * 旧写法（如 'datePicker'）会被转换为推荐写法（'DatePicker'），
 * 未知值原样返回。
 */
export function normalizeFormType(type: string): string {
  return FORM_TYPE_ALIASES[type] ?? type
}

/** 由 VALID_FORM_TYPES 推导的字面量联合类型 */
export type FormTypeLiteral = (typeof VALID_FORM_TYPES)[number]

/** 由 VALID_CRUD_ACTIONS 推导的字面量联合类型 */
export type CrudActionLiteral = (typeof VALID_CRUD_ACTIONS)[number]

/**
 * EsForm ↔ EsTable 联动的 provide/inject 上下文 key
 * 历史上拼写为 'getTableInstantce'（Instance 拼错），现统一为正确拼写并收敛到常量，
 * 避免三端各自硬编码字符串再次漂移。
 */
export const TABLE_CONTEXT_INJECT_KEY = 'getTableInstance' as const

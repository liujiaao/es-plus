/**
 * 产物运行时契约的兼容入口。
 *
 * P0-3 起单一真源在 `@es-plus/core` 的 `artifact-runtime.ts`：`useComposition`（core）
 * 与生成器（shared）必须共用同一张 `ARTIFACT_RUNTIME`，而 `@es-plus/vue3` 不能为了
 * 一张表依赖带 ajv/esbuild/zod 的 shared。本文件保留原导入路径做再导出。
 */
export {
  ARTIFACT_RUNTIME,
  RUNTIME_ARTIFACT_KINDS,
  runtimeOf,
  type ArtifactRuntimeContract,
  type ArtifactSuccessContract,
  type RuntimeArtifactKind,
  type SuccessKind,
} from '@es-plus/core'

/**
 * `es-plus.evidence@1` —— 可验证交付的证据包契约。
 *
 * 为什么需要它：
 *   - `verify_artifact`（MCP）只判结构（`esplus.verify@1`），不编译；`compileLog` 由宿主提供。
 *   - 当宿主把「结构裁判 + 真实构建日志 + 产物指纹」打包成一份证据时，才有可复核的交付物。
 *
 * 这份契约只描述**宿主/CLI 已经完成的观察**：它不声称自己重新编译、不声称业务正确。
 * 真正的编译由 CLI `es-plus verify --build` 在宿主的项目里执行；本模块只负责契约与校验。
 */
import { z } from "zod";
import { VERIFY_ARTIFACT_CONTRACT } from "./verify-artifact.js";

export const EVIDENCE_CONTRACT = "es-plus.evidence@1" as const;

export const evidenceCommandSchema = z.object({
  kind: z.enum(["build", "typecheck", "custom"]),
  command: z.string().min(1),
  cwd: z.string().min(1),
  exitCode: z.number().int(),
  logFile: z.string().min(1),
  logSha256: z.string().regex(/^[0-9a-f]{64}$/i),
  durationMs: z.number().nonnegative().optional(),
});
export type EvidenceCommand = z.infer<typeof evidenceCommandSchema>;

export const evidenceFileSchema = z.object({
  path: z.string().min(1),
  bytes: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/i),
});
export type EvidenceFile = z.infer<typeof evidenceFileSchema>;

export const evidenceReportSchema = z.object({
  contract: z.literal(EVIDENCE_CONTRACT),
  generatedAt: z.string().min(1),
  artifact: z.object({
    contract: z.string().min(1),
    fingerprint: z.string().min(1),
    target: z.string().nullable(),
    mode: z.string().nullable(),
    files: z.array(evidenceFileSchema).min(1),
  }),
  verify: z.object({
    contract: z.literal(VERIFY_ARTIFACT_CONTRACT),
    passed: z.boolean(),
    checks: z.array(
      z.object({
        id: z.string(),
        ok: z.boolean(),
        detail: z.string().optional(),
      }),
    ),
    failures: z.array(z.string()),
  }),
  compile: z.object({
    /** `false` = 只做了结构校验；此时不得把本证据说成「编译通过」。 */
    ran: z.boolean(),
    commands: z.array(evidenceCommandSchema),
  }),
  environment: z.object({
    node: z.string().min(1),
    platform: z.string().min(1),
    packageManager: z.string().optional(),
    commit: z.string().optional(),
  }),
});
export type EvidenceReport = z.infer<typeof evidenceReportSchema>;

/**
 * 校验证据包结构；返回 `errors`（空数组 = 合法）。不执行任何命令/IO。
 */
export function validateEvidenceReport(input: unknown): { valid: boolean; errors: string[] } {
  const parsed = evidenceReportSchema.safeParse(input);
  if (parsed.success) return { valid: true, errors: [] };
  return {
    valid: false,
    errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
  };
}

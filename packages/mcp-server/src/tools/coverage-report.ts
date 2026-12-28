import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  COVERAGE_LEVEL_MEANING,
  SCENE_IDS,
  SPEC_INVENTORY_CONTRACT,
  classifyCoverage,
  collectUnknownKeys,
  validateSpecInventory,
  type CoverageReport,
  type SceneId,
} from "@es-plus/shared";
import { SCENE_INTENT_SCHEMAS } from "./generate-scene.js";

/**
 * `coverage_report` —— 一份规格清单的**逐页覆盖分级**（P13）。
 *
 * 回答的是「这套中后台能不能用 es-plus 声明式覆盖」：每页给出 L1 / L2 / L3，
 * 判据只来自 P9 能力台账（`assessIntent`）与宿主自己的声明，不靠人写 prose。
 *
 * 输入必须是**结构化清单**（不是自然语言）：宿主先把每页打算交给生成器的
 * `scene` + `intent` 整理出来（通常就是 `spec-to-surfaces` / `validate_intent` 的产物），
 * 再一起提交。同一份清单重跑必得同一结果 —— 这是「人工抽检一致」验收的前提。
 *
 * 分工：分级仍只按「已声明的意图能被发射到什么程度」，但**结构不合法**不能算降级直出。
 * 本工具把同一份前门 Zod 形状作为 `validatePart` 注入分类器：`surfaces.table` 不是数组
 * 这类输入会判 L3（`generate_scene` 会拒绝它），而不是被台账误当成「无表可直出」。
 * 字段级问题仍由 `validate_intent` 负责；L3 不是工具失败：它是「这一页需要宿主自己
 * 写代码」的合法结论，因此不设 `isError`；只有清单本身畸形才返回错误。
 */

interface ToolResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
}

// 嵌套形状必须 passthrough（`_arg-guard.ts` 的前提）：否则清单里的未知键在 SDK 解析
// 阶段就被洗掉，分类器拿到的是「干净」输入 —— 拼错的 `extensionPoint` 会让一个
// 需要宿主写代码的页面被判成 L1，且 isError:false，是假绿结论。
const partShape = z
  .object({
    scene: z.enum([...SCENE_IDS] as [SceneId, ...SceneId[]]).describe("crud / table / form / dialog"),
    intent: z.record(z.string(), z.any()).describe("That scene's intent table (same shape validate_intent checks)."),
  })
  .passthrough();

const pageShape = z
  .object({
    name: z.string().optional().describe("Page name for the report (defaults to page-<n>)."),
    scene: z
      .enum([...SCENE_IDS] as [SceneId, ...SceneId[]])
      .optional()
      .describe("Single-part shorthand: use scene + intent instead of parts[]."),
    intent: z.record(z.string(), z.any()).optional().describe("Single-part shorthand's intent table."),
    parts: z
      .array(partShape)
      .optional()
      .describe(
        "When the page is assembled from several generated pieces (multi-table master-detail, form + dialog, …), list them here — they will be composed with generate_composition.",
      ),
    extensionPoints: z
      .array(z.record(z.string(), z.any()))
      .optional()
      .describe(
        "Host-declared extension points on an otherwise generated page (e.g. a toolbar slot or a custom cell). Any entry makes the page L2.",
      ),
    hostCode: z
      .array(z.record(z.string(), z.any()))
      .optional()
      .describe(
        "Host-code items the declarative path cannot emit (charts, bespoke business widgets, custom routing…). Any entry makes the page L3.",
      ),
    evidence: z
      .array(
        z.object({
          path: z.string().min(1),
          quote: z.string().min(1),
        }),
      )
      .optional()
      .describe("Optional source quotes (checked verbatim against `spec`)."),
  })
  .passthrough()
  .describe("One page of the structured inventory.");

function shapeProblems(scene: SceneId, intent: unknown): readonly string[] {
  const schema = SCENE_INTENT_SCHEMAS[scene];
  const problems: string[] = [];
  // 未知键必须与 generate_scene / validate_intent 同口径：`surfaces` 及其字段形状是
  // `.passthrough()`（否则拼错的面键在到达闸门前就被剥掉），`safeParse` 因此对
  // `surfaces.formFeilds` 这类错误**永远成功**。只跑 safeParse 会让覆盖报告把
  // 「生成入口会拒绝、且该面会丢失」的意图判成 L1 可直发。这里复用同一个
  // `collectUnknownKeys`（含嵌套层与近似键建议）。
  for (const finding of collectUnknownKeys(schema, intent ?? {})) {
    const path = `/${[...finding.path.map(String), finding.key].join("/")}`;
    problems.push(
      finding.suggestion
        ? `${path}: unknown key "${finding.key}" — did you mean "${finding.suggestion}"?`
        : `${path}: unknown key "${finding.key}" — check the spelling or the nesting level.`,
    );
  }
  const parsed = schema.safeParse(intent ?? {});
  if (parsed.success) return problems;
  for (const item of parsed.error.issues) {
    const path = item.path.length ? `/${item.path.map(String).join("/")}` : "(root)";
    const message = `${path}: ${item.message}`;
    if (!problems.includes(message)) problems.push(message);
  }
  return problems;
}

function renderCoverage(report: CoverageReport): string {  const { pages, summary, inventoryErrors } = report;
  const lines: string[] = [
    `Coverage report (${report.contract}) — ${pages.length} page(s): ` +
      `L1 ${summary.L1} / L2 ${summary.L2} / L3 ${summary.L3}`,
  ];

  if (inventoryErrors.length) {
    lines.push("", "Inventory errors:", ...inventoryErrors.map((e) => `  - ${e}`));
  }

  for (const page of pages) {
    lines.push("", `[${page.level}] ${page.name} — ${COVERAGE_LEVEL_MEANING[page.level]}`);
    for (const reason of page.reasons) lines.push(`  · ${reason}`);
    const partSummary = page.parts
      .map((part, index) => `${index}:${part.scene ?? "(invalid)"}${part.ok ? "" : "!"}`)
      .join(", ");
    if (partSummary) lines.push(`  parts: ${partSummary} (! = not directly emittable)`);
  }

  return lines.join("\n");
}

export function registerCoverageReport(server: McpServer) {
  server.tool(
    "coverage_report",
    "READ-ONLY per-page coverage classification for a structured spec inventory: L1 = generate_scene emits the page faithfully with no post-edit (metadata-only keys such as name/apiUrl/mode may lack a carrier but need no host edit); L2 = it emits, but a behavior-bearing key is degraded, the page composes several fragments, or the host declares extension points; L3 = an intent key is unsupported / required keys are missing / the intent shape is invalid / the host declares code of its own. The verdict comes from the es-plus.capabilities@1 ledger (assessIntent) plus the same front-door Zod shapes, not from prose, so the same inventory always yields the same levels. Optional `spec` text validates page `evidence[].quote` verbatim. Run validate_intent first to get per-field detail.",
    {
      pages: z.array(pageShape).describe("The structured page inventory (one entry per page of the spec)."),
      spec: z
        .string()
        .optional()
        .describe("Optional spec text; page evidence[].quote must appear verbatim; errors join inventoryErrors."),
    },
    async ({ pages, spec }) => {
      const specErrors = spec
        ? validateSpecInventory({
            contract: SPEC_INVENTORY_CONTRACT,
            source: { kind: "prd", text: spec },
            pages,
          }).errors
        : [];
      const report = classifyCoverage({ pages }, { validatePart: shapeProblems });
      const merged: CoverageReport = specErrors.length
        ? {
            ...report,
            inventoryErrors: [...report.inventoryErrors, ...specErrors],
          }
        : report;
      const result: ToolResult = {
        content: [{ type: "text", text: renderCoverage(merged) }],
        structuredContent: merged as unknown as Record<string, unknown>,
      };
      if (merged.inventoryErrors.length) result.isError = true;
      return result;
    },
  );
}

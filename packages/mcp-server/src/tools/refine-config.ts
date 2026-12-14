import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { diffConfig, summarizeDiff, type ConfigDiff, type StructuredCrudConfig } from "@es-plus/shared";
import { resolveToolProfile, type ToolProfile } from "../profile.js";
import { validateStructuredConfig } from "./validate-config.js";

// 精修层(B3)对 MCP 的暴露:给定上一轮的 pin(previous)与宿主 LLM 按本轮 NL 纠正**已改写好**的
// revised,确定性地 (1) 用权威 Zod 校验 revised、(2) diff(previous, revised) 回显这一轮改了什么。
//
// 刻意**不**在工具内调模型——与设计 §5-b 字面「喂给模型产出新 config」偏离(已评审拍板):
// es-plus 的 MCP 工具一律确定性,LLM 推理只活在宿主/CLI/eval。本工具与 validate_config 同范式,
// 只是在校验之外多给一份「相对上一版的差异」,让多轮精修里每一轮的改动对调用方可见、可审。

export interface BuildRefineResultInput {
  /** 上一轮的配置(pin;调用方自持的那份 JSON)。可缺省——缺省时 revised 的字段全算新增。 */
  previous?: unknown;
  /** 宿主按本轮纠正改写好的新配置,待校验。 */
  revised: unknown;
}

export interface BuildRefineResultResult {
  /** revised 是否通过权威 StructuredCrudConfig 校验。 */
  valid: boolean;
  /** revised 的 Zod 校验错误(valid=true 时为空)。 */
  errors: string[];
  suggestions: string[];
  /** previous → revised 的结构化差异(仅在 revised 合法时给出)。 */
  diff?: ConfigDiff;
  /** diff 的逐行可读渲染(valid=false 时为空)。 */
  summary: string[];
}

/**
 * 纯函数:校验 revised + 计算 diff。独立导出以便直接单测(与 validate-config 的
 * validateStructuredConfig、ingest-schema 的 buildIngestDraft 同一范式——测逻辑,不起传输层)。
 */
export function buildRefineResult(input: BuildRefineResultInput): BuildRefineResultResult {
  const v = validateStructuredConfig(input.revised);
  if (!v.valid) {
    // revised 不合法 → 不出 diff(拿一份非法配置做差异只会误导),把 Zod 错误原样回给宿主修。
    return { valid: false, errors: v.errors, suggestions: v.suggestions, summary: [] };
  }
  // diffConfig 对松散形态(previous 缺省、成员布尔缺省)都成立,不需要先 parse。
  const diff = diffConfig(
    (input.previous ?? null) as StructuredCrudConfig | null,
    input.revised as StructuredCrudConfig,
  );
  return { valid: true, errors: [], suggestions: [], diff, summary: summarizeDiff(diff) };
}

/**
 * `refine_config` 的入参形状（导出供测试直接断言，A9）。
 *
 * 两个键都接受**对象或 JSON 字符串**：对象是首选（协议层直接传结构化数据），
 * 字符串保留为向后兼容。
 */
export const refineConfigArgsSchema = z
  .object({
    previous: z
      .union([z.record(z.string(), z.unknown()), z.string()])
      .optional()
      .describe("Previously pinned config. Object preferred; JSON string also accepted. Omit for round 1."),
    revised: z
      .union([z.record(z.string(), z.unknown()), z.string()])
      .describe("Config after your correction. Object preferred; JSON string also accepted."),
  })
  .strict();

export function registerRefineConfig(server: McpServer, profile: ToolProfile = resolveToolProfile()) {
  // AN-26：`front-door` 下 `generate_crud_from_config` **不注册**。描述末句原本教宿主
  // 「把 revised 交给它」，在那个 profile 里是一条死路（tool not found）。这里按档位换
  // 指代：full 仍指向高级路径；front-door 指向唯一前门，并说明本工具的定位（校验/差异）。
  const nextStep =
    profile === "front-door"
      ? "When you're happy, use `revised` as the reference for filling `generate_scene`'s (scene='crud') `surfaces` — the front door composes the config and the code for you. This tool stays the validator/differ for a config you hand-author."
      : "Pass `revised` to generate_crud_from_config once you're happy.";
  server.tool(
    "refine_config",
    "Apply ONE round of refinement to a pinned CRUD config. The pin is just the StructuredCrudConfig JSON you (the host) already hold — there is no server-side session. YOU apply the user's natural-language correction to produce the `revised` config, then call this tool with the `previous` (last-pinned) and `revised` JSON. It deterministically (1) validates `revised` against the authoritative schema and (2) returns a structured DIFF of what this round changed — fields added/removed, formtype/membership changes, actions, AND changed top-level blocks (dialogs / formLayout / tableOptions / buttons / columns / permissions / generation options), so a round that only adds an edit dialog or widens the form is not reported as \"no change\". If `revised` is invalid, you get the schema errors instead of a diff — fix and retry. " +
      nextStep +
      " This tool does NOT call a model; the reasoning is yours.",
    {
      // A9：接受**对象或 JSON 字符串**。
      //
      // 旧形状是两个 `z.string()` —— 宿主必须先 `JSON.stringify` 再塞进字符串字段，
      // 转义让 token 膨胀 ~20-35%，而且模型很容易二次编码（把已编码的串再编码一次），
      // 于是拿到「Invalid JSON」，真正原因与配置内容无关。对象形态是首选。
      previous: z
        .union([z.record(z.string(), z.unknown()), z.string()])
        .optional()
        .describe(
          "The previously pinned config. Pass the OBJECT directly (preferred); a JSON string is also accepted. Omit for the first round.",
        ),
      revised: z
        .union([z.record(z.string(), z.unknown()), z.string()])
        .describe(
          "The config after you applied the user's correction. Pass the OBJECT directly (preferred); a JSON string is also accepted.",
        ),
    },
    async ({ previous, revised }) => {
      // 对象直接可用；字符串（向后兼容 / 宿主自己先编码了）才解析。
      const parseMaybe = (
        value: unknown,
        label: string,
      ): { ok: true; value: unknown } | { ok: false; message: string } => {
        if (typeof value !== "string") return { ok: true, value };
        try {
          return { ok: true, value: JSON.parse(value) };
        } catch (err: any) {
          return { ok: false, message: `Invalid JSON in \`${label}\`: ${err.message}` };
        }
      };

      const revisedOutcome = parseMaybe(revised, "revised");
      if (!revisedOutcome.ok) {
        return {
          content: [{ type: "text", text: revisedOutcome.message }],
          isError: true,
        };
      }
      const revisedParsed = revisedOutcome.value;

      let previousParsed: unknown;
      if (previous !== undefined) {
        const previousOutcome = parseMaybe(previous, "previous");
        if (!previousOutcome.ok) {
          return {
            content: [{ type: "text", text: previousOutcome.message }],
            isError: true,
          };
        }
        previousParsed = previousOutcome.value;
      }

      const { valid, errors, suggestions, summary } = buildRefineResult({
        previous: previousParsed,
        revised: revisedParsed,
      });

      if (!valid) {
        const out = [
          "✗ 修订后的配置未通过校验(未产出 diff):",
          ...errors.map((e) => `  - ${e}`),
          suggestions.length ? "\nSuggestions:" : "",
          ...suggestions.map((s) => `  → ${s}`),
        ].filter(Boolean);
        return { content: [{ type: "text", text: out.join("\n") }], isError: true };
      }

      const out = ["✓ 修订后的配置合法。本轮改动:", ...summary.map((l) => `  ${l}`)];
      return { content: [{ type: "text", text: out.join("\n") }] };
    }
  );
}

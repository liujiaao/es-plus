import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  applyConfigPatch,
  configHash,
  type ConfigPatchOperation,
  type StructuredCrudConfig,
} from "@es-plus/shared";

/**
 * `patch_config` —— P2-1 的 MCP patch 入口（`es-plus.patch@1`）。
 *
 * 与 CLI `es-plus patch`、shared `applyConfigPatch` 同一个实现：
 *   - 输入 `{ config, ops, baseHash? }`；`config` 接受对象或 JSON 字符串；`ops` = `ConfigPatchOperation[]`
 *     （add/remove/replace/test，path 限 `/config/...`）；
 *   - 返回完整 `ApplyConfigPatchResult` JSON：`status`（applied/no-change/rejected）、`config`（applied 时）、
 *     `baseHash`/`nextHash`、`regionHashes`/`changedRegions`、`fieldDiff`（含 `renamed`）、`error`；
 *   - **不写文件**（只返回新 config；落盘/生成由宿主做）；`rejected` 以 `isError` 返回且不返回 `config`。
 *
 * 宿主闭环里它是 `host.ownership.patch.tool`：`generate → read_page → patch_config → 重新生成 → verify_artifact`。
 */
export function registerPatchConfig(server: McpServer) {
  const shape = {
    config: z
      .union([z.record(z.string(), z.unknown()), z.string()])
      .describe("StructuredCrudConfig to patch (object preferred; JSON string accepted)."),
    ops: z
      .array(z.record(z.string(), z.any()))
      .min(1)
      .describe("ConfigPatchOperation[] (add/remove/replace/test; path '/config/...')."),
    baseHash: z
      .string()
      .optional()
      .describe("Previous nextHash (stale-base on mismatch). Omit to patch as-is."),
  };
  server.tool(
    "patch_config",
    "Apply an es-plus.patch@1 JSON-Patch subset (add/remove/replace/test; path \"/config/...\") to a StructuredCrudConfig. Read-only on disk: returns { status, config, baseHash, nextHash, regionHashes, changedRegions, fieldDiff, error }; rejected → isError, no config. Same engine as CLI `es-plus patch`.",
    shape,
    async (args: any) => {
      let config: unknown;
      if (typeof args.config === "string") {
        try {
          config = JSON.parse(args.config);
        } catch (err) {
          return {
            content: [{ type: "text" as const, text: `✗ config is not valid JSON: ${err instanceof Error ? err.message : String(err)}` }],
            isError: true,
          };
        }
      } else {
        config = args.config;
      }
      if (!config || typeof config !== "object" || Array.isArray(config)) {
        return {
          content: [{ type: "text" as const, text: "✗ config must be a StructuredCrudConfig object (or a JSON string of one)" }],
          isError: true,
        };
      }
      let baseHash: string;
      try {
        baseHash = args.baseHash ?? configHash(config as StructuredCrudConfig);
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `✗ config is not a valid StructuredCrudConfig: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
      const result = applyConfigPatch(config as StructuredCrudConfig, args.ops as ConfigPatchOperation[], { baseHash });
      const text = JSON.stringify(result, null, 2);
      if (result.status === "rejected") {
        return { content: [{ type: "text" as const, text }], isError: true };
      }
      return { content: [{ type: "text" as const, text }], structuredContent: result as unknown as Record<string, unknown> };
    },
  );
}

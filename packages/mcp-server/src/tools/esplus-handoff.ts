import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { HandoffError, claimRegion, ejectPage } from "@es-plus/shared";

/**
 * P1-3b —— `handoff@1` 的宿主侧两个确定性动作（不生成代码，只改页面里的 handoff 元数据）。
 *
 *   - `esplus_claim({ pageRef, regionId })`：宿主声明对某区域的所有权。
 *       host 区（如 toolbar）→ 记录到 `claimed`，重生成继续逐字节保留；
 *       managed 区（page / schema）→ 记录接管，之后以该页为 base 重生成会返回 `region-claimed` 冲突。
 *   - `esplus_eject({ pageRef, files? })`：宿主接管整页 → 之后以该页为 base 重生成返回 `ejected` 冲突，
 *       生成器不覆盖。
 *
 * `pageRef` 是 `handoff@1` 页面的完整源码（`Page.vue`，含 `// __esPlusHandoff: …` 元数据）；
 * 工具返回**更新后的整页源码**（宿主保存它，再把它作为 `generate_scene({ scene:'crud', base })` 的基础）。
 * 页面没有 handoff 元数据（旧产物/手写页）→ 明确报 `no-handoff-meta`，不猜测。
 */
function failText(err: unknown): { content: Array<{ type: "text"; text: string }>; isError: true } {
  if (err instanceof HandoffError) {
    return { content: [{ type: "text", text: `✗ ${err.message}` }], isError: true };
  }
  const raw = err instanceof Error ? err.message : String(err);
  return { content: [{ type: "text", text: `✗ esplus handoff 工具失败：${raw}` }], isError: true };
}

const PAGE_REF_DESCRIBE =
  "Full page source text of a handoff@1 page (Page.vue with // __esPlusHandoff: … metadata). Generate one with generate_scene({ scene:'crud', handoff:true }).";

export function registerEsplusClaim(server: McpServer) {
  server.tool(
    "esplus_claim",
    "Claim host ownership of a region in an es-plus handoff@1 page. Host regions (e.g. 'toolbar') are recorded in claimed[] and stay preserved byte-for-byte on regeneration; claiming a managed region ('page' or 'schema') records host takeover so subsequent generate_scene({ scene:'crud', base }) returns a region-claimed conflict instead of overwriting. Returns the updated full page source (accepts pageRef; errors region-not-found / no-handoff-meta instead of guessing). Pairs with esplus_eject (take over the whole page) and generate_scene base regeneration.",
    { pageRef: z.string().min(1).describe(PAGE_REF_DESCRIBE), regionId: z.string().min(1).describe("Region id from the page's handoff metadata: 'toolbar' (host), 'page' / 'schema' (managed), …") },
    async ({ pageRef, regionId }) => {
      try {
        const result = claimRegion(pageRef, regionId);
        const label = result.region.kind === "host" ? "host 区" : "托管区";
        const lines: string[] = [];
        lines.push(
          result.already
            ? `✓ 区域 "${regionId}" 之前已声明为宿主所有（幂等，页面未改动）`
            : `✓ 已声明区域 "${regionId}"（${label}，${result.region.file}）`
        );
        if (result.region.kind === "managed") {
          lines.push(
            "这是**托管区**：之后以该页为 base 重生成会返回 `region-claimed` 冲突（不覆盖）。要整页脱管请改用 `esplus_eject`；否则请撤回声明（还原页面 handoff 元数据里的 claimed）。"
          );
        } else {
          lines.push(
            "这是 **host 区**：以该页为 base 重生成会继续逐字节保留它的正文；可自由编辑该区内容。"
          );
        }
        if (!result.already) {
          lines.push("", "保存下面这份更新后的页面（handoff 元数据 claimed 已更新）：", "", "```vue", result.code, "```");
        }
        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (err) {
        return failText(err);
      }
    }
  );
}

export function registerEsplusEject(server: McpServer) {
  server.tool(
    "esplus_eject",
    "Eject an es-plus handoff@1 page: declare host takeover (ejected=true, optional files[]) in its handoff metadata. After ejection, generate_scene({ scene:'crud', base }) returns an ejected conflict and never overwrites the page — maintain the files yourself. Returns the updated full page source. Errors no-handoff-meta on pages without handoff metadata.",
    {
      pageRef: z.string().min(1).describe(PAGE_REF_DESCRIBE),
      files: z
        .array(z.string())
        .optional()
        .describe("Optional list of file paths being taken over (informational; recorded as ejectedFiles). Defaults to all files."),
    },
    async ({ pageRef, files }) => {
      try {
        const result = ejectPage(pageRef, files);
        const list = result.meta.ejectedFiles?.length ? result.meta.ejectedFiles.join(", ") : "全部文件";
        return {
          content: [
            {
              type: "text" as const,
              text: [
                `✓ 页面已 eject（接管：${list}）`,
                "之后以该页为 `generate_scene({ scene:'crud', base })` 的基础重生成会返回 `ejected` 冲突 —— 生成器不再覆盖，请自行维护这些文件。",
                "如仍需生成器接管，请还原 handoff 元数据中的 ejected 标记。",
                "",
                "保存下面这份更新后的页面（handoff 元数据 ejected 已更新）：",
                "",
                "```vue",
                result.code,
                "```",
              ].join("\n"),
            },
          ],
        };
      } catch (err) {
        return failText(err);
      }
    }
  );
}

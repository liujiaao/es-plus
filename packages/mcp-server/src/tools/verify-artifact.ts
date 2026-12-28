import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { verifyArtifact } from "../host-protocol.js";

/**
 * `verify_artifact` —— P2-2 宿主闭环的确定性校验器（**只判不改**）。
 *
 * 输入 `{ files, target?, mode?, compileLog? }`；返回 JSON：
 * `{ contract: 'esplus.verify@1', passed, checks[], failures[], summary }`。
 *
 * 不读磁盘、不写文件、不调用模型；编译由宿主负责（`compileLog` 交给本工具扫描错误特征）。
 * 生成的 host 块里 `verify.tool = 'verify_artifact'` / `next[].tool` 指向它。
 */
export function registerVerifyArtifact(server: McpServer) {
  const shape = {
    files: z
      .array(z.record(z.string(), z.any()))
      .min(1)
      .describe("Files from the generation envelope: [{ path, code }] (extra envelope keys such as language/regions are ignored)."),
    target: z.enum(["vue3", "vue2", "antdv"]).optional().describe("Target from the envelope."),
    mode: z.enum(["schema", "sfc", "composition"]).optional().describe("Mode (composition for composed pages)."),
    compileLog: z
      .string()
      .optional()
      .describe("Optional host-captured compiler log; scanned for error signatures. Omitted = skipped."),
  };
  server.tool(
    "verify_artifact",
    "Deterministic artifact verifier (P2-2; judge only, never writes): checks file shape, unique/safe relative paths, target/mode, .vue <template>/<script> structure and compileLog errors. Returns JSON { contract:\"esplus.verify@1\", passed, checks[], failures[], summary }. Call after generate/patch with envelope.files + host block target/mode; compileLog is optional (host-supplied). summary.compile is skipped/clean/error; use CLI `es-plus verify --build` for real evidence.",
    shape,
    async (args: any) => {
      const result = verifyArtifact(args as never);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    },
  );
}

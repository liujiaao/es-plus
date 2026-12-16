import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { HOST_PROTOCOL_CONTRACT, HOST_PROTOCOL_DOC } from "../host-protocol.js";

/**
 * `esplus://host-protocol` —— 宿主闭环协议（P2-2）的资源单一真源。
 *
 * 正文来自 `src/host-protocol.ts` 的 `HOST_PROTOCOL_DOC`（与 host 块构造、verify_artifact
 * 校验逻辑同一模块）；`mcp-server.md` 只做摘要并指向本资源。守卫 `check:host-protocol`
 * 校验「资源已注册 + 正文含契约/状态机/verify_artifact + 文档有摘要」。
 */
export function registerHostProtocolResource(server: McpServer) {
  server.resource(
    "host-protocol",
    "esplus://host-protocol",
    {
      description:
        "Host closed-loop protocol (esplus.host@1): envelope host block, state machine, ownership/patch, verify_artifact, next[] tools, budget.",
      mimeType: "text/markdown",
    },
    async () => ({
      contents: [
        {
          uri: "esplus://host-protocol",
          mimeType: "text/markdown",
          text: HOST_PROTOCOL_DOC,
        },
      ],
    }),
  );
  return HOST_PROTOCOL_CONTRACT;
}

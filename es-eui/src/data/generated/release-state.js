// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "master",
  "checkedAt": "2026-12-28",
  "published": {
    "@es-plus/shared": "2.2.0",
    "@es-plus/mcp-server": "2.2.0",
    "@es-plus/cli": "2.2.0",
    "@es-plus/core": "1.7.0",
    "@es-plus/vue3": "1.11.0",
    "@es-plus/vue2": "1.8.0",
    "@es-plus/adapter-antdv": "1.8.0",
    "create-es-plus": "0.2.0"
  },
  "publishedTools": {
    "full": 23,
    "frontDoor": 17
  },
  "pendingChangesets": 0,
  "unreleased": [],
  "notice": "本文档对应 master 分支；2026-12-28 已发布 2.2.0：@es-plus/shared / @es-plus/mcp-server / @es-plus/cli 2.2.0、@es-plus/core 1.7.0、@es-plus/vue3 1.11.0、@es-plus/vue2 1.8.0、@es-plus/adapter-antdv 1.8.0；create-es-plus 0.2.0 不变。CLI es-plus verify 编译证据包（es-plus.evidence@1）、es-plus.spec@1 / es-plus.design@1、capability ledger 站点化、公共类型与三端 SSR/loading parity 随本批次发布；工具面仍 23 工具 / 17 前门，npx @es-plus/mcp-server 安装到 2.2.0。",
  "next": [
    "eval 读数刷新：last-accuracy.json 仍为 2026-12-16 本地跑批（artifactSource=local / runId=null）；夜间 eval-llm.yml 失败（issue #9），本次发布经用户明确指示先发布，后续需恢复 key/中继并重跑 eval:llm",
    "MCP 官方 Registry 更新到 @es-plus/mcp-server 2.2.0（mcp-publisher validate/publish，人工执行）",
    "规范域 EdgeOne 停更（issue #10）核对与重建；Pages 与规范域两套线上产物都要核对",
    "发布后验证：release:verify-published 已 27/27；发布收尾后运行 release:live-gate 并回填 RELEASE.md §12",
    "后续：组件/高级英文 Tier 2、/en/ + hreflang 生产化、noUncheckedIndexedAccess 存量、真实 origin=ai 组合、组合信封 SHA-256、Social preview"
  ],
  "status": "released",
  "releaseVersions": {
    "@es-plus/shared": "2.2.0",
    "@es-plus/mcp-server": "2.2.0",
    "@es-plus/cli": "2.2.0",
    "@es-plus/core": "1.7.0",
    "@es-plus/vue3": "1.11.0",
    "@es-plus/vue2": "1.8.0",
    "@es-plus/adapter-antdv": "1.8.0",
    "create-es-plus": "0.2.0"
  },
  "releasedAt": "2026-12-28"
}

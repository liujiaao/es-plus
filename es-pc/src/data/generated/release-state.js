// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "master",
  "checkedAt": "2026-12-28",
  "published": {
    "@es-plus/shared": "2.1.0",
    "@es-plus/mcp-server": "2.1.0",
    "@es-plus/cli": "2.1.0",
    "@es-plus/core": "1.6.0",
    "@es-plus/vue3": "1.10.1",
    "@es-plus/vue2": "1.7.1",
    "@es-plus/adapter-antdv": "1.7.0",
    "create-es-plus": "0.2.0"
  },
  "publishedTools": {
    "full": 23,
    "frontDoor": 17
  },
  "pendingChangesets": 0,
  "unreleased": [
    "W1/W3：shared verifyArtifact / es-plus.evidence@1、CLI es-plus verify（显式 build/typecheck 证据包）与 es-plus intake；新增 es-plus.spec@1 / es-plus.design@1 契约；coverage_report 支持可选 spec 与 evidence 逐字校验；spec-to-surfaces 增加 inventory scope",
    "W2：capabilityLedger() 投影到站点 /capabilities「AI 意图键台账」并加生成物守卫",
    "W4：公共契约类型 46 个（FormItemOptionOf / EsFormModel）、公共类型 zero-any 门禁；vue2/antdv SSR 测试与三端 loading 竞态 parity；antdv 上游 CSS-in-JS SSR 边界已写入 README",
    "发布包：shared/mcp-server/cli 2.2.0、core 1.7.0、vue3 1.11.0、vue2 1.8.0、adapter-antdv 1.8.0；create-es-plus 0.2.0 不变；工具面仍 23 tools / 17 front-door"
  ],
  "notice": "本文档对应 master 分支；2.2.0 发布准备中：@es-plus/shared / @es-plus/mcp-server / @es-plus/cli 2.2.0、@es-plus/core 1.7.0、@es-plus/vue3 1.11.0、@es-plus/vue2 1.8.0、@es-plus/adapter-antdv 1.8.0；create-es-plus 0.2.0 不变。上述版本尚未随 npm 发布；npm latest 仍为 2.1.1 批次（shared/mcp/cli 2.1.0、core 1.6.0、vue3 1.10.1、vue2 1.7.1、adapter-antdv 1.7.0、create-es-plus 0.2.0）。",
  "next": [
    "发布前必须刷新 eval 读数（当前 last-accuracy.json 为 2026-12-16 本地跑批；release:preflight --release 会硬拦）",
    "发布后：核对 npm 8 包 / tags / tarball / 工具面，再切 release-state=released 并触发 Deploy Docs / Live Gate",
    "EdgeOne 规范域重建（issue #10）与 Pages 同步核对；antdv 完整 SSR 仍受上游 CSS-in-JS 限制"
  ],
  "status": "publishing",
  "releaseVersions": {
    "@es-plus/shared": "2.2.0",
    "@es-plus/mcp-server": "2.2.0",
    "@es-plus/cli": "2.2.0",
    "@es-plus/core": "1.7.0",
    "@es-plus/vue3": "1.11.0",
    "@es-plus/vue2": "1.8.0",
    "@es-plus/adapter-antdv": "1.8.0",
    "create-es-plus": "0.2.0"
  }
}

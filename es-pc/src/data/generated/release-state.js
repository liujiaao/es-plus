// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "main",
  "checkedAt": "2026-12-21",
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
  "unreleased": [],
  "notice": "本文档对应 main 分支；2026-12-21 已发布 2.1.1 批次：@es-plus/adapter-antdv 1.7.0 / @es-plus/vue2 1.7.1 / @es-plus/vue3 1.10.1；@es-plus/shared 2.1.0 / @es-plus/mcp-server 2.1.0 / @es-plus/cli 2.1.0 / @es-plus/core 1.6.0 / create-es-plus 0.2.0 保持 2.1.0 系列。AntDV 图标按需注册（registerAntdIcons）、英文文档 21/21、strict 类型收口 / FormItemOption core 单源随本批次发布；工具面仍 23 工具（17 front-door），MCP Registry 保持 2.1.0。",
  "next": [
    "eval 读数刷新：last-accuracy.json 仍是 2026-12-16 本地跑批（artifactSource=local / runId=null）；夜间 eval-llm.yml 最近运行失败（2026-12-20 run 50606724195：401 failed to authenticate API key；issue #9），待恢复 key/中继后刷新；发版前 npm run release:preflight 会以 --release 强校验（当前读数 12-23T14:46Z 到期）",
    "规范域 EdgeOne 停更：2026-12-19 17:15 UTC 后未再重建（llms 74 vs Pages 76；crud-page.en / changelog.en 在规范域缺失）；live gate paths.llms 已记 warning；需检查 EdgeOne 构建/配额/连接并手动重建",
    "发布后待办：组件 6 篇 / 高级 3 篇英文（说明性段落优先）、SSG /en/ + hreflang spike、changelog.en 摘要自动同步、noUncheckedIndexedAccess（core 156 / shared 150 待清）、actions-detail-parity 并发隔离、usage/crud-page 命名统一",
    "外部登记：GitHub Social preview 仍需人工上传 docs/brand/social-preview.png；GitHub Releases 2.1.1 发布页（可选）"
  ],
  "status": "released",
  "releaseVersions": {
    "@es-plus/shared": "2.1.0",
    "@es-plus/mcp-server": "2.1.0",
    "@es-plus/cli": "2.1.0",
    "@es-plus/core": "1.6.0",
    "@es-plus/vue3": "1.10.1",
    "@es-plus/vue2": "1.7.1",
    "@es-plus/adapter-antdv": "1.7.0",
    "create-es-plus": "0.2.0"
  },
  "releasedAt": "2026-12-21"
}

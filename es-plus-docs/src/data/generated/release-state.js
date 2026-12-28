// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "master",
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
  "notice": "本文档对应 master 分支；2026-12-21 已发布 2.1.1 批次：@es-plus/adapter-antdv 1.7.0 / @es-plus/vue2 1.7.1 / @es-plus/vue3 1.10.1；@es-plus/shared 2.1.0 / @es-plus/mcp-server 2.1.0 / @es-plus/cli 2.1.0 / @es-plus/core 1.6.0 / create-es-plus 0.2.0 保持 2.1.0 系列。AntDV 图标按需注册（registerAntdIcons）、英文文档 21/21、strict 类型收口 / FormItemOption core 单源随本批次发布；工具面仍 23 工具（17 front-door），MCP Registry 保持 2.1.0。",
  "next": [
    "eval 读数刷新：last-accuracy.json 仍是 2026-12-16 本地跑批（artifactSource=local / runId=null）；夜间 eval-llm.yml 最近运行失败（2026-12-20 run 50606724195：401 failed to authenticate API key；issue #9），待恢复 key/中继后刷新；发版前 npm run release:preflight 会以 --release 强校验（当前读数 12-23T14:46Z 到期）",
    "规范域 EdgeOne 停更：2026-12-19 17:15 UTC 后未再重建；2.1.1 发布后 Live Gate 失败 63/66（main/pc/eui 横幅旧版本）并开 issue #10；Pages 已是 2.1.1（llms 76 含 changelog.en）；需检查 EdgeOne 构建/配额/连接并手动重建后重跑 Live Gate",
    "发布后已完成（2026-12-21）：changelog.en 当前版本/最新发布自动生成；usage/crud-page 命名统一；组件/高级英文 Tier 1 overlay；vue3 启用 noUncheckedIndexedAccess；actions-detail-parity 进程级临时目录隔离；/en/+hreflang spike（见 docs/internal/*-2026-12-21.md）",
    "待办：组件/高级英文 Tier 2（特性卡 + 示例分组）；/en/ + hreflang 生产化（locale-aware 链接/ sitemap/llms/404/两套宿主；EdgeOne 恢复后）；noUncheckedIndexedAccess 清 core 156 / shared 150 / vue2 18；eval 刷新；真实 origin=ai 组合、组合信封 SHA-256、Social preview"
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

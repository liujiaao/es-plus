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
  "unreleased": [
    "shared 2.2.1：补充 npm README.md（并显式列入 files）；GENERATOR_VERSION 随 shared 版本到 2.2.1",
    "本次仅发布 @es-plus/shared；@es-plus/mcp-server / @es-plus/cli 保持 2.2.0，create-es-plus 0.2.0 不变；工具面仍 23 tools / 17 front-door"
  ],
  "notice": "本文档对应 master 分支；2.2.1 发布准备中：@es-plus/shared 2.2.1（README 补全），其余包保持 2.2.0 / core 1.7.0 / vue3 1.11.0 / vue2 1.8.0 / adapter-antdv 1.8.0 / create-es-plus 0.2.0；上述版本尚未随 npm 发布。npm latest 仍为 2.2.0 批次。",
  "next": [
    "发布前必须先刷新 eval 读数（last-accuracy.json 仍为 2026-12-16 本地跑批；release:preflight --release 会硬拦）",
    "MCP 官方 Registry 更新到 @es-plus/mcp-server 2.2.0（若尚未执行）；shared 2.2.1 不改变 mcp-server 工具面",
    "npmjs.com README 索引故障（npm/cli#10570）：shared 2.2.1 的 README 会进入 tarball，但页面是否展示取决于 npm 重新索引",
    "规范域 EdgeOne 停更（issue #10）继续跟踪；Pages 已是 2.2.0 新构建",
    "发布后运行 release:verify-published 与 release:live-gate，并切换 release-state=released"
  ],
  "status": "publishing",
  "releaseVersions": {
    "@es-plus/shared": "2.2.1",
    "@es-plus/mcp-server": "2.2.0",
    "@es-plus/cli": "2.2.0",
    "@es-plus/core": "1.7.0",
    "@es-plus/vue3": "1.11.0",
    "@es-plus/vue2": "1.8.0",
    "@es-plus/adapter-antdv": "1.8.0",
    "create-es-plus": "0.2.0"
  }
}

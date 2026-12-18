// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "main",
  "checkedAt": "2026-12-18",
  "published": {
    "@es-plus/shared": "2.0.0",
    "@es-plus/mcp-server": "2.0.0",
    "@es-plus/vue3": "1.9.0",
    "@es-plus/core": "1.5.1"
  },
  "publishedTools": {
    "full": 19,
    "frontDoor": 15
  },
  "pendingChangesets": 117,
  "unreleased": [
    "Vue2 组合：@es-plus/vue2/vue26 宿主映射（Vue 2.6 真实运行）+ @4 Vue2 Page components / generate_composition target 继承 / useComposition.isRef 修复（Vue 2.7 原生）",
    "两条主线演示（/two-routes、/demos/crud、/demos/composition）、组合指南/useComposition、AI 可验证交付、能力地图、7 组导航与发布态横幅",
    "自由组合（composition@4 / useComposition 运行时 / 组合工作台）",
    "patch@1 / patch_config / fields[].$id",
    "artifact@3（SHA-256 / regionHashes / generator 契约）",
    "host-protocol@1 / verify_artifact / handoff@1",
    "AI 案例 origin / per-site claim / 回放真实化",
    "P0 quickstart 两条主路 / AI 证据 / 契约守卫"
  ],
  "notice": "本文档对应 main 分支；npm latest 为 @es-plus/shared 2.0.0 / @es-plus/mcp-server 2.0.0 / @es-plus/vue3 1.9.0 / @es-plus/core 1.5.1。文中自由组合、patch@1、artifact@3、host-protocol@1、verify_artifact 等能力尚未随 npm 发布；npx @es-plus/mcp-server 目前安装到的是已发布旧版工具面（19 tools）。发版/部署后需同步本文件、README、安装页、GENERATOR_VERSION、版本脚注与 server.json。",
  "next": [
    "消费 changesets 发版（或保持 main 未发布提示）",
    "同步 GENERATOR_VERSION、site-claims 版本脚注、server.json、包 README",
    "发布后核对 npm/unpkg 是否包含 useComposition / patch@1 / artifact@3 / composition@4 与 23 工具",
    "撤下「main 未发布」提示并更新线上站点版本"
  ]
}

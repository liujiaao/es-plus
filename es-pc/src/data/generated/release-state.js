// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/release-state.json
export default {
  "channel": "main",
  "checkedAt": "2026-12-18",
  "published": {
    "@es-plus/shared": "2.1.0",
    "@es-plus/mcp-server": "2.1.0",
    "@es-plus/cli": "2.1.0",
    "@es-plus/core": "1.6.0",
    "@es-plus/vue3": "1.10.0",
    "@es-plus/vue2": "1.7.0",
    "@es-plus/adapter-antdv": "1.6.0",
    "create-es-plus": "0.2.0"
  },
  "publishedTools": {
    "full": 23,
    "frontDoor": 17
  },
  "pendingChangesets": 0,
  "unreleased": [],
  "notice": "本文档对应 main 分支；2026-12-18 已发布 2.1.0 系列：@es-plus/shared 2.1.0 / @es-plus/mcp-server 2.1.0 / @es-plus/cli 2.1.0 / @es-plus/core 1.6.0 / @es-plus/vue3 1.10.0 / @es-plus/vue2 1.7.0 / @es-plus/adapter-antdv 1.6.0 / create-es-plus 0.2.0。自由组合（composition@4 / useComposition）、patch@1、artifact@3、host-protocol@1、verify_artifact 与 23 工具（17 front-door）已随 npm 发布；npx @es-plus/mcp-server 安装到 2.1.0。",
  "next": [
    "发布后后续（未完成）：es-eui 升级 Vue 2.7（A 方案）、AI 组合 origin=ai 真实取证、英文 54 页补齐、a11y 残余、首屏优化（库侧）、渲染性能测量装置",
    "eval 读数刷新：last-accuracy.json 仍是 2026-12-16 本地跑批（artifactSource=local / runId=null）；夜间 eval-llm.yml 最近运行未成功，待恢复后刷新（发版前 npm run release:preflight 会以 --release 强校验）",
    "外部登记：GitHub Social preview 仍需人工上传 docs/brand/social-preview.png（GitHub 无公开设置 API）",
    "实网收尾：EdgeOne 控制台配置未知路径 404 响应（当前规范域对不存在路径返回 200 首页，paths.soft404 记警告；不影响内容页/壳页）",
    "下一次发布：新增 changeset → npx changeset version → npm run release:preflight → Publish（OIDC）→ Deploy Docs → npm / 实网核对 → 切 released（热修记录：2026-12-19 P0 热修；npm 包仍 2.1.0）"
  ],
  "status": "released",
  "releaseVersions": {
    "@es-plus/shared": "2.1.0",
    "@es-plus/mcp-server": "2.1.0",
    "@es-plus/cli": "2.1.0",
    "@es-plus/core": "1.6.0",
    "@es-plus/vue3": "1.10.0",
    "@es-plus/vue2": "1.7.0",
    "@es-plus/adapter-antdv": "1.6.0",
    "create-es-plus": "0.2.0"
  },
  "releasedAt": "2026-12-18"
}

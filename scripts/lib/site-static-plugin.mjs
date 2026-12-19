/**
 * 站点构建后的静态产物钩子（2026-12-19）。
 *
 * 背景：规范域（EdgeOne）与 Pages 都是构建后直接取 `dist`；此前 `gen-prerender` 只挂在
 * `es-plus-docs` 的 `npm run build` 里、`gen-site-shells` 只在 CI 的独立 job 里跑 ——
 * 一旦平台直接执行 `vite build`（EdgeOne 实测就是缺内容页/壳），静态层就静默缺失。
 *
 * 现在生成动作**嵌进构建本身**：
 *   · Vite 站（主站 / es-pc）：`siteStaticPlugin(key)` 在 `closeBundle` 里跑
 *     `gen-prerender`（主站）+ `gen-site-shells --site=<key>`；
 *   · es-eui（vue-cli/webpack）：`npm run build` 末尾执行 `gen-site-shells --site=es-eui`
 *     （EdgeOne 与 Pages 都按文档执行 `npm run build`）。
 *
 * 这样：任何能构建出 `dist` 的路径（npm run build / vite build / CI / EdgeOne）都得到
 * 同一套“文章预渲染 + noindex 跳转壳”。
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { ROOT, SITES } from './route-contract.mjs'

export function runSiteStatic(siteKey) {
  const site = SITES.find((s) => s.key === siteKey)
  if (!site) throw new Error(`未知站点：${siteKey}`)
  const cwd = join(ROOT, site.key)
  if (site.isMain) {
    execFileSync(process.execPath, [join(ROOT, 'scripts/gen-prerender.mjs')], { cwd, stdio: 'inherit' })
  }
  execFileSync(process.execPath, [join(ROOT, 'scripts/gen-site-shells.mjs'), `--site=${siteKey}`], {
    cwd,
    stdio: 'inherit',
  })
}

export function siteStaticPlugin(siteKey) {
  return {
    name: `es-plus-site-static:${siteKey}`,
    apply: 'build',
    closeBundle() {
      runSiteStatic(siteKey)
    },
  }
}

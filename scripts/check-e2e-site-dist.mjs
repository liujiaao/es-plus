#!/usr/bin/env node
/**
 * 子站 e2e 的前置检查：两站 dist 是否就绪（S28）。
 *
 * 为什么单独一个脚本：`subsites.spec.ts` 打的是**构建产物**（es-pc 的 vite preview、
 * es-eui 的静态服务），dist 不存在时 Playwright 只会报「webServer 启动超时」——
 * 那和「页面坏了」在日志里长得一样，会浪费很多时间。
 *
 * 这个脚本把「先构建」这一步显式化，并在失败时给出可直接复制的命令。
 *
 * 用法：node scripts/check-e2e-site-dist.mjs
 * 退出码：0 = 两站 dist 就绪；1 = 缺产物（附构建命令）。
 */
import { existsSync } from 'node:fs'

const NEED = [
  ['es-pc/dist/index.html', 'cd es-pc && npm run build && cd ..'],
  ['es-eui/dist/index.html', 'cd es-eui && npm run build && cd ..'],
]

const missing = NEED.filter(([p]) => !existsSync(p))
if (missing.length === 0) {
  console.log('✅ 两子站 dist 就绪（子站浏览器 e2e 可以直接跑）')
  process.exit(0)
}

console.error('❌ 子站浏览器 e2e 需要构建产物，以下 dist 缺失：')
for (const [p, cmd] of missing) console.error(`   - ${p}\n     构建：${cmd}`)
console.error('\n（这些站点不在根 workspaces 里，根 npm ci 不装它们的依赖）')
process.exit(1)

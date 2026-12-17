#!/usr/bin/env node
/**
 * 主站导航生成器（P1 7 组单源）。
 *
 * 单源：docs/product/navigation.json → es-plus-docs/src/data/generated/navigation.js。
 * 守卫 check:navigation 校验：7 组/组名与顺序/路径存在/无重复/无孤儿/子站同名同序骨架。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = JSON.parse(readFileSync(join(ROOT, 'docs/product/navigation.json'), 'utf8'))
const target = join(ROOT, 'es-plus-docs/src/data/generated/navigation.js')
const text = `// 本文件由 scripts/gen-navigation.mjs 生成，请勿手改。
// 源：docs/product/navigation.json（主站 7 组单源；三站同名同序骨架由 check:navigation 校验）
export const NAV_TOP = ${JSON.stringify(src.top, null, 2)}

export const NAV_SECTIONS = ${JSON.stringify(src.sections, null, 2)}
`
writeFileSync(target, text)
console.log(`✅ 导航已生成：${src.sections.length} 组 / ${src.sections.reduce((n, s) => n + s.items.length, 0)} 项 / 顶栏 ${src.top.length} 项`)

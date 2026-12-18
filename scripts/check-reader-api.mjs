#!/usr/bin/env node
/**
 * 读者面 API 漂移守卫（D15 / S1）。
 *
 * ## 为什么需要它
 *
 * 两处「文档教了一个不存在的 API」在本仓真实发生过，而且都不会让任何测试变红：
 *
 *   1. **已废弃的 resolver 路径**：v1.4 起包重命名 `es-plus-ui` → `@es-plus/vue3`，
 *      但快速开始与安装页仍写 `import { EsPlusResolver } from 'es-plus-ui/resolver'`
 *      —— 新用户第一段复制粘贴就失败（旧包仍转发，但示例不该教旧名字）。
 *   2. **EsForm 的 `confirm` / `reset` 事件**：EsForm **从不 emit** 这两个事件
 *      （`es-form.vue` 里没有 `defineEmits`）。给 `<es-form>` 挂 `@confirm` 得到的是
 *      永久静默 —— 按钮点了、页面没反应、也没有任何报错。
 *
 * 两者都不是「文案不优雅」，而是**把不存在的 API 写进教程**。所以这里做静态断言，
 * 而不是靠人 review：
 *
 *   A. 面向读者的 markdown / 站点视图里，不得出现 `from 'es-plus-ui/...'` 的 import；
 *      迁移指南与 legacy 包的 README **是例外**（它们讲的就是旧名字）。
 *   B. `<es-form>`（含 `es-form` 简写）标签块内不得出现 `@confirm=` / `@reset=`；
 *      按钮动作的正确位置是 `configBtn` 的 `click`。
 *
 * 例外一律走显式白名单（`ALLOW`），白名单里每条都要写明理由 —— 加例子比放宽正则便宜。
 *
 * 用法：node scripts/check-reader-api.mjs
 * 退出码：0 = 通过；1 = 有违规。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const failures = []
const fail = (msg) => failures.push(msg)

/** 扫描范围：面向读者的文件（文档源、站点视图、各包 README、根 README）。 */
const SCAN_DIRS = [
  'es-plus-docs/src/docs',
  'es-plus-docs/src/views',
  'packages/vue3',
  'packages/vue2',
  'packages/adapter-antdv',
]
const SCAN_ROOT_FILES = ['README.md', 'README.en.md', 'CONTRIBUTING.md']
const EXT = new Set(['.md', '.vue', '.ts', '.js'])

/**
 * 例外：这些文件**本来就应该**讲旧名字 / 旧写法，把它们排除在断言之外。
 * 加条目时写清理由，否则下一个人不知道能不能删。
 */
const ALLOW = new Map([
  // 迁移指南的职责就是把「旧 → 新」写出来；禁掉它等于禁掉迁移文档。
  ['es-plus-docs/src/docs/migration.md', '迁移指南：成对展示旧/新写法'],
  ['es-plus-docs/src/docs/migrate-v1.4.md', 'v1.4 迁移指南：说明旧包名仍转发'],
  // 旧包自己的 README 必须告诉使用者「该怎么改」。
  ['packages/es-plus-legacy/README.md', 'legacy 包说明：告知旧入口仍可用及新写法'],
  // 组件源码里解释「为什么不 emit」的注释，是反例说明而非教程。
  ['packages/vue3/src/components/es-form/src/es-form.vue', '源码注释：解释为何移除 confirm/reset'],
  ['packages/vue3/src/components/es-dialog/src/use-dialog.ts', '源码注释'],
  // 生成器会产出带 @query/@submit/@reset 的**片段组件**（那些组件自己声明了事件），
  // 与 EsForm 无关。
  ['packages/shared/src/scene/composition.ts', '片段组合页：@reset 属于生成的片段组件'],
  // 变更日志是历史记录：旧包名/旧 API 是当时版本的事实（非当前教程）；当前写法见 migration / legacy README。
  ['es-plus-docs/src/docs/changelog.md', '站点变更日志：历史记录（旧包名/旧版本事实）'],
  ['packages/vue3/CHANGELOG.md', '包变更日志：历史记录（旧包名是当时事实）'],
  ['packages/vue2/CHANGELOG.md', '包变更日志：历史记录（旧包名是当时事实）'],
  ['packages/adapter-antdv/CHANGELOG.md', '包变更日志：历史记录（旧包名是当时事实）'],
])

/** 递归收集待扫描文件。 */
function collect(dir, out) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'build' || name === '.git') continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) collect(full, out)
    else if (EXT.has(name.slice(name.lastIndexOf('.')))) out.push(full)
  }
}

const files = []
for (const d of SCAN_DIRS) collect(join(ROOT, d), files)
for (const f of SCAN_ROOT_FILES) {
  const p = join(ROOT, f)
  if (existsSync(p)) files.push(p)
}

const relOf = (p) => relative(ROOT, p).replace(/\\/g, '/')

/** 找出所有 `<es-form …>` 起始标签块，检查其中的 confirm/reset 监听。 */
function esFormAttrViolations(text) {
  const hits = []
  // 从 `<es-form` 起，到标签闭合（`>` 或 `/>`）为止；不用「整段模板」是因为
  // 一个文件里可能有多个组件，越界检查会误伤兄弟标签。
  const re = /<es-form\b[\s\S]*?(?:\/>|>)/gi
  let m
  while ((m = re.exec(text))) {
    const tag = m[0]
    if (/@confirm\s*=/i.test(tag) || /@reset\s*=/i.test(tag)) {
      const line = text.slice(0, m.index).split('\n').length
      hits.push({ line, snippet: tag.replace(/\s+/g, ' ').slice(0, 90) })
    }
  }
  return hits
}

let scanned = 0
let allowed = 0
for (const file of files) {
  const rel = relOf(file)
  if (ALLOW.has(rel)) {
    allowed++
    continue
  }
  const text = readFileSync(file, 'utf8')
  scanned++

  // A. 废弃的 resolver / 包名 import（旧包名本身在「包名清单」类文档里是合法内容，
  //    这里只咬 import 语句 —— 那才是会被复制粘贴执行的东西）。
  const badImport = /from\s+['"]es-plus-ui(?:\/[^'"]*)?['"]/g
  let m
  while ((m = badImport.exec(text))) {
    const line = text.slice(0, m.index).split('\n').length
    fail(
      `${rel}:${line} 仍从已废弃的 \`es-plus-ui\` 导入 —— 读者复制即失败。` +
        `\n    ${m[0]}\n    改用 \`@es-plus/vue3\`（组件）/ \`@es-plus/vue3/resolver\`（自动导入）。` +
        `\n    若这行确实是「讲旧写法」的迁移内容，请加进本脚本的 ALLOW 白名单并写清理由。`
    )
  }

  // B. <es-form> 上挂 @confirm / @reset（EsForm 不 emit 这两个事件）
  for (const hit of esFormAttrViolations(text)) {
    fail(
      `${rel}:${hit.line} 给 <es-form> 挂了 @confirm/@reset —— EsForm 不派发这两个事件，监听永远不触发。` +
        `\n    ${hit.snippet}\n    按钮动作请写进 \`configBtn\` 的 \`click(model, formRef, httpRequestInstance?)\`；` +
        `联动外层表格用 \`key: 'query' | 'rest'\` + \`triggerEvent: true\`。`
    )
  }
}

// 扫描面下限：重构目录或改文件名会让本守卫静默变成「扫 0 个文件 = 全绿」。
const MIN_FILES = 80
if (scanned < MIN_FILES) {
  fail(
    `只扫描到 ${scanned} 个文件（下限 ${MIN_FILES}）—— 目录结构可能变了，` +
      `本守卫正在空转。请同步 SCAN_DIRS。`
  )
}

if (failures.length) {
  console.error(`❌ 读者面 API 漂移（${failures.length} 处）：\n`)
  for (const f of failures) console.error(`  · ${f}\n`)
  process.exit(1)
}

console.log(
  `✅ 读者面 API 无漂移（扫描 ${scanned} 个文件，白名单 ${allowed} 个）：` +
    `无废弃 es-plus-ui import、无 <es-form> @confirm/@reset`
)

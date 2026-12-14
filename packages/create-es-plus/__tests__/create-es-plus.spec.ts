import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  RENDERERS,
  TEMPLATES_DIR,
  copyTemplate,
  isEmptyEnough,
  isValidTarget,
  rewritePackageName,
  writeMcpConfig,
} from '../src/index'

/**
 * A41：`create-es-plus` 此前**没有任何单测** —— 脚手架生成的东西坏了，
 * 只有用户 `npx create-es-plus` 之后才会发现。台账里这是确认的未解决项。
 *
 * 覆盖策略：只测**纯函数**（拷模板 / 改包名 / 写 MCP 配置 / 目标校验），
 * 不测交互式 prompts（那需要 TTY 注入，测试价值低且脆）。
 *
 * 每个用例都在 `mkdtemp` 的临时目录里跑，不碰仓库文件。
 */
describe('create-es-plus 纯函数（A41）', () => {
  let tmp: string

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'create-es-plus-test-'))
  })
  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  it('isValidTarget：只接受三端，其余一律拒绝', () => {
    expect(isValidTarget('vue3')).toBe(true)
    expect(isValidTarget('vue2')).toBe(true)
    expect(isValidTarget('antdv')).toBe(true)
    expect(isValidTarget('vue4')).toBe(false)
    expect(isValidTarget('')).toBe(false)
    expect(isValidTarget(undefined)).toBe(false)
    expect(isValidTarget(null)).toBe(false)
    expect(isValidTarget(1)).toBe(false)
  })

  it('RENDERERS：三端齐全且与模板目录一一对应', () => {
    const values = RENDERERS.map((r) => r.value).sort()
    expect(values).toEqual(['antdv', 'vue2', 'vue3'])
    for (const r of RENDERERS) {
      expect(existsSync(join(TEMPLATES_DIR, r.value)), `模板目录缺 ${r.value}`).toBe(true)
      // 每个模板都要能独立安装：必须有 package.json 与入口
      expect(existsSync(join(TEMPLATES_DIR, r.value, 'package.json'))).toBe(true)
      expect(existsSync(join(TEMPLATES_DIR, r.value, 'index.html'))).toBe(true)
    }
  })

  it('isEmptyEnough：不存在/空目录/只有 .git 时可写；有其它文件时不可写', () => {
    const fresh = join(tmp, 'fresh')
    expect(isEmptyEnough(fresh), '不存在的目录应视为可写').toBe(true)

    mkdirSync(fresh)
    expect(isEmptyEnough(fresh), '空目录应可写').toBe(true)

    mkdirSync(join(fresh, '.git'))
    expect(isEmptyEnough(fresh), '只有 .git 时应可写').toBe(true)

    writeFileSync(join(fresh, 'a.txt'), 'x')
    expect(isEmptyEnough(fresh), '有其它文件时不可写').toBe(false)
  })

  it('copyTemplate：递归拷贝，且 `_gitignore` 还原成 `.gitignore`', () => {
    const dest = join(tmp, 'out')
    copyTemplate(join(TEMPLATES_DIR, 'vue3'), dest)

    expect(existsSync(join(dest, 'package.json'))).toBe(true)
    expect(existsSync(join(dest, 'src')), '嵌套目录没递归拷贝').toBe(true)
    // 关键：npm 发包会剥掉真实 dotfile，模板里用 _ 前缀存，拷贝后必须还原
    expect(existsSync(join(dest, '.gitignore')), '_gitignore 没还原成 .gitignore').toBe(true)
    expect(existsSync(join(dest, '_gitignore')), '不应留下 _gitignore 原文件').toBe(false)
  })

  it('rewritePackageName：只改 name，其余字段原样保留', () => {
    const dest = join(tmp, 'pkg')
    mkdirSync(dest, { recursive: true })
    writeFileSync(
      join(dest, 'package.json'),
      JSON.stringify({ name: 'template-placeholder', version: '1.2.3', dependencies: { vue: '^3.2.0' } }, null, 2),
    )

    rewritePackageName(dest, 'my-order-admin')

    const pkg = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf-8'))
    expect(pkg.name).toBe('my-order-admin')
    expect(pkg.version, '不该改动 version').toBe('1.2.3')
    expect(pkg.dependencies.vue, '不该改动 dependencies').toBe('^3.2.0')
  })

  it('rewritePackageName：目标目录没有 package.json 时静默跳过（不抛错）', () => {
    const dest = join(tmp, 'empty')
    mkdirSync(dest)
    expect(() => rewritePackageName(dest, 'x')).not.toThrow()
  })

  it('writeMcpConfig：写出 .mcp.json，server 指向 @es-plus/mcp-server', () => {
    const dest = join(tmp, 'mcp')
    mkdirSync(dest)
    writeMcpConfig(dest)

    const file = join(dest, '.mcp.json')
    expect(existsSync(file), '.mcp.json 没写出来').toBe(true)
    const cfg = JSON.parse(readFileSync(file, 'utf-8'))
    expect(cfg.mcpServers).toBeTruthy()
    const server = cfg.mcpServers['es-plus']
    expect(server, '缺 es-plus 这个 server 键').toBeTruthy()
    expect(server.command).toBe('npx')
    expect(server.args.join(' ')).toContain('@es-plus/mcp-server')
  })

  it('端到端形状：拷模板 + 改包名 + 写 MCP 后，产物是一个自洽项目', () => {
    const dest = join(tmp, 'full')
    for (const target of ['vue3', 'vue2', 'antdv']) {
      const d = join(dest, target)
      copyTemplate(join(TEMPLATES_DIR, target), d)
      rewritePackageName(d, `demo-${target}`)
      writeMcpConfig(d)

      const pkg = JSON.parse(readFileSync(join(d, 'package.json'), 'utf-8'))
      expect(pkg.name).toBe(`demo-${target}`)
      // 模板必须声明对应的渲染包（否则用户装完发现少了东西）
      const deps = { ...pkg.dependencies, ...pkg.devDependencies }
      const expectedPkg =
        target === 'vue3' ? '@es-plus/vue3' : target === 'vue2' ? '@es-plus/vue2' : '@es-plus/adapter-antdv'
      expect(
        Object.keys(deps).some((k) => k === expectedPkg),
        `${target} 模板的 package.json 没有声明 ${expectedPkg}`,
      ).toBe(true)
      expect(existsSync(join(d, '.mcp.json'))).toBe(true)
    }
  })
})

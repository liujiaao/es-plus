#!/usr/bin/env node
/**
 * 零依赖静态文件服务（仅 e2e 用）。
 *
 * 为什么需要它：es-eui 是 webpack 产物（没有 `vite preview`），而 e2e 要跑它的构建产物
 * 而不是 dev server —— 用 `http-server` 这类第三方包会给 CI 增加一个下载步骤，
 * 且版本漂移会让「本地过、CI 挂」。这里 60 行足够：静态文件 + SPA 回退 + 正确 mime。
 *
 * 用法：node scripts/serve-static.mjs <dir> <port>
 * 退出码：0 = 正常；非 0 = 启动失败。
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const [dirArg, portArg] = process.argv.slice(2)
if (!dirArg || !portArg) {
  console.error('用法: node scripts/serve-static.mjs <dir> <port>')
  process.exit(2)
}
const root = resolve(dirArg)
const port = Number(portArg)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
}

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
    // 目录穿越防护：normalize 后必须仍在 root 下
    const rel = normalize(urlPath).replace(/^([/\\])+/, '')
    let file = join(root, rel)

    let info = await stat(file).catch(() => null)
    if (info?.isDirectory()) {
      file = join(file, 'index.html')
      info = await stat(file).catch(() => null)
    }
    if (!info) {
      // SPA 回退：hash 路由下所有路径都落到 index.html
      file = join(root, 'index.html')
      info = await stat(file).catch(() => null)
    }
    if (!info) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('404')
      return
    }
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
    res.end(body)
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(String(e?.message ?? e))
  }
})

server.listen(port, () => {
  console.log(`[serve-static] ${root} → http://localhost:${port}`)
})

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)))

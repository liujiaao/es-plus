/**
 * 资源地址（base 感知）—— Pages 镜像在 `/es-plus/` 子路径下也能取到 public/ 里的图片。
 * 站内硬编码 `/product/<name>.png` 在自定义域（base `/`）正常，在 Pages 会 404（实网 gate 曾记警告）。
 */
export function assetUrl(path) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  return `${base}${String(path).replace(/^\//, '')}`
}

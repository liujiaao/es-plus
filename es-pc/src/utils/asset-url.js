/** 资源地址（base 感知）：Pages 镜像 `/es-plus/es-pc/` 下也取得到 public/product 图片。 */
export function assetUrl(path) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  return `${base}${String(path).replace(/^\//, '')}`
}

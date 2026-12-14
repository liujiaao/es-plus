/**
 * few-shot 集的**版本与指纹**（A37）。
 *
 * ## 问题
 *
 * 此前 few-shot 没有版本号、也没有指纹：模型/宿主无法判断「我拿到的这套示例是哪一版」，
 * 评测产物也只能靠整份 prompt 的指纹间接推断。A37 要求把版本与指纹**写进 prompt 本身**，
 * 这样：
 *   · 宿主日志里能直接看到版本（不用重新算哈希）；
 *   · 示例集被改动时，版本/指纹一起变，模型与评测都看得见；
 *   · 与 `promptFingerprint`（artifact 里那份）互相印证：同一个 fingerprint 应两处一致。
 *
 * ## 为什么不用 node:crypto
 *
 * `@es-plus/shared` 会被浏览器侧打包（站点与宿主共用），引入 `node:crypto` 会让浏览器
 * 构建失败。这里用 **FNV-1a 32bit**：纯 JS、无依赖、对「同输入必同、改一个字节必不同」
 * 足够（它不是抗碰撞用途，和 corpusHash 的 16 位截断同一意图）。
 */

/** 语义化版本：few-shot 内容发生**语义**变更时手动 +1（措辞错别字可不动）。 */
export const FEW_SHOT_VERSION = 'v1'

/** FNV-1a 32bit → 8 位十六进制。纯函数、跨平台稳定（不做 Unicode 归一，保持字节语义）。 */
export function fnv1aHex8(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/**
 * 计算 few-shot 集指纹。
 *
 * 稳定性要求：传入的序列化文本必须**顺序稳定**（few-shot 是数组，顺序本身就是教学顺序，
 * 故直接按数组顺序序列化，不排序）。
 */
export function fewShotFingerprint(entries: unknown): string {
  return fnv1aHex8(JSON.stringify(entries))
}

/**
 * prompt 头部的元信息行（A37）。
 *
 * 措辞里明确「不要改动/复述这一行」：它是给宿主与评测读的，不是给模型自由发挥的内容。
 */
export function fewShotMetaLine(meta: { version: string; count: number; fingerprint: string }): string {
  return `Few-shot set: version=${meta.version}, examples=${meta.count}, fingerprint=${meta.fingerprint} (metadata for hosts and the accuracy eval — do not paraphrase this line into the output).`
}

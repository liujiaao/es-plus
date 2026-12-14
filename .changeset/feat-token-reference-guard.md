---
"@es-plus/core": patch
---

新守卫：CSS 变量**引用必须已定义**（补 `check-design-tokens` 的抓不到的缺口）。

## 缺口是上一轮自己撞出来的

`check-design-tokens` 只查「有没有写字面量颜色/尺寸」，**查不出「引用了不存在的变量」**。
而后者更隐蔽：

```css
color: var(--text-color-placeholder);   /* 变量从未定义、也没有 fallback */
```

这一行在浏览器里**不报错**，颜色静默退回继承值 —— 视觉上只是「颜色好像不太对」。
上一轮我给组件总览页用了 4 个不存在的令牌（`--es-radius-pill` / `--es-shadow-card` /
`--es-border-width` / `--es-success-bg`），有的带 fallback（能跑、看不出问题）、
有的不带（直接失效）。**设计令牌守卫全程是绿的** —— 因为「零字面量」不等于「引用有效」。

## 新守卫 `check:token-references`（第 168 步）

全仓扫描 `var(--x)` 引用与 `--x:` 定义取差集。差集里的每一项必须：

1. 在 `RUNTIME_PROVIDED` 里显式登记（库在运行时注入），或
2. 被修掉（改用已定义令牌 / 补定义）。

## 首次运行抓到 5 类真问题（全部修掉，不是登记豁免）

| 变量 | 处数 | 实情 | 处理 |
| --- | --- | --- | --- |
| `--es-radius-pill` | 2 | 上轮我自己写的、令牌不存在（有 fallback 所以看不出） | → `--es-radius-lg` |
| `--code-font-family` | 4 | 令牌不存在，设计令牌里已有 `--es-font-mono` | → `--es-font-mono` |
| `--text-color-placeholder` | 2 | 不存在且其中一处**没有 fallback** → 颜色静默失效 | → `--es-text-tertiary` |
| `--el-*` | 11 | Element Plus 运行时注入 | 登记豁免（写明谁提供） |
| `--es-plus-table-*` | 2 | 本库表格通过 inline style 注入 | 登记豁免（写明注入位置） |

## 一次刻意的「记一笔」

`RUNTIME_PROVIDED` 的键按**前缀或全名**匹配，且带一条反向检查：登记过但已无人引用的
豁免会提醒删除 —— 豁免清单和别的 debt 清单一样要能缩小，否则会慢慢变成
「什么都能放过」的垃圾桶。

另加空扫描防护：扫描面为空（定义 0 / 引用 0）直接判红，而不是打印「全部有定义」。

## 反向验证（三个方向）

- 注入一个不存在的变量（**带 fallback**，最隐蔽的形态）→ 精确报出变量名与文件；
- 把扫描目录改成不存在的路径 → 报「本守卫正在空转」，不是绿；
- 还原后全绿。

三站构建通过（`--es-font-mono` / `--es-text-tertiary` 都是真实令牌）。

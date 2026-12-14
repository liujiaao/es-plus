---
"@es-plus/shared": patch
---

修复：错误信息「说了等于没说」（A13）。

两类真实症状，共同点是**读者拿不到可操作的信息**：

## 1. `emitScene` 缺必填键时只剩 JS 内部细节

```js
emitScene({ scene: 'table', intent: { columns: [...] } })
// → Error generating table: Cannot read properties of undefined (reading 'length')
```

既没有字段路径，也没说该补什么 —— 读者只会以为库坏了。现在发射抛错时用 P13 的
`validateIntentPlan` 把错误**富化**（纯增量：只有异常时才跑，不影响正常路径）：

```
Error generating table: 输入不合场景契约（1 处）
  - /fields: required key "fields" is missing for scene 'table'.
该场景接受的键：fields, apiUrl, target, typescript, i18n, tableOptions, pagination,
  rowButtons, columns, treeConfig, expandConfig, mergeConfig, rowkey
补齐上面这些键后重试即可。原始异常：Cannot read properties of undefined (reading 'length')
```

判据是「能不能定位」：校验报出 issue = 输入不合契约（列路径 + 改法）；一条 issue 都没有
= 发射器自身的问题（真 bug），此时**保留原始 message**，不把 bug 伪装成「你的配置写错了」。

## 2. `generateFromConfig` 的错误缺 did-you-mean 与改法

此前只有 `path: message`。现在：

- **按 Zod issue code 给「改法」**（`invalid_type` / `invalid_value` / `invalid_union` /
  `too_small` / `invalid_format` …）。注意 Zod 4 把枚举与字面量合并成了 `invalid_value`，
  Zod 3 的 `invalid_enum_value` / `invalid_literal` 不再出现 —— 只写旧码的话，最常见的
  「formtype 填错」恰恰没有提示（实测发现）。
- **未知键单独成块 + did-you-mean**，并点明后果「不会被读取，产物里也不会出现」。
  这正是「配置看着对、产物里那个键没有」的根源。
- 头部带「共几处」，便于判断是否值得一次修完。

示例（真实输出）：

```
generateFromConfig: 配置未通过 StructuredCrudConfigSchema 校验（2 处）
  - fields: Invalid input: expected array, received undefined
      改法：类型不符 —— 对照该键在 schema 里的声明类型填值…
  - fields.0.formtype: Invalid option: expected one of "Input"|…
      改法：取值不在允许集合内 —— 用错误里列出的允许值之一（注意大小写：`Input` ≠ `input`）

未知键（这些键不会被读取，产物里也不会出现）：
  - /action: 未知键 "action" —— did you mean "actions"?
  - /fidels: 未知键 "fidels" —— did you mean "fields"?
```

## 刻意没做的一件事

`generateFromConfig` 对**嵌套层未声明的键**仍然不抛错（`attrs.cleareble` 被 zod 静默 strip）。
把这条也变成硬失败属于**收紧契约**（A2 的范畴，`validate_config` 已经这么做），
不在「错误信息质量」这次改动里夹带 —— 否则会顺带改变既有调用方的通过/失败边界。

## 测试

`packages/shared/__tests__/a13-actionable-errors.spec.ts` 8 条：did-you-mean、改法、
枚举大小写提示、总数、合法配置回归；emitScene 的契约问题 + 接受键 + 原始异常保留 +
不把 TypeError 当唯一信息 + 合法意图照常发射。

反向验证：撤掉两处富化 → 5 条红。

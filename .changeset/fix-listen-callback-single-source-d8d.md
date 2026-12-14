---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：`getListenToCallBack` 三份副本收敛到 core（D8 同类副本）。

## 缺陷

三端各写一份 `getListenToCallBack`（vue3 9 行 / vue2 7 行 / antdv 7 行），逻辑逐字相同，
只有缩进不同。这类副本的代价不是行数，而是**改一处忘两端** ——
比如某端给宿主回调加了保护，另两端就没有。

## 收敛

core 新增 `invokeListenToCallBack(listenToCallBack, eventName, params)`：解析全部复用
既有的 `getCallback`（含旧名别名 `brcb`/`qrcb`/`crtn`），本函数只补两条 ——
没配置 → `undefined`；解析结果不是函数 → `undefined`。

三端删掉本地定义，2 个调用点（`onBeforeRequest` / `onAfterResponse`）直接调 core；
顺带把已无用的 `getCallback` 导入换成 `invokeListenToCallBack`。

## 一个差点写错的约定

我最初在注释里写「`listenToCallBack` 支持单个函数对所有事件生效」。查 `getCallback`
后确认**不成立**：它按属性名取值（`cb[name]`），函数上没有该属性 → 传裸函数会被静默跳过。
这是既有约定，已改正注释并**用测试钉住**（`裸函数不对全部事件生效`），
免得后来者按「单函数通用」的直觉改错。

## 守卫

`check-request-single-source` 的受保护单源清单加入 `invokeListenToCallBack`，
并把历史名 `getListenToCallBack` 一起纳入 —— 防止有人按老名字再写一份。
债务仍是 0/0。

## 测试

`packages/core/__tests__/request-d8d-listen-callback.spec.ts` 9 条：映射形态命中、
未命中返回 undefined、裸函数不生效、旧名别名可用、新名优先于旧名、未配置多形态、
返回值透传（含 falsy）、宿主抛错冒泡、参数引用透传。

反向验证：把「按事件名解析」改成「取第一个函数」→ 2 条红
（`expected { rewritten: true } to be 'after'` —— 事件名被忽略后调错了回调）。

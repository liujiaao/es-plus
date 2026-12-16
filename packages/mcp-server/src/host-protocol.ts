/**
 * P2-2 `host-protocol@1` —— 宿主闭环协议：生成信封的 `host` 块 + 确定性校验器 `verify_artifact`。
 *
 * ## 为什么需要它
 *
 * 生成工具此前只返回「产物 + 身份」；宿主拿到后下一步该做什么（回读？校验？改哪里？多少预算？）
 * 全靠各自 prompt 约定。host-protocol 把「生成后怎么闭环」写成**机器可读块**，并提供一个
 * **只判不改** 的确定性校验器，让宿主在无模型、无网络的情况下也能跑通
 * `validate → generate → read → patch → verify`。
 *
 * ## 状态机（`HOST_STATES`）
 *
 *   draft ──validate──▶ validated ──generate──▶ generated ──read──▶ read
 *                                                   │                │
 *                                                   ├──verify──▶ verified
 *                                                   └──patch───▶ patched ──verify──▶ verified
 *
 * - `patch` 调 `patch_config`（`es-plus.patch@1`，只返回新 config、不写盘；与 CLI `es-plus patch`、
 *   shared `applyConfigPatch` 同源）—— `ownership.patch = { contract, via: 'mcp-tool', tool: 'patch_config' }`；
 *   自定义宿主也可本地调 `applyConfigPatch`（`via: 'host-local'`）。
 * - `verify` 调用 `verify_artifact`（本协议内注册的确定性工具，0 模型调用）。
 *
 * ## 与信封的关系
 *
 * `host` 块由 MCP 层在**成功信封**上附加（`withEnvelope`），**不参与** `fingerprint`：同一份
 * 产物的身份不因多一个宿主导航块而改变。失败分支没有信封，也没有 `host` 块。
 *
 * ## 单一真源
 *
 * 状态机、`host` 块构造、`verify_artifact` 校验逻辑、`esplus://host-protocol` 资源文本都在本文件；
 * 守卫 `check:host-protocol` 直接验证三处（信封 / 工具 / 资源）一致。
 */
import type { ArtifactEnvelope, CompositionEnvelope, CompositionV4Envelope } from "@es-plus/shared";
import type { ToolProfile } from "./profile.js";

export const HOST_PROTOCOL_CONTRACT = "esplus.host@1" as const;
export const VERIFY_ARTIFACT_CONTRACT = "esplus.verify@1" as const;

export const HOST_STATES = ["draft", "validated", "generated", "read", "patched", "verified"] as const;
export type HostState = (typeof HOST_STATES)[number];
export type HostAction = "validate" | "generate" | "read" | "patch" | "verify";

const TRANSITIONS: Record<HostAction, { from: readonly HostState[]; to: HostState }> = {
  validate: { from: ["draft"], to: "validated" },
  generate: { from: ["validated", "draft"], to: "generated" },
  read: { from: ["generated", "patched", "verified"], to: "read" },
  patch: { from: ["generated", "read", "verified"], to: "patched" },
  verify: { from: ["generated", "read", "patched"], to: "verified" },
};

/** 从 `from` 状态执行 `action` 是否合法。 */
export function canHostTransition(from: HostState, action: HostAction): boolean {
  return TRANSITIONS[action]?.from.includes(from) ?? false;
}

/** 执行状态迁移；非法迁移抛出带当前/目标状态与允许动作的错误。 */
export function transitionHostState(from: HostState, action: HostAction): HostState {
  if (!canHostTransition(from, action)) {
    const allowed = (Object.keys(TRANSITIONS) as HostAction[]).filter((a) => canHostTransition(from, a));
    throw new Error(
      `esplus.host@1: 非法状态迁移 ${from} --${action}--> ？允许的动作：${allowed.join(", ") || "（终态）"}`,
    );
  }
  return TRANSITIONS[action].to;
}

export type HostToolName = "generate_scene" | "generate_crud" | "generate_composition";

export interface HostBlock {
  contract: typeof HOST_PROTOCOL_CONTRACT;
  /** 生成完成后的状态（本工具刚产出产物）。 */
  state: "generated";
  /** 全量状态词表（宿主状态机）。 */
  states: readonly HostState[];
  ownership: {
    generator: "es-plus";
    managed: "generator";
    /** handoff@1 的 host 区 id（无 handoff 时为空）。 */
    hostRegions: string[];
    patch: {
      contract: "es-plus.patch@1";
      /** 'mcp-tool' = 调 patch_config；'host-local' = 宿主本地调 @es-plus/shared applyConfigPatch。 */
      via: "mcp-tool" | "host-local";
      /** 'via: mcp-tool' 时指向 patch_config（两档 profile 均注册）。 */
      tool?: "patch_config";
      note: string;
    };
  };
  preflight: {
    required: false;
    tools: string[];
    note: string;
  };
  runtime: {
    target: string | null;
    mode: string | null;
    entry: string;
    files: string[];
  };
  preview: {
    entry: string;
    hint: string;
  };
  verify: {
    tool: "verify_artifact";
    contract: typeof VERIFY_ARTIFACT_CONTRACT;
    filesFrom: "envelope.files";
    target?: string;
    mode?: string;
  };
  next: Array<{
    tool: string;
    reason: string;
    filesFrom?: "envelope.files";
    target?: string;
    mode?: string;
  }>;
  /** 成本预算（`maxModelCalls` / `maxTokens`；确定性步骤 0 模型调用）。 */
  budget: {
    maxModelCalls: number;
    maxTokens: number;
    note: string;
  };
}

type AnyEnvelope = ArtifactEnvelope | CompositionEnvelope | CompositionV4Envelope;

function isCompositionEnvelope(env: AnyEnvelope): env is CompositionEnvelope | CompositionV4Envelope {
  return "page" in env && "nodes" in env;
}

/** 信封里的全部文件（组合页 = page + 各片段节点文件；去重）。 */
export function envelopeFiles(env: AnyEnvelope): Array<{ path: string; code: string }> {
  const out: Array<{ path: string; code: string }> = [];
  const seen = new Set<string>();
  const push = (f: { path?: unknown; code?: unknown } | undefined): void => {
    if (!f || typeof f.path !== "string" || typeof f.code !== "string") return;
    if (seen.has(f.path)) return;
    seen.add(f.path);
    out.push({ path: f.path, code: f.code });
  };
  if (isCompositionEnvelope(env)) {
    push(env.page as { path: string; code: string });
    for (const node of env.nodes ?? []) {
      for (const f of node.files ?? []) push(f as { path: string; code: string });
    }
  } else {
    for (const f of env.files ?? []) push(f as { path: string; code: string });
  }
  return out;
}

/** 信封里 handoff@1 的 host 区 id。 */
function hostRegionsOf(env: AnyEnvelope): string[] {
  const ids = new Set<string>();
  const collect = (files: readonly unknown[] | undefined): void => {
    for (const raw of files ?? []) {
      const regions = (raw as { regions?: Array<{ id?: unknown; kind?: unknown }> })?.regions
      if (!Array.isArray(regions)) continue
      for (const r of regions) if (r && r.kind === "host" && typeof r.id === "string") ids.add(r.id)
    }
  }
  if (isCompositionEnvelope(env)) {
    collect([env.page]);
    for (const node of env.nodes ?? []) collect(node.files)
  } else {
    collect(env.files)
  }
  return [...ids];
}

function targetModeOf(env: AnyEnvelope, tool: HostToolName): { target: string | null; mode: string | null } {
  const target = typeof (env as { target?: unknown }).target === "string" ? String((env as { target: string }).target) : null
  if (tool === "generate_composition") return { target, mode: "composition" }
  const mode = typeof (env as { mode?: unknown }).mode === "string" ? String((env as { mode: string }).mode) : null
  return { target, mode }
}

/** 在成功信封上构造 host 块（纯函数；不含/不改指纹）。 */
export function buildHostBlock(input: {
  tool: HostToolName;
  profile: ToolProfile;
  envelope: AnyEnvelope;
}): HostBlock {
  const { tool, envelope } = input
  const files = envelopeFiles(envelope)
  const filePaths = files.map((f) => f.path)
  const { target, mode } = targetModeOf(envelope, tool)
  const entry =
    files.find((f) => f.path.endsWith(".vue"))?.path ?? files[0]?.path ?? (isCompositionEnvelope(envelope) ? envelope.page.path : "")
  const verifyArgs = {
    filesFrom: "envelope.files" as const,
    ...(target ? { target } : {}),
    ...(mode ? { mode } : {}),
  }
  const next: HostBlock["next"] =
    tool === "generate_composition"
      ? [
          {
            tool: "verify_artifact",
            reason: "确定性校验组合页与节点文件（只判不改，0 模型调用）",
            ...verifyArgs,
          },
          {
            tool: "generate_composition",
            reason: "改节点 / 接线 / 布局后重新组合（组合页不消费单页 IR）",
          },
        ]
      : [
          {
            tool: "read_page",
            reason: "回读产物与出处（改一列 / 改按钮前先确认现状）",
          },
          {
            tool: "verify_artifact",
            reason: "确定性校验产物（只判不改，0 模型调用）",
            ...verifyArgs,
          },
        ]
  return {
    contract: HOST_PROTOCOL_CONTRACT,
    state: "generated",
    states: [...HOST_STATES],
    ownership: {
      generator: "es-plus",
      managed: "generator",
      hostRegions: hostRegionsOf(envelope),
      patch: {
        contract: "es-plus.patch@1",
        via: "mcp-tool",
        tool: "patch_config",
        note:
          "调 patch_config（只返回新 config、不写盘；stale-base/no-change 语义）改 config 后重新生成；自定义宿主也可本地调 @es-plus/shared applyConfigPatch（via: host-local）。",
      },
    },
    preflight: {
      required: false,
      tools: ["validate_intent", "validate_config"],
      note: "可选预检（确定性、0 模型调用）：validate_intent 校验意图，validate_config 校验配置；均非生成前置。",
    },
    runtime: { target, mode, entry, files: filePaths },
    preview: {
      entry,
      hint: "宿主在自己的框架里挂载 entry 预览；本工具不启动预览服务，也不写宿主工程目录。",
    },
    verify: {
      tool: "verify_artifact",
      contract: VERIFY_ARTIFACT_CONTRACT,
      filesFrom: "envelope.files",
      ...(target ? { target } : {}),
      ...(mode ? { mode } : {}),
    },
    next,
    budget: {
      maxModelCalls: 1,
      maxTokens: 8000,
      note: "本次生成 1 次模型调用；read / verify / patch 为确定性步骤（0 模型调用）。",
    },
  }
}

export interface VerifyArtifactInput {
  files: Array<{ path: string; code: string }>
  target?: string
  mode?: string
  compileLog?: string
}

export interface VerifyCheck {
  id: string
  ok: boolean
  detail?: string
}

export interface VerifyArtifactResult {
  contract: typeof VERIFY_ARTIFACT_CONTRACT
  passed: boolean
  checks: VerifyCheck[]
  failures: string[]
  summary: { files: number; target: string | null; mode: string | null }
}

const TARGETS = ["vue3", "vue2", "antdv"]
const MODES = ["schema", "sfc", "composition"]
const COMPILE_ERROR_PATTERNS: Array<[RegExp, string]> = [
  [/error TS\d+/i, "TypeScript error"],
  [/SyntaxError/i, "SyntaxError"],
  [/Failed to compile/i, "compile failure"],
  [/Build failed/i, "build failure"],
  [/Transform failed/i, "transform failure"],
  [/Internal server error/i, "vite internal error"],
]

function isSafeRelPath(path: string): boolean {
  if (!path || path.includes("\0") || path.includes("\\")) return false
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.includes("://")) return false
  return !path.split("/").some((seg) => seg === ".." || seg === "")
}

/**
 * 确定性校验器（只判不改）：文件形状 / 路径安全 / target·mode / SFC 结构 / compileLog 错误扫描。
 * 不读磁盘、不写文件、不调用模型；`compileLog` 由宿主传入。
 */
export function verifyArtifact(input: VerifyArtifactInput): VerifyArtifactResult {
  const checks: VerifyCheck[] = []
  const add = (id: string, ok: boolean, detail?: string): void => {
    checks.push({ id, ok, ...(detail ? { detail } : {}) })
  }
  const files = Array.isArray(input.files) ? input.files : []
  const shapeOk = files.length > 0 && files.every((f) => f && typeof f.path === "string" && typeof f.code === "string" && f.code.length > 0)
  add("files.shape", shapeOk, shapeOk ? `${files.length} file(s)` : "files 必须是非空数组，每项 { path, code } 且 code 非空")
  const paths = files.map((f) => (typeof f?.path === "string" ? f.path : ""))
  const uniqueOk = new Set(paths).size === paths.length
  add("files.unique", uniqueOk, uniqueOk ? undefined : "存在重复 path")
  const unsafe = paths.filter((p) => !isSafeRelPath(p))
  add("files.safePath", unsafe.length === 0, unsafe.length ? `不安全/非相对路径：${unsafe.join(", ")}` : undefined)
  const targetOk = input.target === undefined || TARGETS.includes(input.target)
  add("target.valid", targetOk, targetOk ? undefined : `target 只支持 ${TARGETS.join(" / ")}（实际 ${JSON.stringify(input.target)}）`)
  const modeOk = input.mode === undefined || MODES.includes(input.mode)
  add("mode.valid", modeOk, modeOk ? undefined : `mode 只支持 ${MODES.join(" / ")}（实际 ${JSON.stringify(input.mode)}）`)
  const vueFiles = files.filter((f) => typeof f?.path === "string" && f.path.endsWith(".vue"))
  const badVue = vueFiles.filter((f) => !(f.code.includes("<template") && f.code.includes("<script")))
  add(
    "vue.shape",
    badVue.length === 0,
    badVue.length ? `缺少 <template>/<script>：${badVue.map((f) => f.path).join(", ")}` : `${vueFiles.length} 个 .vue 通过结构检查`,
  )
  const log = typeof input.compileLog === "string" ? input.compileLog : ""
  const hit = log ? COMPILE_ERROR_PATTERNS.find(([re]) => re.test(log)) : undefined
  add(
    "compileLog.clean",
    !hit,
    !log ? "未提供 compileLog（跳过编译日志扫描）" : hit ? `compileLog 命中编译错误：${hit[1]}` : "compileLog 无错误特征",
  )
  const failures = checks.filter((c) => !c.ok).map((c) => `${c.id}: ${c.detail ?? "failed"}`)
  return {
    contract: VERIFY_ARTIFACT_CONTRACT,
    passed: failures.length === 0,
    checks,
    failures,
    summary: { files: files.length, target: input.target ?? null, mode: input.mode ?? null },
  }
}

/** `esplus://host-protocol` 资源正文 —— 宿主闭环协议的单一真源（文档 `mcp-server.md` 只做摘要并指向它）。 */
export const HOST_PROTOCOL_DOC = `# esplus.host-protocol@1

生成工具（\`generate_scene\` / \`generate_crud\` / \`generate_composition\`）的**成功**信封在
\`structuredContent.host\` 携带本块；失败分支没有信封 / 没有 host 块。\`host\` 不参与 \`fingerprint\`。

## 契约

\`\`\`json
{
  "contract": "esplus.host@1",
  "state": "generated",
  "states": ["draft", "validated", "generated", "read", "patched", "verified"],
  "ownership": {
    "generator": "es-plus",
    "managed": "generator",
    "hostRegions": [],
    "patch": { "contract": "es-plus.patch@1", "via": "mcp-tool", "tool": "patch_config", "note": "..." }
  },
  "preflight": { "required": false, "tools": ["validate_intent", "validate_config"], "note": "..." },
  "runtime": { "target": "vue3", "mode": "schema", "entry": "Page.vue", "files": ["Page.vue"] },
  "preview": { "entry": "Page.vue", "hint": "..." },
  "verify": { "tool": "verify_artifact", "contract": "esplus.verify@1", "filesFrom": "envelope.files" },
  "next": [
    { "tool": "read_page", "reason": "..." },
    { "tool": "verify_artifact", "reason": "...", "filesFrom": "envelope.files" }
  ],
  "budget": { "maxModelCalls": 1, "maxTokens": 8000, "note": "..." }
}
\`\`\`

- \`next[].tool\` **必须**在当前 profile 已注册（front-door / full 均注册 \`read_page\`、\`verify_artifact\`、
  \`generate_composition\`）。\`filesFrom: "envelope.files"\` 表示调用该工具时把信封里的 \`files\` 传过去。
- \`verify\` 与 \`next\` 里的 \`target\` / \`mode\` 来自产物身份；\`mode\` 对组合页固定为 \`composition\`。
- \`ownership.hostRegions\` = handoff@1 的 host 区 id（没有 handoff 时为空）。
- ownership.patch = { contract: "es-plus.patch@1", via: "mcp-tool", tool: "patch_config" }：调 patch_config
  （只返回新 config、不写盘；与 CLI es-plus patch / shared applyConfigPatch 同源）；自定义宿主也可本地调
  applyConfigPatch（via: "host-local"）。
- \`preflight\` 只是可选预检建议（确定性、0 模型调用），不是生成前置。

## 状态机

\`\`\`
draft ──validate──▶ validated ──generate──▶ generated ──read──▶ read
                                               │                 │
                                               ├──verify──▶ verified
                                               └──patch───▶ patched ──verify──▶ verified
\`\`\`

| action | 允许的 from | to |
| --- | --- | --- |
| validate | draft | validated |
| generate | draft / validated | generated |
| read | generated / patched / verified | read |
| patch | generated / read / verified | patched |（调 patch_config 或本地 applyConfigPatch）
| verify | generated / read / patched | verified |

非法迁移必须报错（\`transitionHostState\`），不允许静默把状态改掉。

## verify_artifact（只判不改）

输入：\`{ files: [{ path, code }], target?: "vue3"|"vue2"|"antdv", mode?: "schema"|"sfc"|"composition", compileLog?: string }\`。
返回 JSON：\`{ contract: "esplus.verify@1", passed, checks[], failures[], summary }\`。

| check | 判据 |
| --- | --- |
| files.shape | 非空数组；每项 \`{ path, code }\` 且 code 非空 |
| files.unique | path 唯一 |
| files.safePath | 相对路径；禁绝对路径 / 盘符 / \`\\\\\` / \`..\` / URL / NUL |
| target.valid | vue3 / vue2 / antdv（未给则跳过） |
| mode.valid | schema / sfc / composition（未给则跳过） |
| vue.shape | 每个 \`.vue\` 含 \`<template\` 与 \`<script\` |
| compileLog.clean | 宿主传入的 compileLog 不含 error TS / SyntaxError / Failed to compile / Build failed / Transform failed / Internal server error（未给则跳过） |

它**不写文件、不读磁盘、不调用模型**；编译由宿主负责，\`compileLog\` 只是把结果交给它判。

## 参考闭环（无模型、无网络）

1. \`draft\`：宿主写 \`config\`（或 intent）；
2. \`validate\`：可选 \`validate_intent\` / \`validate_config\` → \`validated\`；
3. \`generate\`：\`generate_scene\` / \`generate_crud\` / \`generate_composition\` → 信封 + \`host\`（\`generated\`）；
4. \`read\`：\`read_page({ code })\`（或组合页直接读）→ \`read\`；
5. \`patch\`：\`patch_config({ config, ops, baseHash })\`（或本地 \`applyConfigPatch\`）得新 config → \`patched\`；
6. 用新 config 重新生成（\`generate_from_config\` / 宿主 \`generateFromConfig\`；或直接沿用当前产物）；
7. \`verify\`：\`verify_artifact({ files: envelope.files, target, mode, compileLog })\` → \`verified\`。

每一步只依赖上一步的产物与确定性工具；预算 \`budget.maxModelCalls\` 只计生成阶段的模型调用。
`;

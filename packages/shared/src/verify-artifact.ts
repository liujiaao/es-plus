/**
 * `esplus.verify@1` —— 确定性产物校验器（**只判不改**）。
 *
 * 这篇实现从 `packages/mcp-server/src/host-protocol.ts` 抽到 shared，原因是：
 *   - MCP 的 `verify_artifact` 工具（只判不改）与 CLI 的 `es-plus verify`（结构裁判 +
 *     可选真实构建）必须共用同一套判据，否则会出现「MCP 说绿、CLI 说红」；
 *   - shared 不依赖 MCP transport，CLI 不必反向依赖 mcp-server。
 *
 * 它只检查：文件形状、唯一/安全相对路径、target/mode 合法性、`.vue` 的
 * `<template>/<script>` 结构、宿主传入的 `compileLog` 错误特征。它**不读盘、不写文件、
 * 不编译、不调用模型**。`compileLog` 由宿主（CLI/Action 或 MCP client）提供；省略时
 * `compile` 裁决为 `skipped`，但 `passed` 仍只代表「结构检查通过」。
 */

export const VERIFY_ARTIFACT_CONTRACT = "esplus.verify@1" as const;

export interface VerifyArtifactInput {
  files: Array<{ path: string; code: string }>;
  target?: string;
  mode?: string;
  compileLog?: string;
}

export interface VerifyCheck {
  id: string;
  ok: boolean;
  detail?: string;
}

export interface VerifyArtifactResult {
  contract: typeof VERIFY_ARTIFACT_CONTRACT;
  passed: boolean;
  checks: VerifyCheck[];
  failures: string[];
  summary: {
    files: number;
    target: string | null;
    mode: string | null;
    /** 编译日志裁决：skipped = 未提供；clean = 无错误特征；error = 命中错误特征。 */
    compile: "skipped" | "clean" | "error";
  };
}

const TARGETS = ["vue3", "vue2", "antdv"];
const MODES = ["schema", "sfc", "composition"];
const COMPILE_ERROR_PATTERNS: Array<[RegExp, string]> = [
  [/error TS\d+/i, "TypeScript error"],
  [/SyntaxError/i, "SyntaxError"],
  [/Failed to compile/i, "compile failure"],
  [/Build failed/i, "build failure"],
  [/Transform failed/i, "transform failure"],
  [/Internal server error/i, "vite internal error"],
];

function isSafeRelPath(path: string): boolean {
  if (!path || path.includes("\0") || path.includes("\\")) return false;
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.includes("://")) return false;
  return !path.split("/").some((seg) => seg === ".." || seg === "");
}

/**
 * 确定性校验器（只判不改）：文件形状 / 路径安全 / target·mode / SFC 结构 / compileLog 错误扫描。
 * 不读磁盘、不写文件、不调用模型；`compileLog` 由宿主传入。
 */
export function verifyArtifact(input: VerifyArtifactInput): VerifyArtifactResult {
  const checks: VerifyCheck[] = [];
  const add = (id: string, ok: boolean, detail?: string): void => {
    checks.push({ id, ok, ...(detail ? { detail } : {}) });
  };
  const files = Array.isArray(input.files) ? input.files : [];
  const shapeOk =
    files.length > 0 &&
    files.every(
      (f) => f && typeof f.path === "string" && typeof f.code === "string" && f.code.length > 0,
    );
  add(
    "files.shape",
    shapeOk,
    shapeOk
      ? `${files.length} file(s)`
      : "files 必须是非空数组，每项 { path, code } 且 code 非空",
  );
  const paths = files.map((f) => (typeof f?.path === "string" ? f.path : ""));
  const uniqueOk = new Set(paths).size === paths.length;
  add("files.unique", uniqueOk, uniqueOk ? undefined : "存在重复 path");
  const unsafe = paths.filter((p) => !isSafeRelPath(p));
  add(
    "files.safePath",
    unsafe.length === 0,
    unsafe.length ? `不安全/非相对路径：${unsafe.join(", ")}` : undefined,
  );
  const targetOk = input.target === undefined || TARGETS.includes(input.target);
  add(
    "target.valid",
    targetOk,
    targetOk
      ? undefined
      : `target 只支持 ${TARGETS.join(" / ")}（实际 ${JSON.stringify(input.target)}）`,
  );
  const modeOk = input.mode === undefined || MODES.includes(input.mode);
  add(
    "mode.valid",
    modeOk,
    modeOk
      ? undefined
      : `mode 只支持 ${MODES.join(" / ")}（实际 ${JSON.stringify(input.mode)}）`,
  );
  const vueFiles = files.filter(
    (f) => typeof f?.path === "string" && f.path.endsWith(".vue"),
  );
  const badVue = vueFiles.filter(
    (f) => !(f.code.includes("<template") && f.code.includes("<script")),
  );
  add(
    "vue.shape",
    badVue.length === 0,
    badVue.length
      ? `缺少 <template>/<script>：${badVue.map((f) => f.path).join(", ")}`
      : `${vueFiles.length} 个 .vue 通过结构检查`,
  );
  const log = typeof input.compileLog === "string" ? input.compileLog : "";
  const hit = log ? COMPILE_ERROR_PATTERNS.find(([re]) => re.test(log)) : undefined;
  const compile = !log ? "skipped" : hit ? "error" : "clean";
  add(
    "compileLog.clean",
    !hit,
    !log
      ? "未提供 compileLog（跳过编译日志扫描）"
      : hit
        ? `compileLog 命中编译错误：${hit[1]}`
        : "compileLog 无错误特征",
  );
  const failures = checks
    .filter((c) => !c.ok)
    .map((c) => `${c.id}: ${c.detail ?? "failed"}`);
  return {
    contract: VERIFY_ARTIFACT_CONTRACT,
    passed: failures.length === 0,
    checks,
    failures,
    summary: {
      files: files.length,
      target: input.target ?? null,
      mode: input.mode ?? null,
      compile,
    },
  };
}

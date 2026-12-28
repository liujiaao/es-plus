import { Command } from "commander";
import pc from "picocolors";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import {
  EVIDENCE_CONTRACT,
  sha256Hex,
  validateEvidenceReport,
  verifyArtifact,
  type EvidenceCommand,
  type EvidenceReport,
} from "@es-plus/shared";

/**
 * `es-plus verify <envelope>` —— 把 MCP `verify_artifact` 的结构裁判延伸到 CLI。
 *
 * 默认只做结构校验（与 MCP 同源）；传入 `--build-command` / `--typecheck-command`
 * 时，在宿主项目里执行显式命令，把真实日志和退出码打包成 `es-plus.evidence@1`。
 * **不会自动 install，也不会执行 envelope 自带命令**。
 */

type EnvelopeLike = {
  contract?: string;
  fingerprint?: string;
  target?: string;
  mode?: string | null;
  files?: Array<{ path?: unknown; code?: unknown }>;
};

function extractEnvelope(raw: unknown): EnvelopeLike {
  const obj = raw as Record<string, unknown> | null;
  if (!obj || typeof obj !== "object") throw new Error("envelope 不是 JSON 对象");
  const candidate =
    (obj.structuredContent as Record<string, unknown> | undefined) ??
    (obj.envelope as Record<string, unknown> | undefined) ??
    obj;
  if (!candidate || typeof candidate !== "object" || !Array.isArray((candidate as EnvelopeLike).files)) {
    throw new Error("envelope 缺少 files 数组（传入 generate 工具 structuredContent 或原始 artifact envelope）");
  }
  return candidate as EnvelopeLike;
}

function safeRelPath(path: string): boolean {
  if (!path || path.includes("\0") || path.includes("\\")) return false;
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.includes("://")) return false;
  return !path.split("/").some((seg) => seg === ".." || seg === "");
}

function materialize(files: Array<{ path: string; code: string }>, dir: string): void {
  for (const file of files) {
    if (!safeRelPath(file.path)) throw new Error(`拒绝写入不安全路径：${file.path}`);
    const target = resolve(dir, ...file.path.split("/"));
    const root = resolve(dir);
    if (target !== root && !target.startsWith(root + sep)) {
      throw new Error(`路径逃逸：${file.path}`);
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.code, "utf-8");
  }
}

function runEvidenceCommand(
  kind: EvidenceCommand["kind"],
  command: string,
  cwd: string,
  reportDir: string,
  index: number,
): EvidenceCommand {
  const started = Date.now();
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: "utf-8",
    maxBuffer: 32 * 1024 * 1024,
    env: {
      ...process.env,
      ESPLUS_VERIFY_DIR: process.env.ESPLUS_VERIFY_DIR ?? "",
    },
  });
  const stdout = typeof result.stdout === "string" ? result.stdout : "";
  const stderr = typeof result.stderr === "string" ? result.stderr : "";
  const log = [
    `$ (${kind}) ${command}`,
    `cwd=${cwd}`,
    `exitCode=${result.status ?? "null"}`,
    "--- stdout ---",
    stdout,
    "--- stderr ---",
    stderr,
  ].join("\n");
  const logFile = `logs/${String(index).padStart(2, "0")}-${kind}.log`;
  mkdirSync(join(reportDir, "logs"), { recursive: true });
  writeFileSync(join(reportDir, logFile), log, "utf-8");
  return {
    kind,
    command,
    cwd,
    exitCode: typeof result.status === "number" ? result.status : 1,
    logFile,
    logSha256: sha256Hex(log),
    durationMs: Date.now() - started,
  };
}

function resolveReportDir(out: string | undefined, cwd: string, fingerprint: string): string {
  if (out) return dirname(resolve(cwd, out));
  return resolve(cwd, ".esplus", "verify", fingerprint);
}

function resolveReportFile(out: string | undefined, reportDir: string, cwd: string): string {
  return out ? resolve(cwd, out) : join(reportDir, "esplus-verify.json");
}

export interface VerifyCommandOptions {
  target?: string;
  mode?: string;
  compileLog?: string;
  materialize?: string;
  buildCommand?: string;
  typecheckCommand?: string;
  out?: string;
  json?: boolean;
}

export interface VerifyCommandResult {
  report: EvidenceReport;
  reportPath: string;
  exitCode: number;
}

/**
 * 同步执行 verify（CLI action 与测试共用）。返回报告与退出码，不调用 process.exit。
 */
export function runVerifyCommand(
  envelopeFile: string,
  options: VerifyCommandOptions = {},
  cwd: string = process.cwd(),
): VerifyCommandResult {
  const envelopePath = resolve(cwd, envelopeFile);
  if (!existsSync(envelopePath)) throw new Error(`envelope 不存在：${envelopePath}`);
  const raw = JSON.parse(readFileSync(envelopePath, "utf-8")) as unknown;
  const envelope = extractEnvelope(raw);
  const files = (envelope.files ?? []).map((f) => ({
    path: String(f.path ?? ""),
    code: String(f.code ?? ""),
  }));
  const target = options.target ?? envelope.target;
  const mode = options.mode ?? envelope.mode ?? undefined;
  const fingerprint = String(envelope.fingerprint ?? "");
  if (!fingerprint) throw new Error("envelope 缺少 fingerprint，无法形成可复核证据");
  const reportDir = resolveReportDir(options.out, cwd, fingerprint);
  const reportPath = resolveReportFile(options.out, reportDir, cwd);
  const initialLog = options.compileLog
    ? readFileSync(resolve(cwd, options.compileLog), "utf-8")
    : undefined;

  let verify = verifyArtifact({
    files,
    ...(target !== undefined ? { target } : {}),
    ...(mode !== undefined ? { mode } : {}),
    ...(initialLog !== undefined ? { compileLog: initialLog } : {}),
  });

  const commands: EvidenceCommand[] = [];
  if (verify.passed) {
    if (options.materialize || options.buildCommand || options.typecheckCommand) {
      const materializeDir = resolve(
        cwd,
        options.materialize ?? join(".esplus", "verify", fingerprint),
      );
      materialize(files, materializeDir);
      process.env.ESPLUS_VERIFY_DIR = materializeDir;
    }
    if (options.buildCommand || options.typecheckCommand) {
      const toRun: Array<{ kind: EvidenceCommand["kind"]; command: string }> = [];
      if (options.buildCommand) toRun.push({ kind: "build", command: options.buildCommand });
      if (options.typecheckCommand)
        toRun.push({ kind: "typecheck", command: options.typecheckCommand });
      for (const [i, item] of toRun.entries()) {
        commands.push(runEvidenceCommand(item.kind, item.command, cwd, reportDir, i));
      }
      const combined = commands
        .map((c) => readFileSync(join(reportDir, c.logFile), "utf-8"))
        .join("\n");
      verify = verifyArtifact({
        files,
        ...(target !== undefined ? { target } : {}),
        ...(mode !== undefined ? { mode } : {}),
        compileLog: [initialLog ?? "", combined].filter(Boolean).join("\n"),
      });
    }
  }

  const report: EvidenceReport = {
    contract: EVIDENCE_CONTRACT,
    generatedAt: new Date().toISOString(),
    artifact: {
      contract: String(envelope.contract ?? "unknown"),
      fingerprint,
      target: target ?? null,
      mode: mode ?? null,
      files: files.map((f) => ({
        path: f.path,
        bytes: Buffer.byteLength(f.code, "utf-8"),
        sha256: sha256Hex(f.code),
      })),
    },
    verify: {
      contract: verify.contract,
      passed: verify.passed,
      checks: verify.checks,
      failures: verify.failures,
    },
    compile: {
      ran: commands.length > 0,
      commands,
    },
    environment: {
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
      ...(process.env.npm_config_user_agent
        ? { packageManager: process.env.npm_config_user_agent.split(" ")[0] }
        : {}),
      ...(process.env.GITHUB_SHA ? { commit: process.env.GITHUB_SHA } : {}),
    },
  };
  const validation = validateEvidenceReport(report);
  if (!validation.valid) {
    throw new Error(`evidence 契约不合法：${validation.errors.join("; ")}`);
  }
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf-8");

  const compileFailed = commands.some((c) => c.exitCode !== 0);
  return {
    report,
    reportPath,
    exitCode: verify.passed && !compileFailed ? 0 : 1,
  };
}

function renderSummary(result: VerifyCommandResult): string {
  const { report, reportPath, exitCode } = result;
  const checks = report.verify.checks;
  const failed = checks.filter((c) => !c.ok);
  const lines = [
    `${exitCode === 0 ? "✓" : "✗"} verify ${report.verify.passed ? "passed" : "failed"}` +
      ` · ${report.artifact.files.length} file(s)` +
      ` · target=${report.artifact.target ?? "(unset)"} mode=${report.artifact.mode ?? "(unset)"}` +
      ` · compile=${report.compile.ran ? "ran" : "skipped"}`,
  ];
  if (failed.length) {
    lines.push("Failures:");
    for (const f of failed) lines.push(`  - ${f.id}: ${f.detail ?? "failed"}`);
  }
  for (const c of report.compile.commands) {
    lines.push(`  ${c.kind}: exit ${c.exitCode} · ${c.logFile} · ${c.command}`);
  }
  lines.push(`Evidence: ${reportPath}`);
  return lines.join("\n");
}

export const verifyCommand = new Command("verify")
  .argument("<envelope>", "artifact envelope JSON（generate 工具的 structuredContent 或原始 envelope）")
  .option("--target <target>", "覆盖 envelope 的 target（vue3 / vue2 / antdv）")
  .option("--mode <mode>", "覆盖 envelope 的 mode（schema / sfc / composition）")
  .option("--compile-log <file>", "宿主提供的编译日志（传给 esplus.verify@1 扫描）")
  .option("--materialize <dir>", "把 envelope.files 安全落盘到该目录（默认 .esplus/verify/<fingerprint>）")
  .option("--build-command <cmd>", "显式构建命令（如 `npm run build`）；不自动 install")
  .option("--typecheck-command <cmd>", "显式类型检查命令（如 `npm run typecheck`）")
  .option("-o, --out <file>", "证据 JSON 输出路径（默认 .esplus/verify/<fingerprint>/esplus-verify.json）")
  .option("--json", "把证据 JSON 打到 stdout")
  .description("Verify an es-plus artifact envelope; optionally run explicit build/typecheck and write es-plus.evidence@1")
  .action((envelopeFile: string, options: VerifyCommandOptions) => {
    try {
      const result = runVerifyCommand(envelopeFile, options);
      if (options.json) {
        console.log(JSON.stringify(result.report, null, 2));
      } else {
        console.log(renderSummary(result));
      }
      if (result.exitCode !== 0) process.exit(result.exitCode);
    } catch (err) {
      console.error(pc.red(`✗ ${err instanceof Error ? err.message : String(err)}`));
      process.exit(1);
    }
  });

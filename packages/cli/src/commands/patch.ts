import { Command } from "commander";
import pc from "picocolors";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  applyConfigPatch,
  configHash,
  type ConfigPatchOperation,
  type ConfigPatchResult,
  type StructuredCrudConfig,
} from "@es-plus/shared";

/**
 * `es-plus patch <config> --ops <ops.json>` —— P2-1 的 CLI patch 入口。
 *
 * 把 shared 的 `applyConfigPatch`（`es-plus.patch@1`）暴露到命令行：
 *   - `--ops` 读 `ConfigPatchOperation[]`（add/remove/replace/test，path 限 `/config/...`）；
 *   - `--base` 传上次的 `nextHash` 做乐观并发（不匹配 → `stale-base`，**不写盘**）；
 *   - `--out` 只在 `applied` 时写新 config；`no-change` / `rejected` 一律不写；
 *   - `--json` 打印完整结果信封（baseHash/nextHash/regionHashes/changedRegions/fieldDiff）。
 *
 * 只做「打补丁 → 新 config」；生成代码仍走 `generateFromConfig` / `generate_scene`
 * （`config → 代码` 确定性，产物与手写新 config 逐字节相同）。
 */
export interface PatchFromTextResult {
  ok: boolean;
  status: "applied" | "no-change" | "rejected";
  result?: ConfigPatchResult;
  /** rejected 时的错误（`code: message`）或输入解析错误。 */
  error?: string;
  /** 仅 `applied` 时给出：新 config 的 JSON 文本（供 `--out` / stdout）。 */
  configText?: string;
}

/** 纯函数：配置文本 + ops 文本 → patch 结果（独立导出便于单测与宿主复用）。 */
export function resolvePatchFromText(
  configText: string,
  opsText: string,
  options: { baseHash?: string } = {},
): PatchFromTextResult {
  let config: unknown;
  try {
    config = JSON.parse(String(configText ?? ""));
  } catch (err) {
    return {
      ok: false,
      status: "rejected",
      error: `配置不是合法 JSON：${err instanceof Error ? err.message : String(err)}`,
    };
  }
  let ops: unknown;
  try {
    ops = JSON.parse(String(opsText ?? ""));
  } catch (err) {
    return {
      ok: false,
      status: "rejected",
      error: `--ops 文件不是合法 JSON：${err instanceof Error ? err.message : String(err)}`,
    };
  }
  if (!Array.isArray(ops)) {
    return { ok: false, status: "rejected", error: "--ops 必须是 JSON 数组（ConfigPatchOperation[]）" };
  }
  // 未传 --base 时以当前 config 的 hash 作为 base（等价于「对当前版本打」）；传了就做 stale-base 校验。
  const baseHash = options.baseHash ?? configHash(config as StructuredCrudConfig);
  const result = applyConfigPatch(config as StructuredCrudConfig, ops as ConfigPatchOperation[], { baseHash });
  if (result.status === "rejected") {
    const e = result.error;
    return { ok: false, status: "rejected", result, error: e ? `${e.code}: ${e.message}` : "patch rejected" };
  }
  return {
    ok: true,
    status: result.status,
    result,
    configText: result.status === "applied" && result.config ? JSON.stringify(result.config, null, 2) : undefined,
  };
}

function summaryOf(res: ConfigPatchResult): string {
  const bits = [`nextHash=${res.nextHash ?? "-"}`];
  if (res.changedRegions?.length) bits.push(`changedRegions=${res.changedRegions.join(",")}`);
  const renamed = res.fieldDiff?.renamed ?? [];
  if (renamed.length) bits.push(`renamed=${renamed.map((r) => `${r.from}→${r.to}(${r.$id})`).join(",")}`);
  return bits.join("; ");
}

export const patchCommand = new Command("patch")
  .argument("<config>", "StructuredCrudConfig JSON 文件")
  .requiredOption("--ops <file>", "patch 操作 JSON 文件（ConfigPatchOperation[]：add/remove/replace/test）")
  .option("--base <hash>", "上次结果里的 nextHash（乐观并发；不匹配 → stale-base，不写盘）")
  .option("-o, --out <file>", "把新 config 写入该文件（只在 status=applied 时写；no-change/rejected 不写）")
  .option("--json", "打印完整 patch@1 结果信封（baseHash/nextHash/regionHashes/changedRegions/fieldDiff）")
  .description("Apply a patch@1 JSON-Patch subset to a StructuredCrudConfig (no-change / stale-base; --out only writes when applied)")
  .action((configFile: string, options: { ops: string; base?: string; out?: string; json?: boolean }) => {
    const configPath = resolve(process.cwd(), configFile);
    const opsPath = resolve(process.cwd(), options.ops);
    if (!existsSync(configPath)) {
      console.error(pc.red(`✗ 配置不存在: ${configPath}`));
      process.exit(1);
    }
    if (!existsSync(opsPath)) {
      console.error(pc.red(`✗ --ops 文件不存在: ${opsPath}`));
      process.exit(1);
    }
    let configText: string;
    let opsText: string;
    try {
      configText = readFileSync(configPath, "utf-8");
      opsText = readFileSync(opsPath, "utf-8");
    } catch (err) {
      console.error(pc.red(`✗ 读取失败: ${err instanceof Error ? err.message : String(err)}`));
      process.exit(1);
    }
    const r = resolvePatchFromText(configText, opsText, { baseHash: options.base });
    if (!r.ok || r.status === "rejected") {
      console.error(pc.red(`✗ patch rejected: ${r.error ?? "unknown"}`));
      process.exit(1);
    }
    if (r.status === "no-change") {
      if (options.json) {
        console.log(JSON.stringify(r.result, null, 2));
      } else {
        console.log(pc.yellow(`ℹ no-change — 不写盘（nextHash=${r.result?.nextHash ?? r.result?.baseHash}）`));
      }
      return;
    }
    // applied
    if (options.out) {
      const outPath = resolve(process.cwd(), options.out);
      writeFileSync(outPath, `${r.configText}\n`);
      console.log(pc.green(`✓ applied → ${outPath}（${summaryOf(r.result!)}）`));
      return;
    }
    if (options.json) {
      console.log(JSON.stringify(r.result, null, 2));
      return;
    }
    console.log(r.configText);
  });

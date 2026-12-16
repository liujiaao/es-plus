import { Command } from "commander";
import pc from "picocolors";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { crudIrFromConfig, readCompositionSource, readPageSource } from "@es-plus/shared";

/**
 * `es-plus ir <file>` —— 从**生成页**（带 `__esPlusSource` 出处）或**StructuredCrudConfig JSON** 打印
 * `CrudPageIR`（`es-plus.crud@4`）。
 *
 * 与 MCP `read_page({ ir: true })` 同一条路：IR 由**读回的 config** 推算（`crudIrFromConfig`），
 * 与 `generateFromConfig(config,{mode:'schema'}).ir` / `<es-crud-page :ir>` 同一份；不反推源码。
 * 组合页（`generate_composition`）没有单页 CRUD IR —— 明确报错，不猜。
 */
export interface IrResolveResult {
  ok: boolean;
  error?: string;
  /** `config` = 输入是 JSON 配置；`page` = 输入是带出处的生成页。 */
  source?: "config" | "page";
  ir?: unknown;
  losses?: unknown[];
  warnings?: string[];
  host?: unknown;
}

/** 纯函数：把「页面源码 / 配置 JSON」解析成 IR（独立导出便于单测）。 */
export function resolveIrFromText(code: string, label = "input"): IrResolveResult {
  const text = String(code ?? "");
  const composed = readCompositionSource(text);
  if (composed.kind === "ok") {
    return {
      ok: false,
      error:
        "组合页（es-plus.composition）没有单页 CrudPageIR —— 它由多个片段与显式接线组成；请用 `read_page` 取回 `compositionPlan` 重放，或改用 <es-crud-page :ir> 的单页 IR。",
    };
  }
  let config: unknown;
  let source: "config" | "page";
  const read = readPageSource(text, label);
  if (read.ok) {
    config = read.source.config;
    source = "page";
  } else {
    try {
      config = JSON.parse(text);
      source = "config";
    } catch {
      return {
        ok: false,
        error: `无法从 ${label} 解析出配置：既不是带 __esPlusSource 出处的生成页，也不是合法 JSON（${read.hint ?? read.error}）。`,
      };
    }
  }
  try {
    const proj = crudIrFromConfig(config as never);
    return {
      ok: true,
      source,
      ir: proj.ir,
      losses: proj.losses as unknown[],
      warnings: proj.warnings,
      host: proj.host,
    };
  } catch (err) {
    return {
      ok: false,
      error: `IR 投影失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export const irCommand = new Command("ir")
  .argument("<file>", "生成页（schema.ts / Page.vue，带 __esPlusSource 出处）或 StructuredCrudConfig JSON 文件")
  .option("-o, --out <file>", "把 IR 写入文件（默认打印到 stdout）")
  .option("--full", "输出 { ir, losses, warnings }（默认只输出 IR 本体）")
  .description("Print CrudPageIR (es-plus.crud@4) for a generated page or a StructuredCrudConfig JSON")
  .action((file: string, options: { out?: string; full?: boolean }) => {
    const filePath = resolve(process.cwd(), file);
    if (!existsSync(filePath)) {
      console.error(pc.red(`✗ 文件不存在: ${filePath}`));
      process.exit(1);
    }
    let code: string;
    try {
      code = readFileSync(filePath, "utf-8");
    } catch (err) {
      console.error(pc.red(`✗ 读取失败: ${err instanceof Error ? err.message : String(err)}`));
      process.exit(1);
    }
    const result = resolveIrFromText(code, file);
    if (!result.ok) {
      console.error(pc.red(`✗ ${result.error ?? "IR 解析失败"}`));
      process.exit(1);
    }
    const payload = options.full
      ? { ir: result.ir, losses: result.losses ?? [], warnings: result.warnings ?? [] }
      : result.ir;
    const text = JSON.stringify(payload, null, 2);
    if (options.out) {
      const outPath = resolve(process.cwd(), options.out);
      writeFileSync(outPath, `${text}\n`);
      console.log(pc.green(`✓ 已写出 CrudPageIR（${filePath} → ${outPath}）`));
      return;
    }
    console.log(text);
  });

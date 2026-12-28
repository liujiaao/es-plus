import { Command } from "commander";
import pc from "picocolors";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DESIGN_TRANSCRIPT_CONTRACT,
  SPEC_INVENTORY_CONTRACT,
  classifySpecInventory,
  designTranscriptToCandidates,
  validateDesignTranscript,
  validateSpecInventory,
  type DesignTranscript,
  type SpecInventory,
} from "@es-plus/shared";

/**
 * `es-plus intake <inventory.json>` —— 第一公里数据的确定性校验/投影。
 *
 * 支持两种契约：
 *   - `es-plus.spec@1`：校验 evidence 引文；通过后调用 shared 覆盖分级（无前门 Zod 形状校验）
 *   - `es-plus.design@1`：校验设计转写引文，投影为 candidate fields / slots（不生成代码）
 *
 * 不做自然语言解析、不调用模型、不落盘生成代码。
 */
export const intakeCommand = new Command("intake")
  .argument("<file>", "es-plus.spec@1 / es-plus.design@1 JSON 文件")
  .option("--json", "输出机器可读结果")
  .description("Validate a spec inventory or design transcript; project design candidates (no code generation)")
  .action((file: string, options: { json?: boolean }) => {
    const filePath = resolve(process.cwd(), file);
    if (!existsSync(filePath)) {
      console.error(pc.red(`✗ 文件不存在：${filePath}`));
      process.exit(1);
    }
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(filePath, "utf-8"));
    } catch (err) {
      console.error(pc.red(`✗ JSON 解析失败：${err instanceof Error ? err.message : String(err)}`));
      process.exit(1);
    }
    const contract = (raw as { contract?: unknown } | null)?.contract;
    if (contract === SPEC_INVENTORY_CONTRACT) {
      const validation = validateSpecInventory(raw);
      if (!validation.valid) {
        console.error(pc.red(`✗ spec inventory 不合法：`));
        for (const e of validation.errors) console.error(`  - ${e}`);
        process.exit(1);
      }
      const inventory = raw as SpecInventory;
      const coverage = classifySpecInventory(inventory);
      if (options.json) {
        console.log(JSON.stringify({ valid: true, contract, coverage }, null, 2));
      } else {
        console.log(
          pc.green(`✓ spec inventory 合法：${inventory.pages.length} 页 · L1 ${coverage.summary.L1} / L2 ${coverage.summary.L2} / L3 ${coverage.summary.L3}`),
        );
        for (const page of coverage.pages) {
          console.log(`  [${page.level}] ${page.name}${page.reasons.length ? ` — ${page.reasons[0]}` : ""}`);
        }
      }
      return;
    }
    if (contract === DESIGN_TRANSCRIPT_CONTRACT) {
      const validation = validateDesignTranscript(raw);
      if (!validation.valid) {
        console.error(pc.red(`✗ design transcript 不合法：`));
        for (const e of validation.errors) console.error(`  - ${e}`);
        process.exit(1);
      }
      const transcript = raw as DesignTranscript;
      const candidates = designTranscriptToCandidates(transcript);
      if (options.json) {
        console.log(JSON.stringify(candidates, null, 2));
      } else {
        const fields = candidates.screens.reduce(
          (n, s) => n + s.regions.reduce((m, r) => m + r.fields.length, 0),
          0,
        );
        console.log(
          pc.green(`✓ design transcript 合法：${candidates.screens.length} screen(s) · ${fields} candidate field(s)`),
        );
        console.log(pc.dim("  candidate → intent 映射仍由宿主完成；本工具不推断 scene/formtype，不生成代码。"));
      }
      return;
    }
    console.error(
      pc.red(
        `✗ 未知 contract：${String(contract)}（支持 ${SPEC_INVENTORY_CONTRACT} / ${DESIGN_TRANSCRIPT_CONTRACT}）`,
      ),
    );
    process.exit(1);
  });

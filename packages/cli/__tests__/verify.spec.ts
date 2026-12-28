import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runVerifyCommand } from "../src/commands/verify.js";

const envelope = {
  contract: "es-plus.artifact@3",
  scene: "crud",
  artifact: "crud-page",
  target: "vue3",
  mode: "schema",
  fingerprint: "a".repeat(64),
  files: [{ path: "schema.ts", code: "export const pageSchema = { name: 'X' }", language: "ts" }],
  config: {},
  warnings: [],
  regionHashes: {},
  generator: { version: "2.0.0", contracts: {} },
};

describe("CLI verify — es-plus.evidence@1", () => {
  it("结构校验：passed 但 compile=skipped；写 evidence", () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-"));
    try {
      writeFileSync(join(dir, "envelope.json"), JSON.stringify(envelope));
      const res = runVerifyCommand("envelope.json", { out: "evidence.json" }, dir);
      expect(res.exitCode).toBe(0);
      const report = JSON.parse(readFileSync(res.reportPath, "utf-8"));
      expect(report.contract).toBe("es-plus.evidence@1");
      expect(report.verify.passed).toBe(true);
      expect(report.compile.ran).toBe(false);
      expect(report.verify.checks.find((c: { id: string }) => c.id === "compileLog.clean").ok).toBe(
        true,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("显式构建命令：成功计入 evidence，失败退出码为 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-build-"));
    try {
      writeFileSync(join(dir, "envelope.json"), JSON.stringify(envelope));
      writeFileSync(join(dir, "build-ok.js"), "console.log('ok')\n");
      writeFileSync(join(dir, "build-fail.js"), "console.error('error TS2304: Cannot find name x')\nprocess.exit(1)\n");
      const ok = runVerifyCommand(
        "envelope.json",
        { out: "ok/evidence.json", buildCommand: "node build-ok.js" },
        dir,
      );
      expect(ok.exitCode).toBe(0);
      expect(ok.report.compile.ran).toBe(true);
      expect(ok.report.compile.commands[0].exitCode).toBe(0);
      expect(readFileSync(join(ok.reportPath), "utf-8")).toContain('"sha256"');

      const fail = runVerifyCommand(
        "envelope.json",
        { out: "fail/evidence.json", buildCommand: "node build-fail.js" },
        dir,
      );
      expect(fail.exitCode).toBe(1);
      expect(fail.report.compile.commands[0].exitCode).toBe(1);
      expect(fail.report.verify.passed).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

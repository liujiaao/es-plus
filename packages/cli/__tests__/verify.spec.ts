import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runVerifyCommand, verifyCommand } from "../src/commands/verify.js";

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

  it("命令层：成功时输出 summary（覆盖 renderSummary / action）", async () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-cli-"));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      writeFileSync(join(dir, "envelope.json"), JSON.stringify(envelope));
      await verifyCommand.parseAsync([
        "node",
        "verify",
        join(dir, "envelope.json"),
        "--out",
        join(dir, "evidence.json"),
      ]);
      expect(log.mock.calls.flat().join("\n")).toContain("verify passed");
    } finally {
      log.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("envelope 形状 / fingerprint 缺失时抛错", () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-shape-"));
    try {
      writeFileSync(join(dir, "array.json"), "null");
      expect(() => runVerifyCommand("array.json", {}, dir)).toThrow(/envelope 不是 JSON 对象/);

      writeFileSync(join(dir, "no-files.json"), JSON.stringify({ contract: "x" }));
      expect(() => runVerifyCommand("no-files.json", {}, dir)).toThrow(/缺少 files 数组/);

      writeFileSync(join(dir, "no-fingerprint.json"), JSON.stringify({ ...envelope, fingerprint: undefined }));
      expect(() => runVerifyCommand("no-fingerprint.json", {}, dir)).toThrow(/缺少 fingerprint/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("target/mode 覆盖、默认报告路径、typecheck 与 materialize", () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-options-"));
    try {
      writeFileSync(join(dir, "envelope.json"), JSON.stringify(envelope));
      const res = runVerifyCommand(
        "envelope.json",
        {
          target: "vue2",
          mode: "sfc",
          materialize: "out",
          typecheckCommand: 'node -e "process.exit(0)"',
        },
        dir,
      );
      expect(res.exitCode).toBe(0);
      expect(res.report.artifact.target).toBe("vue2");
      expect(res.report.artifact.mode).toBe("sfc");
      expect(res.report.compile.commands[0].kind).toBe("typecheck");
      expect(res.reportPath.replace(/\\/g, "/")).toContain("/.esplus/verify/");
      expect(existsSync(res.reportPath)).toBe(true);
      expect(existsSync(join(dir, "out", "schema.ts"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("命令层失败：catch 后 process.exit(1)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "esplus-verify-exit-"));
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((code?: number) => {
      throw new Error(`exit:${code ?? 0}`);
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      (verifyCommand as unknown as { _optionValues: Record<string, unknown> })._optionValues = {};
      await expect(
        verifyCommand.parseAsync(["node", "verify", join(dir, "missing.json")]),
      ).rejects.toThrow(/exit:1/);
    } finally {
      exitSpy.mockRestore();
      errorSpy.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

import { describe, expect, it } from "vitest";
import {
  EVIDENCE_CONTRACT,
  validateEvidenceReport,
  verifyArtifact,
} from "../src/index.js";

const goodFiles = [{ path: "schema.ts", code: "export const pageSchema = { name: 'X' }" }];

describe("esplus.verify@1（shared 单源）", () => {
  it("无 compileLog → passed 但 summary.compile=skipped", () => {
    const r = verifyArtifact({ files: goodFiles, target: "vue3", mode: "schema" });
    expect(r.passed).toBe(true);
    expect(r.summary.compile).toBe("skipped");
    expect(r.checks.find((c) => c.id === "compileLog.clean")?.detail).toContain("跳过");
  });

  it("clean / error 的 compile 裁决", () => {
    expect(verifyArtifact({ files: goodFiles, compileLog: "vite build ok" }).summary.compile).toBe(
      "clean",
    );
    const bad = verifyArtifact({
      files: goodFiles,
      compileLog: "src/schema.ts(1,1): error TS2304: Cannot find name 'x'.",
    });
    expect(bad.passed).toBe(false);
    expect(bad.summary.compile).toBe("error");
  });

  it("仍拒绝不安全路径 / 缺 template 的 .vue", () => {
    expect(verifyArtifact({ files: [{ path: "../x.vue", code: "<template/><script/>" }] }).passed).toBe(
      false,
    );
    expect(verifyArtifact({ files: [{ path: "X.vue", code: "export default {}" }] }).passed).toBe(
      false,
    );
  });

  it("es-plus.evidence@1 校验器拒绝缺 fingerprint 的报告", () => {
    const report = {
      contract: EVIDENCE_CONTRACT,
      generatedAt: new Date().toISOString(),
      artifact: {
        contract: "es-plus.artifact@3",
        fingerprint: "f".repeat(64),
        target: "vue3",
        mode: "schema",
        files: [{ path: "schema.ts", bytes: 10, sha256: "a".repeat(64) }],
      },
      verify: { contract: "esplus.verify@1", passed: true, checks: [], failures: [] },
      compile: { ran: false, commands: [] },
      environment: { node: "v20", platform: "win32-x64" },
    };
    expect(validateEvidenceReport(report).valid).toBe(true);
    const bad = {
      ...report,
      artifact: { ...report.artifact, fingerprint: undefined },
    };
    expect(validateEvidenceReport(bad).valid).toBe(false);
  });
});

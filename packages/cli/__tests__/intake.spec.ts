import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { intakeCommand } from "../src/commands/intake.js";

const TMP = () => mkdtempSync(join(tmpdir(), "esplus-intake-"));
const writeJson = (dir: string, name: string, value: unknown) => {
  const file = join(dir, name);
  writeFileSync(file, JSON.stringify(value));
  return file;
};

const SPEC_TEXT = "Users Name Status";
const spec = {
  contract: "es-plus.spec@1",
  source: { kind: "prd", text: SPEC_TEXT },
  pages: [
    {
      name: "Users",
      scene: "crud",
      intent: {
        name: "Users",
        apiUrl: "/api/users",
        surfaces: {
          query: [{ prop: "name", label: "Name", formtype: "Input" }],
          table: [{ prop: "name", label: "Name", formtype: "Input" }],
          form: [{ prop: "name", label: "Name", formtype: "Input" }],
          dialog: ["add", "edit"],
        },
      },
      evidence: [{ path: "/pages/0/intent/surfaces/query/0/label", quote: "Name" }],
    },
  ],
};

const design = {
  contract: "es-plus.design@1",
  source: { kind: "screenshot", text: "Users Name Status table" },
  screens: [
    {
      id: "users",
      title: "Users",
      regions: [
        {
          id: "filters",
          role: "filter",
          controls: [
            { label: "Name", kind: "input", evidence: "Name" },
            { label: "Status", kind: "select", evidence: "Status" },
          ],
        },
        { id: "table", role: "table", slots: [{ name: "table", evidence: "table" }] },
      ],
    },
  ],
};

const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
const exitSpy = vi.spyOn(process, "exit").mockImplementation((code?: number) => {
  throw new Error(`exit:${code ?? 0}`);
});

afterEach(() => {
  logSpy.mockClear();
  errorSpy.mockClear();
});

beforeEach(() => {
  // commander caches option values on the command instance; reset between parses.
  (intakeCommand as unknown as { _optionValues: Record<string, unknown> })._optionValues = {};
});

afterAll(() => {
  logSpy.mockRestore();
  errorSpy.mockRestore();
  exitSpy.mockRestore();
});

describe("CLI intake — spec@1 / design@1", () => {
  it("spec inventory：--json 输出覆盖分级", async () => {
    const dir = TMP();
    try {
      const file = writeJson(dir, "spec.json", spec);
      await intakeCommand.parseAsync(["node", "intake", file, "--json"]);
      const out = logSpy.mock.calls.flat().join("\n");
      expect(out).toContain('"valid": true');
      expect(out).toContain('"L1"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("design transcript：--json 输出候选 fields / slots", async () => {
    const dir = TMP();
    try {
      const file = writeJson(dir, "design.json", design);
      await intakeCommand.parseAsync(["node", "intake", file, "--json"]);
      const out = logSpy.mock.calls.flat().join("\n");
      expect(out).toContain('"fields"');
      expect(out).toContain('"slots"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("spec / design：默认文本输出", async () => {
    const dir = TMP();
    try {
      const specFile = writeJson(dir, "spec-text.json", spec);
      await intakeCommand.parseAsync(["node", "intake", specFile]);
      expect(logSpy.mock.calls.flat().join("\n")).toContain("spec inventory 合法");

      (intakeCommand as unknown as { _optionValues: Record<string, unknown> })._optionValues = {};
      const designFile = writeJson(dir, "design-text.json", design);
      await intakeCommand.parseAsync(["node", "intake", designFile]);
      expect(logSpy.mock.calls.flat().join("\n")).toContain("design transcript 合法");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("非法输入统一以 process.exit(1) 失败", async () => {
    const dir = TMP();
    try {
      const badSpec = writeJson(dir, "bad-spec.json", {
        ...spec,
        pages: [{ ...spec.pages[0], evidence: [{ path: "/x", quote: "Missing" }] }],
      });
      const badDesign = writeJson(dir, "bad-design.json", {
        ...design,
        screens: [
          {
            ...design.screens[0],
            regions: [
              {
                ...design.screens[0].regions[0],
                controls: [{ label: "Phone", kind: "input", evidence: "Phone" }],
              },
            ],
          },
        ],
      });
      const unknown = writeJson(dir, "unknown.json", { contract: "es-plus.unknown@1" });
      const invalidJson = join(dir, "invalid.json");
      writeFileSync(invalidJson, "{bad");

      for (const file of [join(dir, "missing.json"), badSpec, badDesign, unknown, invalidJson]) {
        await expect(
          intakeCommand.parseAsync(["node", "intake", file, "--json"]),
        ).rejects.toThrow(/exit:1/);
      }
      expect(exitSpy).toHaveBeenCalled();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

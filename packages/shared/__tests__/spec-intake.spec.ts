import { describe, expect, it } from "vitest";
import {
  DESIGN_TRANSCRIPT_CONTRACT,
  SPEC_INVENTORY_CONTRACT,
  classifySpecInventory,
  designTranscriptToCandidates,
  validateDesignTranscript,
  validateSpecInventory,
} from "../src/index.js";

describe("es-plus.spec@1（第一公里契约）", () => {
  const spec = "用户管理。查询用户名和状态；列表展示用户名、邮箱。支持新增、编辑。";
  const inventory = {
    contract: SPEC_INVENTORY_CONTRACT,
    source: { kind: "prd", text: spec },
    pages: [
      {
        name: "UserManage",
        scene: "crud",
        intent: {
          name: "UserManage",
          apiUrl: "/api/users",
          surfaces: {
            query: [{ prop: "userName", label: "用户名", formtype: "Input" }],
            table: [{ prop: "userName", label: "用户名", formtype: "Input" }],
            form: [{ prop: "userName", label: "用户名", formtype: "Input" }],
            dialog: ["add", "edit"],
          },
        },
        evidence: [{ path: "/pages/0/intent/surfaces/query/0/label", quote: "用户名" }],
      },
    ],
  };

  it("合法 inventory 通过；evidence.quote 与 source.text 对不上则失败", () => {
    expect(validateSpecInventory(inventory).valid).toBe(true);
    const bad = {
      ...inventory,
      pages: [
        {
          ...inventory.pages[0],
          evidence: [{ path: "/x", quote: "不存在的原文" }],
        },
      ],
    };
    const res = validateSpecInventory(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.join("\n")).toContain("未在 source.text 中逐字出现");
  });

  it("多页 parts / hostCode 可被分类；coverage 仍是 L1/L2/L3", () => {
    const multi = {
      ...inventory,
      pages: [
        inventory.pages[0],
        {
          name: "Dashboard",
          scene: "crud",
          intent: { ...inventory.pages[0].intent },
          hostCode: [{ kind: "chart" }],
        },
      ],
    };
    expect(validateSpecInventory(multi).valid).toBe(true);
    const report = classifySpecInventory(multi as never);
    expect(report.pages.map((p) => p.level)).toEqual(["L1", "L3"]);
  });
});

describe("es-plus.design@1（宿主转写，不生成代码）", () => {
  const text = "用户管理页；筛选区：用户名输入框、状态下拉；表格：用户名、邮箱；工具栏：导出按钮。";
  const design = {
    contract: DESIGN_TRANSCRIPT_CONTRACT,
    source: { kind: "screenshot", text },
    screens: [
      {
        id: "users",
        title: "用户管理",
        regions: [
          {
            id: "filters",
            role: "filter",
            controls: [
              { label: "用户名", kind: "input", evidence: "用户名" },
              { label: "状态", kind: "select", evidence: "状态" },
            ],
          },
          { id: "table", role: "table", slots: [{ name: "table" }] },
        ],
      },
    ],
  };

  it("校验 label/evidence 来自转写文本，并投影 candidates", () => {
    expect(validateDesignTranscript(design).valid).toBe(true);
    const candidates = designTranscriptToCandidates(design as never);
    expect(candidates.screens[0].regions[0].fields.map((f) => f.label)).toEqual(["用户名", "状态"]);
    expect(candidates.screens[0].regions[1].slots.map((s) => s.name)).toEqual(["table"]);
  });

  it("不在 source.text 中的 label 被拒绝", () => {
    const bad = {
      ...design,
      screens: [
        {
          ...design.screens[0],
          regions: [
            {
              ...design.screens[0].regions[0],
              controls: [{ label: "手机号", kind: "input" }],
            },
          ],
        },
      ],
    };
    const res = validateDesignTranscript(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.join("\n")).toContain("手机号");
  });
});

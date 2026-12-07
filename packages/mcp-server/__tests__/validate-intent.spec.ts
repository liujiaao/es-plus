import { describe, it, expect } from "vitest";
import { z } from "zod";
import { registerValidateIntent } from "../src/tools/validate-intent.js";

/**
 * P13 —— `validate_intent` 工具层。
 *
 * shared 的 `validateIntentPlan` 已有逐条断言；这里只钉**合并后的形状**：
 *   ① 结构级判据确实复用了 generate_scene 的那份 Zod 形状（未知键 / safeParse）；
 *   ② 同一 path 只报一次（shared 语义判据优先，Zod 不重复），但 Zod 的类型细节
 *      会附到已有消息上，不静默丢失；
 *   ③ 报告通过 structuredContent 返回，错误时 isError；
 *   ④ spec 的 label 检查只是警告，不影响 ok。
 */

type Captured = { shape: any; handler: (args: any) => any };

function capture(): Captured {
  const tools: Record<string, Captured> = {};
  registerValidateIntent({
    tool(n: string, _d: string, shape: any, handler: (args: any) => any) {
      tools[n] = { shape, handler };
    },
  } as any);
  const tool = tools.validate_intent;
  if (!tool) throw new Error("validate_intent not registered");
  return tool;
}

const call = (tool: Captured, args: any) =>
  tool.handler(z.object(tool.shape).passthrough().parse(args));

const field = (prop: string, label: string, formtype = "Input") => ({ prop, label, formtype });

const validIntent = () => ({
  name: "UserManage",
  apiUrl: "/api/users",
  surfaces: {
    query: [field("userName", "用户名")],
    table: [field("userName", "用户名")],
    form: [field("userName", "用户名")],
    dialog: ["add", "edit"],
  },
});

describe("validate_intent — 工具层", () => {
  const tool = capture();

  it("合法意图：ok，返回能力报告，不设 isError", async () => {
    const res = await call(tool, { scene: "crud", intent: validIntent() });
    expect(res.isError).toBeFalsy();
    expect(res.content[0].text).toContain('✓ intent is valid for scene "crud"');
    expect(res.structuredContent.ok).toBe(true);
    expect(res.structuredContent.contract).toBe("es-plus.intent-validation@1");
    expect(res.structuredContent.capability.contract).toBe("es-plus.capabilities@1");
    expect(res.structuredContent.errors).toEqual([]);
  });

  it("未知嵌套键（formtpe）被生成入口的同一份形状抓到", async () => {
    const intent = validIntent();
    delete (intent.surfaces.query[0] as any).formtype;
    (intent.surfaces.query[0] as any).formtpe = "Input";
    const res = await call(tool, { scene: "crud", intent });
    expect(res.isError).toBe(true);
    expect(res.structuredContent.errors).toContainEqual(
      expect.objectContaining({ path: "/surfaces/query/0/formtpe", code: "unknown-key" }),
    );
    // missing formtype 与未知键是两条不同信息，都应出现
    expect(res.structuredContent.errors).toContainEqual(
      expect.objectContaining({ path: "/surfaces/query/0/formtype" }),
    );
  });

  it("同一 path 只报一次：缺 name 时 shared 与 Zod 不重复", async () => {
    const intent = validIntent() as any;
    delete intent.name;
    const res = await call(tool, { scene: "crud", intent });
    const atName = res.structuredContent.errors.filter((e: any) => e.path === "/name");
    expect(atName).toHaveLength(1);
    expect(atName[0].code).toBe("missing-required");
  });

  it("同 path 的 Zod 类型细节不丢：formtype 传 number 时消息带 schema 说明", async () => {
    const intent = validIntent() as any;
    intent.surfaces.form[0].formtype = 123;
    const res = await call(tool, { scene: "crud", intent });
    const atFormtype = res.structuredContent.errors.filter(
      (e: any) => e.path === "/surfaces/form/0/formtype",
    );
    expect(atFormtype).toHaveLength(1);
    expect(atFormtype[0].message).toContain("(schema:");
    // 只钉「合法取值被附上」这条信息，不钉 zod 的措辞：v3 是
    // "Invalid enum value. Expected 'Input' | …, received number"，v4 是
    // "Invalid option: expected one of …"。措辞随依赖版本变，信息不该变。
    expect(atFormtype[0].message).toContain("Input");
  });

  it("降级键的替代路径写进文本（来自台账，不是工具另写的建议）", async () => {
    const intent = validIntent() as any;
    intent.permissions = { add: "user:add" };
    const res = await call(tool, { scene: "crud", intent });
    expect(res.content[0].text).toContain("degraded: permissions");
    expect(res.content[0].text).toContain("alternative: mode=sfc");
  });

  it("语义错误（重复 prop）来自 shared 判据", async () => {
    const intent = validIntent();
    intent.surfaces.table.push(field("userName", "用户名"));
    const res = await call(tool, { scene: "crud", intent });
    expect(res.structuredContent.errors).toContainEqual(
      expect.objectContaining({ path: "/surfaces/table/1/prop", code: "duplicate-prop" }),
    );
  });

  it("spec 的 label 检查只产生警告，不影响 ok", async () => {
    const res = await call(tool, {
      scene: "crud",
      intent: validIntent(),
      spec: "用户管理：按手机号筛选。",
    });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent.ok).toBe(true);
    expect(res.structuredContent.warnings).toContainEqual(
      expect.objectContaining({ code: "label-not-in-spec" }),
    );
    expect(res.content[0].text).toContain("Warnings");
  });

  it("spec 覆盖对账：漏掉的动词进入 coverage.missing，且不改 ok（advisory）", async () => {
    const res = await call(tool, {
      scene: "crud",
      intent: { ...validIntent(), actions: ["add", "edit", "delete"] },
      spec: "用户管理，查询条件有用户名；表格展示用户名；支持新增、编辑、删除与导出",
    });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent.ok).toBe(true);
    const missing = res.structuredContent.coverage.missing.map((m: any) => m.token);
    expect(missing).toContain("verb:export");
    expect(res.content[0].text).toContain("Coverage (spec-grounded)");
    expect(res.content[0].text).toContain("missing: verb:export");
  });

  it("spec 欠定：spec 没说的决策进入 undetermined（advisory，不阻塞）", async () => {
    const res = await call(tool, {
      scene: "crud",
      intent: validIntent(),
      spec: "用户管理，查询条件有用户名。",
    });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent.undetermined.total).toBeGreaterThan(0);
    expect(res.content[0].text).toContain("Undetermined:");
    // 每条都带可展示给用户的问句
    for (const a of res.structuredContent.undetermined.assumptions) {
      expect(a.question.length).toBeGreaterThan(0);
      expect(["nl-silent", "nl-excluded", "schema-default"]).toContain(a.reason);
    }
  });

  it("片段场景：没有「面」概念时字段列举不判定，不误报 field missing", async () => {
    const res = await call(tool, {
      scene: "form",
      intent: { fields: [field("userName", "用户名")] },
      spec: "查询条件有用户名、邮箱",
    });
    const fieldMissing = (res.structuredContent.coverage?.missing ?? []).filter(
      (m: any) => m.kind === "field",
    );
    expect(fieldMissing).toEqual([]);
  });

  it("片段场景缺 fields → missing-required，isError", async () => {
    const res = await call(tool, { scene: "table", intent: {} });
    expect(res.isError).toBe(true);
    expect(res.structuredContent.errors).toContainEqual(
      expect.objectContaining({ path: "/fields", code: "missing-required" }),
    );
  });
});

import { describe, it, expect } from "vitest";
import { emitComposition, generateFromConfig, type CompositionPlan, type StructuredCrudConfig } from "@es-plus/shared";
import { buildReadPageResult, registerReadPage } from "../src/tools/read-page.js";
import { z } from "zod";

/**
 * W4 —— `read_page` 工具层。
 *
 * shared 的往返（读回 → 再生成逐字节相同）已有断言；这里只钉工具层两件事：
 *   1. 返回形状与正文：config / lossy / intent / surfacesLossy 都在；
 *   2. 无出处的输入 → isError 语义（纯函数结果 ok=false + hint），不反推。
 */

const config: StructuredCrudConfig = {
  name: "UserManage",
  apiUrl: "/api/users",
  target: "vue3",
  mode: "schema",
  fields: [
    { prop: "name", label: "姓名", formtype: "Input" },
    { prop: "status", label: "状态", formtype: "Select", inForm: false },
  ],
  actions: ["add", "edit", "delete"],
} as StructuredCrudConfig;

describe("buildReadPageResult", () => {
  it("schema 产物：config + surfaces 投影 + 空 lossy", () => {
    const { code } = generateFromConfig(config);
    const result = buildReadPageResult({ code, label: "schema.ts" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.contract).toBe("es-plus.page-source@1");
    expect(result.mode).toBe("schema");
    expect(result.target).toBe("vue3");
    expect(result.config).toMatchObject({ name: "UserManage", apiUrl: "/api/users" });
    expect(result.lossy).toEqual([]);
    expect(result.intent?.surfaces).toBeTruthy();
    expect(result.surfacesLossy).toEqual([]);
  });

  it("sfc 产物：从 <script> 注释读回，mode 与 config 都对", () => {
    const { code } = generateFromConfig({ ...config, mode: "sfc" } as StructuredCrudConfig);
    const result = buildReadPageResult({ code, label: "Page.vue" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toBe("sfc");
    expect((result.config as any).fields).toHaveLength(2);
  });

  it("无出处 → ok=false + error/hint（不反推手写页面）", () => {
    const result = buildReadPageResult({
      code: "export const pageSchema = { columns: [] }\n",
      label: "Page.vue",
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("找不到页面出处标记");
    expect(result.hint).toContain("ingest_schema");
  });

  it("显式 columns 投影不进 surfaces → surfacesLossy 点名", () => {
    const { code } = generateFromConfig({
      ...config,
      columns: [{ prop: "name", label: "姓名" }],
    } as StructuredCrudConfig);
    const result = buildReadPageResult({ code });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.surfacesLossy?.some((l: any) => l.path === "columns")).toBe(true);
    // config 仍是无损的那份 —— 要保留 columns 的宿主走高级路径
    expect((result.config as any).columns).toEqual([{ prop: "name", label: "姓名" }]);
  });

  it("组合产物：identifies kind=composition 并返回整份 plan（不投影 surfaces）", () => {
    const plan = {
      name: "UsersPage",
      nodes: [
        {
          id: "users",
          plan: {
            scene: "table" as const,
            intent: { fields: [{ prop: "name", label: "姓名" }], rowButtons: [{ key: "edit", name: "编辑" }] },
          },
        },
        { id: "edit", plan: { scene: "dialog" as const, intent: { fields: [{ prop: "name", label: "姓名" }], mode: "component" as const } } },
      ],
    } as unknown as CompositionPlan;
    const page = emitComposition(plan).page!;
    const result = buildReadPageResult({ code: page.code, label: "Page.vue" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.kind).toBe("composition");
    expect(result.contract).toBe("es-plus.composition-source@1");
    expect(result.compositionPlan).toEqual(JSON.parse(JSON.stringify(plan)));
    // 组合没有 surfaces 投影：不给宿主一条「看起来能用」的有损路径
    expect(result.intent).toBeUndefined();
    expect(result.surfacesLossy).toBeUndefined();
  });

  it("页面产物标注 kind=page（组合分支不许抢页面产物）", () => {
    const { code } = generateFromConfig(config);
    const result = buildReadPageResult({ code });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.kind).toBe("page");
  });
});

/**
 * P1-1d：read_page 的 IR 暴露（ir:true / buildReadPageResult.ir）。
 * 与 crudIrFromConfig(config).ir 同一份；默认输出不变（不带 IR 段）；组合页无单页 IR。
 */
describe("P1-1d — read_page 暴露 CrudPageIR", () => {
  type Captured = { shape: any; handler: (args: any) => any };
  function capture(name: string): Captured {
    const tools: Record<string, Captured> = {};
    registerReadPage(
      {
        tool(n: string, _d: string, shape: any, handler: (args: any) => any) {
          tools[n] = { shape, handler };
        },
      } as any,
      "front-door"
    );
    const t = tools[name];
    if (!t) throw new Error(`not registered: ${name}`);
    return t;
  }
  const call = (t: Captured, args: any) => t.handler(z.object(t.shape).passthrough().parse(args));

  it("buildReadPageResult：schema/sfc 页面带 ir（data.list/write + fields）；组合页没有 ir", () => {
    const { code } = generateFromConfig(config);
    const r = buildReadPageResult({ code, label: "schema.ts" });
    expect(r.ok).toBe(true);
    const ir = r.ir as any;
    expect(ir.contract).toBe("es-plus.crud@4");
    expect(ir.data.list).toEqual({ method: "GET", url: "/api/users" });
    expect(ir.data.write.add).toMatchObject({ method: "POST", url: "/api/users" });
    expect(ir.fields.map((f: any) => f.prop)).toEqual(["name", "status"]);
    expect(Array.isArray(r.irLosses)).toBe(true);

    const sfc = generateFromConfig({ ...config, mode: "sfc" } as StructuredCrudConfig);
    const rs = buildReadPageResult({ code: sfc.code, label: "Page.vue" });
    expect(rs.ir).toMatchObject({ contract: "es-plus.crud@4", data: { list: { method: "GET" } } });

    const comp = emitComposition({
      name: "Composed",
      nodes: [{ id: "users", plan: { scene: "table", intent: { fields: [{ prop: "name", label: "姓名", formtype: "Input" }] } } }],
    } as CompositionPlan);
    expect(comp.isError).toBeFalsy();
    const rc = buildReadPageResult({ code: comp.files!.find((f: any) => f.path === 'Page.vue')!.code, label: "Page.vue" });
    expect(rc.kind).toBe("composition");
    expect(rc.ir).toBeUndefined();
  });

  it("工具：默认输出不含 CrudPageIR；ir:true 追加 IR 段；组合页 ir:true 明确说明没有单页 IR", async () => {
    const tool = capture("read_page");
    const { code } = generateFromConfig(config);
    const plain = await call(tool, { code, label: "schema.ts" });
    expect(plain.isError).toBeFalsy();
    expect(plain.content[0].text).not.toContain("CrudPageIR");

    const withIr = await call(tool, { code, label: "schema.ts", ir: true });
    expect(withIr.isError).toBeFalsy();
    const text = withIr.content[0].text as string;
    expect(text).toContain("## CrudPageIR（es-plus.crud@4）");
    expect(text).toContain('"contract": "es-plus.crud@4"');
    expect(text).toContain('"data"');
    expect(text).toContain('"write"');
    expect(text).toContain("投影损失");

    const comp = emitComposition({
      name: "Composed",
      nodes: [{ id: "users", plan: { scene: "table", intent: { fields: [{ prop: "name", label: "姓名", formtype: "Input" }] } } }],
    } as CompositionPlan);
    const compRes = await call(tool, { code: comp.files!.find((f: any) => f.path === 'Page.vue')!.code, ir: true });
    expect(compRes.isError).toBeFalsy();
    expect(compRes.content[0].text).toContain("组合页没有单页");
    expect(compRes.content[0].text).not.toContain("## CrudPageIR");
  });
});

/**
 * P2-1b：read_page 的 IR 保留 config 字段 `$id`（只进出处；无 `$id` 不伪造）。
 */
describe("P2-1b — read_page IR 字段 $id", () => {
  it("read_page({ir:true})：IR 字段带出处 $id；无 $id 字段不伪造", async () => {
    const withIds = {
      ...config,
      fields: config.fields.map((f, i) => ({ ...f, $id: "f-" + i + "-" + f.prop })),
    } as StructuredCrudConfig;
    const { code } = generateFromConfig(withIds);
    const tools: Record<string, { shape: any; handler: (args: any) => any }> = {};
    registerReadPage(
      {
        tool(n: string, _d: string, shape: any, handler: (args: any) => any) {
          tools[n] = { shape, handler };
        },
      } as any,
      "front-door"
    );
    const tool = tools.read_page;
    const res = await tool.handler(z.object(tool.shape).passthrough().parse({ code, ir: true }));
    expect(res.isError).toBeFalsy();
    const text = res.content[0].text;
    expect(text).toContain("## CrudPageIR");
    expect(text).toContain('"$id": "f-0-' + config.fields[0].prop + '"');
    expect(text).not.toContain('"$id": undefined');
  });
});

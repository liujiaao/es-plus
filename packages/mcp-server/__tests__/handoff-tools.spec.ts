/**
 * P1-3b：MCP 层 handoff@1 工具链（`generate_scene` 的 handoff/base + `esplus_claim` / `esplus_eject`）。
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";
import { registerGenerateScene } from "../src/tools/generate-scene.js";
import { registerEsplusClaim, registerEsplusEject } from "../src/tools/esplus-handoff.js";

type Captured = { shape: any; handler: (args: any) => any };

function capture(register: (server: any) => void, name: string): Captured {
  const tools: Record<string, Captured> = {};
  register({
    tool(n: string, _d: string, shape: any, handler: (args: any) => any) {
      tools[n] = { shape, handler };
    },
  });
  const tool = tools[name];
  if (!tool) throw new Error(`not registered: ${name}`);
  return tool;
}

function call(tool: Captured, args: any) {
  return tool.handler(z.object(tool.shape).passthrough().parse(args));
}

const field = (prop: string, label: string) => ({ prop, label, formtype: "Input" });

const intent = {
  name: "OrderManage",
  apiUrl: "/api/orders",
  target: "vue3",
  mode: "schema",
  surfaces: {
    query: [field("no", "单号")],
    table: [field("no", "单号"), field("status", "状态")],
    form: [field("no", "单号")],
    dialog: ["add", "edit"],
  },
};

function editHost(code: string, body: string): string {
  const lines = code.split("\n");
  const start = lines.findIndex((l) => l.includes('<es-plus:region id="toolbar" kind="host"'));
  let end = start + 1;
  while (end < lines.length && !lines[end].includes('</es-plus:region id="toolbar">')) end++;
  lines.splice(start + 1, end - start - 1, ...body.split("\n"));
  return lines.join("\n");
}

describe("P1-3b — generate_scene handoff/base", () => {
  const scene = capture(registerGenerateScene, "generate_scene");

  it("handoff:true → 文本含 host 区/元数据；structuredContent.files[].regions 填充分区", async () => {
    const res = await call(scene, { scene: "crud", intent, handoff: true });
    expect(res.isError).toBeFalsy();
    const text = res.content[0].text as string;
    expect(text).toContain("<!-- <es-plus:region id=\"toolbar\" kind=\"host\" generator=\"preserve\"> -->");
    expect(text).toContain("// __esPlusHandoff:");
    const files = (res.structuredContent as any).files as any[];
    expect(files.find((f) => f.path === "Page.vue").regions.map((r: any) => `${r.kind}:${r.id}`)).toEqual([
      "managed:page",
      "host:toolbar",
    ]);
    expect(files.find((f) => f.path === "schema.ts").regions.map((r: any) => `${r.kind}:${r.id}`)).toEqual([
      "managed:schema",
    ]);
  });

  it("base 重生成：宿主区保留；无编辑逐字节相同；managed 手改 → isError region-modified", async () => {
    const first = await call(scene, { scene: "crud", intent, handoff: true });
    const files = (first.structuredContent as any).files as Array<{ path: string; code: string }>;
    const page = files.find((f) => f.path === "Page.vue")!.code;
    const schema = files.find((f) => f.path === "schema.ts")!.code;

    // 无编辑 → 文本与信封逐字节相同
    const same = await call(scene, { scene: "crud", intent, base: files });
    expect(same.isError).toBeFalsy();
    expect(same.content[0].text).toBe(first.content[0].text);
    expect((same.structuredContent as any).fingerprint).toBe((first.structuredContent as any).fingerprint);

    // 手改 host 区 → 保留
    const hostBody = '    <div class="host-toolbar"><button>导出全部</button></div>';
    const edited = editHost(page, hostBody);
    const editedFiles = [
      { path: "Page.vue", code: edited },
      { path: "schema.ts", code: schema },
    ];
    const next = await call(scene, { scene: "crud", intent, base: editedFiles });
    expect(next.isError).toBeFalsy();
    const nextPage = ((next.structuredContent as any).files as any[]).find((f) => f.path === "Page.vue").code;
    expect(nextPage).toContain(hostBody);
    expect(next.content[0].text).toContain(hostBody);
    expect(nextPage).not.toBe(edited);

    // 手改 managed 区 → 冲突
    const badPage = edited.replace("es-crud-page", 'es-crud-page data-host-edit="1"');
    const conflict = await call(scene, {
      scene: "crud",
      intent,
      base: [
        { path: "Page.vue", code: badPage },
        { path: "schema.ts", code: schema },
      ],
    });
    expect(conflict.isError).toBe(true);
    expect(conflict.structuredContent).toBeUndefined();
    expect(conflict.content[0].text).toContain("region-modified");
    expect(conflict.content[0].text).toContain("Page.vue");
  });

  it("eject 后的页面作为 base → isError ejected；非 crud 场景传 handoff → isError", async () => {
    const first = await call(scene, { scene: "crud", intent, handoff: true });
    const files = (first.structuredContent as any).files as Array<{ path: string; code: string }>;
    const eject = capture(registerEsplusEject, "esplus_eject");
    const ejectedRes = await call(eject, { pageRef: files.find((f) => f.path === "Page.vue")!.code, files: ["Page.vue"] });
    expect(ejectedRes.isError).toBeFalsy();
    const ejectedCode = (ejectedRes.content[0].text as string).split("```vue\n")[1].split("\n```")[0];
    const res = await call(scene, {
      scene: "crud",
      intent,
      base: [
        { path: "Page.vue", code: ejectedCode },
        { path: "schema.ts", code: files.find((f) => f.path === "schema.ts")!.code },
      ],
    });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("ejected");

    const bad = await call(scene, {
      scene: "table",
      intent: { fields: [field("name", "名称")], target: "vue3" },
      handoff: true,
    });
    expect(bad.isError).toBe(true);
    expect(bad.content[0].text).toContain("仅支持 scene='crud'");
  });
});

describe("P1-3b — esplus_claim / esplus_eject 工具", () => {
  const scene = capture(registerGenerateScene, "generate_scene");
  const claim = capture(registerEsplusClaim, "esplus_claim");
  const eject = capture(registerEsplusEject, "esplus_eject");

  async function handoffPage(): Promise<string> {
    const res = await call(scene, { scene: "crud", intent, handoff: true });
    return ((res.structuredContent as any).files as any[]).find((f) => f.path === "Page.vue").code;
  }

  it("esplus_claim：认领 host 区（toolbar）→ 返回更新页；未知区 / 无元数据 → isError", async () => {
    const page = await handoffPage();
    const res = await call(claim, { pageRef: page, regionId: "toolbar" });
    expect(res.isError).toBeFalsy();
    const text = res.content[0].text as string;
    expect(text).toContain('已声明区域 "toolbar"');
    const updated = text.split("```vue\n")[1].split("\n```")[0];
    expect(updated).toContain('"claimed":["toolbar"]');

    const unknown = await call(claim, { pageRef: page, regionId: "nope" });
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0].text).toContain("region-not-found");

    const noMeta = await call(claim, { pageRef: "<template><div/></template>", regionId: "toolbar" });
    expect(noMeta.isError).toBe(true);
    expect(noMeta.content[0].text).toContain("no-handoff-meta");
  });

  it("esplus_claim 声明 managed 区 → 后续 base 重生成 region-claimed；esplus_eject → ejected", async () => {
    const page = await handoffPage();
    const claimed = await call(claim, { pageRef: page, regionId: "page" });
    expect(claimed.isError).toBeFalsy();
    const claimedCode = (claimed.content[0].text as string).split("```vue\n")[1].split("\n```")[0];
    expect(claimedCode).toContain('"claimed":["page"]');
    const res = await call(scene, {
      scene: "crud",
      intent,
      base: [{ path: "Page.vue", code: claimedCode }, { path: "schema.ts", code: (await call(scene, { scene: "crud", intent, handoff: true })).structuredContent.files.find((f: any) => f.path === "schema.ts").code }],
    });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("region-claimed");

    const ejectRes = await call(eject, { pageRef: page, files: ["Page.vue", "schema.ts"] });
    expect(ejectRes.isError).toBeFalsy();
    expect(ejectRes.content[0].text).toContain("已 eject");
    const ejectedCode = (ejectRes.content[0].text as string).split("```vue\n")[1].split("\n```")[0];
    expect(ejectedCode).toContain('"ejected":true');
    expect(ejectedCode).toContain('"ejectedFiles":["Page.vue","schema.ts"]');

    const noMeta = await call(eject, { pageRef: "<template><div/></template>" });
    expect(noMeta.isError).toBe(true);
    expect(noMeta.content[0].text).toContain("no-handoff-meta");
  });
});

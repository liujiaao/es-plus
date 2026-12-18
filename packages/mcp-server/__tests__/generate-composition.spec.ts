import { describe, it, expect } from "vitest";
import { z } from "zod";
import { emitComposition } from "@es-plus/shared";
import { buildReadPageResult } from "../src/tools/read-page.js";
import { registerGenerateComposition } from "../src/tools/generate-composition.js";
import { SCENE_INTENT_SCHEMAS } from "../src/tools/generate-scene.js";

/**
 * P7 — 组合页入口（`generate_composition`）。
 *
 * 钉住四件事：
 *   ① 每个节点的 intent 用**所属场景的同一份** Zod 形状校验（未知键在生成前点名，
 *      不会产出半成品页面）；
 *   ② 节点成功时文本与直接调 `emitComposition` 完全一致（工具层不二次加工产物，
 *      也不另写一份意图解析）；
 *   ③ `planComposition` 的结构化拒绝原样透出（两个 form 节点 / 非法接线）；
 *   ④ 入口形状本身拒绝空节点与 `crud` 节点（后者在 handler 里还有一层防御文案）；
 *   ⑤ `@3` 的三个新旋钮（role / behavior / wires）只是**透传**，语义与校验全在
 *      `planComposition` 一处实现 —— 工具层不复制第二份规则。
 */

type Captured = { shape: any; handler: (args: any) => any };

function capture() {
  const tools: Record<string, Captured> = {};
  registerGenerateComposition({
    tool(n: string, _d: string, shape: any, handler: (args: any) => any) {
      tools[n] = { shape, handler };
    },
  });
  const tool = tools["generate_composition"];
  if (!tool) throw new Error("not registered: generate_composition");
  return tool;
}

function call(tool: Captured, args: any) {
  return tool.handler(z.object(tool.shape).passthrough().parse(args));
}

const field = (prop: string, label: string, formtype = "Input") => ({ prop, label, formtype });

const tableIntent = {
  fields: [field("name", "姓名"), field("status", "状态", "Select")],
  rowButtons: [{ key: "edit", name: "编辑" }, { key: "view", name: "查看" }],
  target: "vue3",
};
const formIntent = {
  fields: [field("keyword", "关键字")],
  context: "query",
  buttons: "query",
  target: "vue3",
};
const dialogIntent = {
  fields: [field("name", "姓名")],
  mode: "component",
  defaultTitle: "编辑用户",
  target: "vue3",
};

describe("generate_composition — 组合页入口", () => {
  const tool = capture();

  it("产物与 emitComposition 逐字节一致（工具层不改写页面）", async () => {
    const result = await call(tool, {
      name: "用户页",
      target: "vue3",
      nodes: [
        { id: "users", scene: "table", intent: tableIntent },
        { id: "filter", scene: "form", intent: formIntent },
        { id: "edit", scene: "dialog", intent: dialogIntent },
      ],
    });
    expect(result.isError).toBeFalsy();
    const direct = emitComposition({
      name: "用户页",
      target: "vue3",
      nodes: [
        { id: "users", plan: { scene: "table", intent: SCENE_INTENT_SCHEMAS.table.parse(tableIntent) } },
        { id: "filter", plan: { scene: "form", intent: SCENE_INTENT_SCHEMAS.form.parse(formIntent) } },
        { id: "edit", plan: { scene: "dialog", intent: SCENE_INTENT_SCHEMAS.dialog.parse(dialogIntent) } },
      ],
    } as any);
    expect(result.content[0].text).toBe(direct.text);
    // 页面标题取节点声明的 defaultTitle，而不是按 id 派生的兜底标题。
    expect(result.content[0].text).toContain("编辑用户");
  });

  it("未知键在生成前被点名（带节点 id），不产出半成品", async () => {
    const result = await call(tool, {
      nodes: [{ id: "users", scene: "table", intent: { fields: [], rowButtns: [] } }],
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('"users"');
    expect(result.content[0].text).toContain("rowButtns");
  });

  it("场景形状拒绝 'crud' 节点；handler 的防御文案也可达", async () => {
    expect(() =>
      z.object(tool.shape).passthrough().parse({
        nodes: [{ id: "page", scene: "crud", intent: {} }],
      })
    ).toThrow();

    // 绕过形状直接喂 handler（防的是形状以后被放宽时不再静默产页）。
    const result = await tool.handler({ nodes: [{ id: "page", scene: "crud", intent: {} }] });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("crud");
  });

  it("两个 form 节点由 planComposition 拒绝，错误原样透出", async () => {
    const result = await call(tool, {
      nodes: [
        { id: "a", scene: "form", intent: formIntent },
        { id: "b", scene: "form", intent: formIntent },
      ],
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/form 场景出现了 2 个节点/);
  });

  it("@3：role / behavior / wires 原样透传给 planComposition", async () => {
    const result = await call(tool, {
      nodes: [
        { id: "users", role: "master", scene: "table", intent: tableIntent },
        { id: "items", scene: "table", intent: { ...tableIntent, rowButtons: [] } },
        { id: "filter", scene: "form", intent: formIntent },
      ],
      wires: [
        {
          from: { node: "users", channel: "row-action" },
          to: { node: "items", channel: "reload" },
          when: { rowAction: "view" },
        },
      ],
    });
    expect(result.isError, result.content[0].text).toBeFalsy();
    const text = result.content[0].text;
    expect(text).toContain('[role=master]');
    expect(text).toContain("Behavior: data-wiring");
    expect(text).toContain('users.row-action (key=view) → items.reload');
    // 多表暴露面按节点派生，master 另有一对缺省别名。
    expect(text).toContain("exposes refresh/reload/usersRefresh/usersReload/itemsRefresh/itemsReload");
  });

  it("@3：behavior=ui-only 关闭派生数据接线", async () => {
    const result = await call(tool, {
      behavior: "ui-only",
      nodes: [
        { id: "users", scene: "table", intent: tableIntent },
        { id: "filter", scene: "form", intent: formIntent },
      ],
    });
    expect(result.isError, result.content[0].text).toBeFalsy();
    expect(result.content[0].text).toContain("Behavior: ui-only（数据通道升级为页面事件）");
  });

  it("@3：非法接线由 planComposition 结构化拒绝（工具层不重复规则）", async () => {
    const result = await call(tool, {
      nodes: [{ id: "users", scene: "table", intent: tableIntent }],
      wires: [{ from: { node: "users", channel: "row-action" }, to: { page: "emit", event: "x" } }],
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/必须声明 when\.rowAction/);
  });

  it("P11 复核：to.model / behavior=data-wiring 原样透传，主从只映射声明字段", async () => {
    const result = await call(tool, {
      behavior: "ui-only",
      nodes: [
        { id: "users", role: "master", scene: "table", intent: tableIntent },
        { id: "items", scene: "table", intent: { ...tableIntent, rowButtons: [] } },
      ],
      wires: [
        {
          from: { node: "users", channel: "row-action" },
          to: { node: "items", channel: "reload", model: { userId: "$row.id" } },
          when: { rowAction: "view" },
        },
      ],
    });
    expect(result.isError, result.content[0].text).toBeFalsy();
    // P0-3b：to.model 原样写进运行时组合页的内嵌 wires（页面不再内联 payload.row?.id）
    expect(result.content[0].text).toContain('"userId": "$row.id"');
    expect(result.content[0].text).toContain('const page = useComposition({');
    expect(result.content[0].text).toContain("'users': { artifact: 'table', ref: usersRef, role: 'master'");
    // 默认档位名与 HTTP 请求边界都要如实出现在正文里（不再叫 crud-requests）。
    const plain = await call(tool, {
      nodes: [
        { id: "users", scene: "table", intent: tableIntent },
        { id: "filter", scene: "form", intent: formIntent },
      ],
    });
    expect(plain.content[0].text).toContain("Behavior: data-wiring");
  });

  it("P11 复核：接线目标的『可调用 + 按钮真的存在』由 planComposition 拒绝并原样透出", async () => {
    const base = () => [
      { id: "users", scene: "table", intent: tableIntent },
      { id: "filter", scene: "form", intent: formIntent },
    ];
    const ghost = await call(tool, {
      nodes: base(),
      wires: [
        {
          from: { node: "users", channel: "row-action" },
          to: { node: "filter", channel: "resetFields" },
          when: { rowAction: "nope" },
        },
      ],
    });
    expect(ghost.isError).toBe(true);
    expect(ghost.content[0].text).toMatch(/rowButtons 只有 \[edit\/view\]/);

    const model = await call(tool, {
      nodes: base(),
      wires: [
        {
          from: { node: "users", channel: "row-action" },
          to: { node: "filter", channel: "model" },
          when: { rowAction: "view" },
        },
      ],
    });
    expect(model.isError).toBe(true);
    expect(model.content[0].text).toMatch(/不是可调用通道/);

    // zod 默认 strip 会把 `page` 悄悄削掉；passthrough 让混用形状抵达唯一规则处。
    const mixed = await call(tool, {
      nodes: base(),
      wires: [
        {
          from: { node: "users", channel: "row-action" },
          to: { node: "users", channel: "reload", page: "emit", event: "x" },
          when: { rowAction: "view" },
        },
      ],
    });
    expect(mixed.isError).toBe(true);
    expect(mixed.content[0].text).toMatch(/不能同时给 node 与 page/);
  });

  it("空节点在入口形状就拒绝，handler 另有一层兜底", async () => {
    expect(() => z.object(tool.shape).passthrough().parse({ nodes: [] })).toThrow();

    const result = await tool.handler({ nodes: [] });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("at least one node");
  });
});

/**
 * P1-4b-2c：generate_composition 接受 @4 计划（component / slot / layout / guard）并路由 emitCompositionV4；
 * read_page 回读的 compositionPlan 可原样重放（逐字节相同）；旧形状仍走 @3。
 */
describe("P1-4b-2c — generate_composition @4（component/slot/layout/guard）", () => {
  const tool = capture();
  const v4Args = () => ({
    name: "OpsDashboard",
    target: "vue3",
    nodes: [
      { id: "filter", kind: "fragment", scene: "form", intent: { fields: [field("keyword", "关键字")], context: "query", buttons: "query", target: "vue3" } },
      { id: "orders", kind: "fragment", scene: "table", intent: { fields: [field("name", "姓名"), field("status", "状态", "Select")], rowButtons: [{ key: "view", name: "查看" }, { key: "chart", name: "刷新图表" }], target: "vue3" } },
      { id: "edit", kind: "fragment", scene: "dialog", intent: { fields: [field("name", "姓名")], mode: "component", target: "vue3" } },
      { id: "chart", kind: "component", component: "<HostChart>", importFrom: "@/components/HostChart", manifest: { exposes: ["refresh"], emits: ["point-click", "drill"] } },
      { id: "toolbar", kind: "slot", slot: "toolbar" },
    ],
    layout: {
      type: "grid",
      regions: [
        { id: "top", children: ["toolbar", "filter", "@slot"] },
        { id: "main", children: ["chart", "orders", "edit"] },
      ],
    },
    wires: [
      { from: { node: "chart", channel: "point-click" }, to: { node: "orders", channel: "reload" }, guard: { "==": [{ var: "payload.kind" }, "row"] } },
      { from: { node: "orders", channel: "row-action" }, to: { node: "edit", channel: "open" }, when: { rowAction: "view" } },
      { from: { node: "orders", channel: "row-action" }, to: { node: "chart", channel: "refresh" }, when: { rowAction: "chart" } },
      { from: { node: "chart", channel: "drill" }, to: { page: "emit", event: "chart-drill" } },
    ],
  });

  it("接受 v4 计划并返回 @4 信封/页面（component/slot/layout/guard 均在）", async () => {
    const res = await call(tool, v4Args());
    expect(res.isError).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.contract).toBe("es-plus.composition@4");
    expect(env.layout).toEqual(v4Args().layout);
    expect(env.components).toHaveLength(1);
    expect(env.slots).toHaveLength(1);
    expect(env.faces.emit).toEqual(expect.arrayContaining(["chart-drill", "save"]));
    const text = res.content[0].text as string;
    expect(text).toContain("es-plus.composition@4");
    expect(text).toContain("@/components/HostChart");
    expect(text).toContain('<slot name="toolbar" />');
    expect(text).toContain("data-layout=\"grid\"");
    expect(text).toContain("page.componentHandlers['chart']['point-click']");
    expect(text).toContain('"guard"');
    expect(env.wires.find((w: any) => w.from.node === "chart" && w.from.channel === "point-click").guard).toEqual({
      "==": [{ var: "payload.kind" }, "row"],
    });
  });

  it("read_page 回读的 compositionPlan 可原样重放：Page.vue 逐字节相同", async () => {
    const first = await call(tool, v4Args());
    const page = (first.structuredContent as any).page;
    const read = buildReadPageResult({ code: page.code, label: "Page.vue" });
    expect(read.kind).toBe("composition");
    expect(read.compositionPlan).toBeTruthy();
    const replay = await call(tool, read.compositionPlan);
    expect(replay.isError).toBeFalsy();
    expect((replay.structuredContent as any).page.code).toBe(page.code);
    expect((replay.structuredContent as any).contract).toBe("es-plus.composition@4");
  });

  it("v4 的结构化拒绝原样透出：未知 component emit / 漏放节点 / vue2", async () => {
    const badWire = v4Args();
    badWire.wires = [{ from: { node: "chart", channel: "ghost" }, to: { node: "orders", channel: "reload" } }] as any;
    const r1 = await call(tool, badWire);
    expect(r1.isError).toBe(true);
    expect(r1.content[0].text).toContain("manifest.emits 未声明通道");

    const missing = v4Args();
    missing.layout = { type: "grid", regions: [{ id: "top", children: ["toolbar", "filter", "@slot"] }, { id: "main", children: ["chart", "orders"] }] } as any;
    const r2 = await call(tool, missing);
    expect(r2.isError).toBe(true);
    expect(r2.content[0].text).toContain("漏放节点：edit");

    const badImport = v4Args();
    badImport.nodes[3].importFrom = "https://cdn.example.com/x.js";
    const r3 = await call(tool, badImport as any);
    expect(r3.isError).toBe(true);
    expect(r3.content[0].text).toContain("importFrom");
  });

  it("vue2 + @4：生成 Options API 内联页面（layout/slot/component + inline guard），信封 @4", async () => {
    const args = JSON.parse(JSON.stringify(v4Args())) as any;
    args.target = "vue2";
    for (const node of args.nodes) if (node.intent) node.intent.target = "vue2";
    const res = await call(tool, args);
    expect(res.isError).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.contract).toBe("es-plus.composition@4");
    expect(env.target).toBe("vue2");
    const page = env.page.code as string;
    expect(page).toContain("<script>");
    expect(page).not.toContain("<script setup");
    expect(page).toContain("import { evalExpr } from '@es-plus/vue2'");
    expect(page).toContain("import HostChart from '@/components/HostChart'");
    expect(page).toContain("onComponentEmit('chart', 'point-click', $event)");
    expect(page).toContain('data-layout="grid"');
    expect(page).toContain("__dispatch");
    const read = buildReadPageResult({ code: page, label: "Page.vue" });
    expect(read.kind).toBe("composition");
    const replay = await call(tool, read.compositionPlan);
    expect(replay.isError).toBeFalsy();
    expect((replay.structuredContent as any).page.code).toBe(page);
  });

  it("旧形状（无 kind/layout）仍走 @3 发射器", async () => {
    const res = await call(tool, {
      name: "LegacyComposition",
      target: "vue3",
      nodes: [
        { id: "orders", scene: "table", intent: { fields: [field("name", "姓名")], target: "vue3" } },
      ],
    });
    expect(res.isError).toBeFalsy();
    expect((res.structuredContent as any).contract).toBe("es-plus.composition@3");
  });
});

/**
 * P0 — 页面 `target` 向下继承（Vue2 组合）：
 * 片段场景 schema 的 `target` 带 `.default('vue3')`，先 parse 会把「没写 target」变成显式 vue3。
 * handler 必须在 parse **之前**判断原始 intent 是否带 target；未带且页面声明了 target 时注入。
 * 显式不同 target 仍由 planComposition / normalizeCompositionPlanV4 报原混装错误；standalone
 * `generate_table/form/dialog` 的 schema 默认值不变。
 */
describe("P0 — generate_composition target 继承（vue2 页面一改全改）", () => {
  const tool = capture();

  it("页面 target=vue2 + 节点 intent 不写 target：@4 继承成功（components 注册 + 2.7 形状 warning + 回放一致）", async () => {
    const res = await call(tool, {
      name: "Vue2Ops",
      target: "vue2",
      nodes: [
        { id: "filters", kind: "fragment", scene: "form", intent: { fields: [field("keyword", "关键字")], context: "query", buttons: "query" } },
        {
          id: "orders",
          kind: "fragment",
          scene: "table",
          intent: { fields: [field("name", "姓名"), field("status", "状态", "Select")], rowButtons: [{ key: "edit", name: "编辑" }] },
        },
        { id: "edit", kind: "fragment", scene: "dialog", intent: { fields: [field("name", "姓名")], mode: "component" } },
        {
          id: "chart",
          kind: "component",
          component: "HostChart",
          importFrom: "@/components/HostChart",
          manifest: { exposes: ["refresh"], emits: ["point-click"] },
        },
      ],
      layout: { type: "stack", regions: [{ id: "main", children: ["filters", "orders", "edit", "chart"] }] },
    });
    expect(res.isError, res.content[0].text).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.contract).toBe("es-plus.composition@4");
    expect(env.target).toBe("vue2");
    const page = env.page.code as string;
    // vue2 Options API 页：片段 + 宿主组件全部注册（继承后节点 target=vue2，片段/页面来自同一目标）。
    expect(page).toContain("components: { Filters, Orders, Edit, HostChart },");
    expect(page).toContain("<script>");
    expect(page).not.toContain("<script setup");
    // 节点原始 intent 没写 target ⇒ 继承页面 vue2：片段仍是 2.7 形状（从 'vue' 导入）且默认 TS。
    const fragments = (env.nodes as any[]).map((n) => n.files[0].code as string);
    expect(fragments).toHaveLength(3);
    expect(fragments.every((code) => code.includes("from 'vue'"))).toBe(true);
    expect(fragments.some((code) => code.includes('lang="ts"'))).toBe(true);
    // 契约 warning 进入结构化信封与文本。
    const warnings = (env.warnings as string[]).join("\n");
    expect(warnings).toContain("Vue 2.7 形状");
    expect(warnings).toContain("typescript:false");
    expect(warnings).toContain("@es-plus/vue2/vue26");
    expect(warnings).toContain("vue$");
    expect(res.content[0].text).toContain("⚠️ Warnings:");
    // read_page 来源回读 → 重放：继承后的 target 已落进计划，Page.vue 逐字节相同。
    const read = buildReadPageResult({ code: page, label: "Page.vue" });
    expect(read.kind).toBe("composition");
    const replay = await call(tool, read.compositionPlan);
    expect(replay.isError, replay.content[0].text).toBeFalsy();
    expect((replay.structuredContent as any).page.code).toBe(page);
  });

  it("页面 target=vue2 + 节点 intent 不写 target：@3 legacy 也继承成功（不再误报 vue3 混装）", async () => {
    const res = await call(tool, {
      name: "Vue2Legacy",
      target: "vue2",
      nodes: [
        { id: "orders", scene: "table", intent: { fields: [field("name", "姓名")], rowButtons: [{ key: "edit", name: "编辑" }] } },
        { id: "edit", scene: "dialog", intent: { fields: [field("name", "姓名")], mode: "component" } },
      ],
    });
    expect(res.isError, res.content[0].text).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.contract).toBe("es-plus.composition@3");
    expect(env.target).toBe("vue2");
    const page = env.page.code as string;
    expect(page).toContain("components: { Orders, Edit },");
    // @3 的 vue2 页沿用原 TS 语句：默认 <script lang="ts">（片段默认 typescript:true）。
    expect(page).toContain('<script lang="ts">');
    expect(page).not.toContain("<script setup");
  });

  it("节点显式写了不同 target：继承不覆盖，仍报原有混装错误（@4 与 @3）", async () => {
    const v4 = await call(tool, {
      target: "vue2",
      nodes: [
        { id: "orders", kind: "fragment", scene: "table", intent: { fields: [field("name", "姓名")], target: "vue2" } },
        { id: "edit", kind: "fragment", scene: "dialog", intent: { fields: [field("name", "姓名")], mode: "component", target: "vue3" } },
      ],
      layout: { type: "stack", regions: [{ id: "main", children: ["orders", "edit"] }] },
    });
    expect(v4.isError).toBe(true);
    expect(v4.content[0].text).toContain("target=vue3 与页面 target=vue2 不一致");

    const legacy = await call(tool, {
      target: "vue2",
      nodes: [{ id: "orders", scene: "table", intent: { fields: [field("name", "姓名")], target: "vue3" } }],
    });
    expect(legacy.isError).toBe(true);
    expect(legacy.content[0].text).toContain("target=vue3 与页面 target=vue2 不一致");
  });

  it("typescript:false 放片段 intent：继承 page target=vue2 后全 JS；standalone schema 默认仍是 vue3/TS", async () => {
    const res = await call(tool, {
      target: "vue2",
      nodes: [{ id: "orders", kind: "fragment", scene: "table", intent: { fields: [field("name", "姓名")], typescript: false } }],
      layout: { type: "stack", regions: [{ id: "main", children: ["orders"] }] },
    });
    expect(res.isError, res.content[0].text).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.target).toBe("vue2");
    expect(env.page.code).toContain("components: { Orders },");
    // 片段按 typescript:false 输出 JS（页面本身是 <script>）—— 断言产物代码而不是文本：
    // 文本里的 Vue2 warning 会提到「默认 <script lang="ts">」。
    const fragmentCode = (env.nodes as any[])[0].files[0].code as string;
    expect(fragmentCode).toContain("<script>");
    expect(fragmentCode).not.toContain('lang="ts"');
    expect(fragmentCode).not.toContain("interface ");
    // 页面 target 继承逻辑不改 standalone 场景 schema 的默认值（generate_table/form/dialog 行为不变）。
    const standalone = SCENE_INTENT_SCHEMAS.table.parse({ fields: [field("name", "姓名")] });
    expect(standalone.target).toBe("vue3");
    expect(standalone.typescript).toBe(true);
  });

  it("页面不写 target：仍从首个节点显式 target 推断（vue2）；旧推断语义不变", async () => {
    const res = await call(tool, {
      nodes: [{ id: "orders", kind: "fragment", scene: "table", intent: { fields: [field("name", "姓名")], target: "vue2" } }],
      layout: { type: "stack", regions: [{ id: "main", children: ["orders"] }] },
    });
    expect(res.isError, res.content[0].text).toBeFalsy();
    const env = res.structuredContent as any;
    expect(env.target).toBe("vue2");
    expect(env.page.code).toContain("components: { Orders },");
  });
});

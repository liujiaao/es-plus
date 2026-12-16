import { describe, it, expect } from "vitest";
import type { StructuredCrudConfig } from "@es-plus/shared";
import { registerTools } from "../src/tools/index.js";
import { registerResources } from "../src/resources/index.js";
import { registerGenerateScene } from "../src/tools/generate-scene.js";
import { registerGenerateCrud } from "../src/tools/generate-crud.js";
import { registerGenerateComposition } from "../src/tools/generate-composition.js";
import { registerVerifyArtifact } from "../src/tools/verify-artifact.js";
import { registerReadPage } from "../src/tools/read-page.js";
import { registerValidateConfig } from "../src/tools/validate-config.js";
import {
  HOST_PROTOCOL_CONTRACT,
  HOST_STATES,
  VERIFY_ARTIFACT_CONTRACT,
  canHostTransition,
  transitionHostState,
  verifyArtifact,
} from "../src/host-protocol.js";

/**
 * P2-2 宿主闭环协议（esplus.host@1）：
 *   - 三个生成工具成功信封带 host 块（state / ownership / preflight / runtime / preview / verify / next[] / budget）；
 *   - next[].tool 必须是当前 profile 已注册的工具；host 不参与 fingerprint；
 *   - verify_artifact 只判不改（文件形状 / 安全路径 / target·mode / SFC 结构 / compileLog）；
 *   - 状态机 draft→validated→generated→read→patched→verified 合法迁移；
 *   - 参考宿主闭环（无模型、无网络）：validate → generate → read → patch → verify。
 */

type Captured = { shape: any; handler: (args: any, extra?: any) => any };
const crudIntent = {
  name: "HostUsers",
  apiUrl: "/api/users",
  target: "vue3",
  surfaces: {
    table: [{ prop: "name", label: "姓名", formtype: "Input" }],
    form: [{ prop: "name", label: "姓名", formtype: "Input" }],
    dialog: ["add"],
  },
};

function captureTools(register: (server: any, ...rest: any[]) => void, ...rest: any[]) {
  const tools: Record<string, Captured> = {};
  register(
    {
      tool(n: string, _d: string, shape: any, handler: (args: any, extra?: any) => any) {
        tools[n] = { shape, handler };
      },
    } as any,
    ...rest,
  );
  return tools;
}

function captureAll(profile: "full" | "front-door") {
  const tools: Record<string, Captured> = {};
  const resources: Record<string, { meta: any; handler: () => Promise<any> }> = {};
  const fake = {
    tool(n: string, _d: string, shape: any, handler: (args: any, extra?: any) => any) {
      tools[n] = { shape, handler };
    },
    resource(_n: string, uri: string, meta: any, handler: () => Promise<any>) {
      resources[uri] = { meta, handler };
    },
  };
  registerTools(fake as any, profile);
  registerResources(fake as any, profile);
  return { tools, resources };
}

describe("P2-2 — host 状态机", () => {
  it("合法迁移与非法迁移（非法必须报错）", () => {
    expect(canHostTransition("draft", "validate")).toBe(true);
    expect(transitionHostState("draft", "validate")).toBe("validated");
    expect(transitionHostState("validated", "generate")).toBe("generated");
    expect(transitionHostState("generated", "read")).toBe("read");
    expect(transitionHostState("read", "patch")).toBe("patched");
    expect(transitionHostState("patched", "verify")).toBe("verified");
    expect(canHostTransition("draft", "verify")).toBe(false);
    expect(() => transitionHostState("draft", "verify")).toThrow(/esplus\.host@1: 非法状态迁移/);
    expect(() => transitionHostState("verified", "verify")).toThrow(/非法状态迁移/);
    expect(HOST_STATES).toEqual(["draft", "validated", "generated", "read", "patched", "verified"]);
  });
});

describe("P2-2 — 生成信封 host 块", () => {
  const full = captureAll("full");
  const front = captureAll("front-door");
  const registered = new Set(Object.keys(full.tools));
  const registeredFront = new Set(Object.keys(front.tools));

  it("三个生成工具成功信封都带 host 块；next[].tool 都在当前 profile 注册；host 不改指纹字段", async () => {
    const scene = captureTools(registerGenerateScene, "full");
    const crud = captureTools(registerGenerateCrud, "full");
    const composition = captureTools(registerGenerateComposition, "full");
    const results = [
      ["generate_scene/crud", await scene.generate_scene.handler({ scene: "crud", intent: crudIntent })],
      ["generate_scene/table", await scene.generate_scene.handler({ scene: "table", intent: { apiUrl: "/api/logs", target: "vue3", fields: [{ prop: "ip", label: "IP", formtype: "Input" }] } })],
      ["generate_crud", await crud.generate_crud.handler(crudIntent)],
      [
        "generate_composition",
        await composition.generate_composition.handler({
          name: "HostCompose",
          target: "vue3",
          nodes: [
            { id: "users", scene: "table", intent: { fields: [{ prop: "name", label: "姓名", formtype: "Input" }], rowButtons: [{ key: "edit", name: "编辑" }] } },
            { id: "edit", scene: "dialog", intent: { fields: [{ prop: "name", label: "姓名", formtype: "Input" }], target: "vue3" } },
          ],
        }),
      ],
    ] as const;
    for (const [label, res] of results) {
      expect(res.isError, `${label}: ${res.content?.[0]?.text}`).toBeFalsy();
      const env = res.structuredContent as any;
      expect(env.host, label).toBeTruthy();
      expect(env.host.contract, label).toBe(HOST_PROTOCOL_CONTRACT);
      expect(env.host.state, label).toBe("generated");
      expect(env.host.states, label).toEqual(HOST_STATES);
      expect(env.host.ownership.generator, label).toBe("es-plus");
      expect(env.host.ownership.patch.contract, label).toBe("es-plus.patch@1");
      expect(env.host.ownership.patch.via, label).toBe("mcp-tool");
      expect(env.host.ownership.patch.tool, label).toBe("patch_config");
      expect(env.host.verify.tool, label).toBe("verify_artifact");
      expect(env.host.verify.filesFrom, label).toBe("envelope.files");
      expect(env.host.budget.maxModelCalls, label).toBe(1);
      expect(env.host.budget.maxTokens, label).toBeGreaterThan(0);
      expect(env.host.runtime.files.length, label).toBeGreaterThan(0);
      expect(env.host.preview.entry, label).toBe(env.host.runtime.entry);
      expect(typeof env.fingerprint, label).toBe("string");
      for (const n of env.host.next as Array<{ tool: string }>) {
        expect(registered.has(n.tool), `${label}: next[].tool ${n.tool} 未注册`).toBe(true);
        expect(registeredFront.has(n.tool), `${label}: next[].tool ${n.tool} 在 front-door 未注册`).toBe(true);
      }
      // host 是附加视图：信封原有字段仍在，host 不在旧信封字段集合里
      expect(env.contract, label).toMatch(/^es-plus\.(artifact@3|composition@[34])$/);
    }
    // 至少有一个生成结果覆盖 read_page / verify_artifact 的 next 建议
    const sceneEnv = results[0][1].structuredContent as any;
    expect(sceneEnv.host.next.map((n: any) => n.tool)).toEqual(["read_page", "verify_artifact"]);
  });

  it("completion：host 块不参与 fingerprint（同一输入两次指纹相同；host 是附加键）", async () => {
    const scene = captureTools(registerGenerateScene, "full");
    const a = await scene.generate_scene.handler({ scene: "crud", intent: crudIntent });
    const b = await scene.generate_scene.handler({ scene: "crud", intent: crudIntent });
    expect(a.structuredContent.fingerprint).toBe(b.structuredContent.fingerprint);
    expect(a.structuredContent.host).toEqual(b.structuredContent.host);
    expect(Object.keys(a.structuredContent)).toContain("host");
  });
});

describe("P2-2 — verify_artifact（只判不改）", () => {
  it("正常产物通过；compileLog 错误 / 不安全路径 / 缺 template / 非法 target 判失败", () => {
    const good = verifyArtifact({
      files: [{ path: "Page.vue", code: "<template><div /></template>\n<script setup lang=\"ts\">const x = 1</script>" }],
      target: "vue3",
      mode: "schema",
    });
    expect(good.contract).toBe(VERIFY_ARTIFACT_CONTRACT);
    expect(good.passed).toBe(true);
    expect(good.failures).toEqual([]);
    expect(good.checks.find((c) => c.id === "compileLog.clean")?.ok).toBe(true);

    const compileErr = verifyArtifact({
      files: [{ path: "Page.vue", code: "<template/><script></script>" }],
      compileLog: "error TS2304: Cannot find name 'x'",
    });
    expect(compileErr.passed).toBe(false);
    expect(compileErr.failures.join("\n")).toContain("compileLog");

    const unsafe = verifyArtifact({ files: [{ path: "../escape.vue", code: "<template/><script/>" }] });
    expect(unsafe.passed).toBe(false);
    expect(unsafe.failures.join("\n")).toContain("files.safePath");

    const noTemplate = verifyArtifact({ files: [{ path: "A.vue", code: "export default {}" }] });
    expect(noTemplate.passed).toBe(false);
    expect(noTemplate.failures.join("\n")).toContain("vue.shape");

    const badTarget = verifyArtifact({ files: [{ path: "A.vue", code: "<template/><script/>" }], target: "react" });
    expect(badTarget.passed).toBe(false);
    expect(badTarget.failures.join("\n")).toContain("target.valid");

    expect(verifyArtifact({ files: [] }).passed).toBe(false);
  });

  it("工具包装：返回 JSON 文本 + structuredContent；合法调用 passed=true", async () => {
    const tools = captureTools(registerVerifyArtifact);
    const res = await tools.verify_artifact.handler({
      files: [{ path: "schema.ts", code: "export const pageSchema = { name: 'X' }" }],
      target: "vue3",
      mode: "schema",
    });
    expect(res.isError).toBeFalsy();
    const parsed = JSON.parse(res.content[0].text);
    expect(parsed.contract).toBe(VERIFY_ARTIFACT_CONTRACT);
    expect(parsed.passed).toBe(true);
    expect(res.structuredContent.passed).toBe(true);
  });
});

describe("P2-2 — 参考宿主闭环（无模型、无网络）", () => {
  it("draft → validate → generate → read → patch → verify 状态迁移合法；host.next 工具都已注册", async () => {
    const { tools } = captureAll("full");
    const baseConfig: StructuredCrudConfig = {
      name: "HostLoop",
      apiUrl: "/api/orders",
      fields: [
        { prop: "no", label: "单号", formtype: "Input" },
        { prop: "status", label: "状态", formtype: "Input" },
      ],
      actions: ["add", "edit", "delete"],
      dialogs: { add: { title: "新增", formItems: [{ prop: "no", label: "单号", formtype: "Input" }] } },
    } as StructuredCrudConfig;

    let state: any = "draft";
    // draft → validate（可选预检；host.preflight.tools 已注册）
    const validated = await tools.validate_config.handler({ config: baseConfig, type: "structured-crud-config" });
    expect(validated.isError).toBeFalsy();
    state = transitionHostState(state, "validate");
    expect(state).toBe("validated");

    // validate → generate
    const generated = await tools.generate_scene.handler({ scene: "crud", intent: crudIntent });
    expect(generated.isError).toBeFalsy();
    const env = generated.structuredContent as any;
    const host = env.host;
    for (const name of host.preflight.tools as string[]) expect(tools[name], `preflight 工具 ${name} 未注册`).toBeTruthy();
    for (const n of host.next as Array<{ tool: string }>) expect(tools[n.tool], `next 工具 ${n.tool} 未注册`).toBeTruthy();
    state = transitionHostState(state, "generate");
    expect(state).toBe("generated");

    // generate → read：read_page 的 surfaces 投影可直接喂回前门
    const page = (env.files as Array<{ path: string; code: string }>).find((f) => f.path === "schema.ts") ?? (env.files as Array<{ path: string; code: string }>)[0];
    const read = await tools.read_page.handler({ code: page.code, label: page.path });
    expect(read.isError).toBeFalsy();
    state = transitionHostState(state, "read");
    expect(state).toBe("read");

    // read → patch：调 patch_config（es-plus.patch@1；只返回新 config，不写盘）
    expect(host.ownership.patch.via).toBe("mcp-tool");
    expect(host.ownership.patch.tool).toBe("patch_config");
    expect(tools[host.ownership.patch.tool], "patch_config 未注册").toBeTruthy();
    const patchRes = await tools.patch_config.handler({
      config: baseConfig,
      ops: [{ op: "replace", path: "/config/apiUrl", value: "/api/orders/v2" }],
    });
    expect(patchRes.isError).toBeFalsy();
    const patchParsed = JSON.parse(patchRes.content[0].text);
    expect(patchParsed.status).toBe("applied");
    expect(patchParsed.config.apiUrl).toBe("/api/orders/v2");
    state = transitionHostState(state, "patch");
    expect(state).toBe("patched");

    // patch → verify：用信封 files + host 的 target/mode 调 verify_artifact
    const verified = await tools.verify_artifact.handler({
      files: env.files,
      target: host.verify.target,
      mode: host.verify.mode,
    });
    const parsed = JSON.parse(verified.content[0].text);
    expect(parsed.passed, parsed.failures?.join("; ")).toBe(true);
    state = transitionHostState(state, "verify");
    expect(state).toBe("verified");

    // 资源：esplus://host-protocol 已注册且与 host 块同源
    const { resources } = captureAll("full");
    expect(resources["esplus://host-protocol"]).toBeTruthy();
    const doc = await resources["esplus://host-protocol"].handler();
    const text = doc.contents[0].text;
    expect(text).toContain(HOST_PROTOCOL_CONTRACT);
    expect(text).toContain("verify_artifact");
    expect(text).toContain("draft");
    expect(text).toContain("verified");
  });
});

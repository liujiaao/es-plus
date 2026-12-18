import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolProfile } from "../profile.js";
import { z } from "zod";
import {
  collectUnknownKeys,
  emitComposition,
  emitCompositionV4,
  formatUnknownKey,
  type CompositionPlan,
  type CompositionPlanV4,
} from "@es-plus/shared";
import { registerArtifactTool, withEnvelope } from "./_artifact-content.js";
import { SCENE_INTENT_SCHEMAS } from "./generate-scene.js";

/**
 * PAGE COMPOSER —— `emitComposition`（`es-plus.composition@3`）的 MCP 入口。
 *
 * ## 为什么需要独立工具，而不是塞进 `generate_scene`
 *
 * `generate_scene` 的 `scene` 轴是「用户要建什么**产物**」，四场景各产一份片段/整页；
 * 组合是**把多份片段装成一张页面**，它没有自己的 artifact，也不与场景互斥
 * （同一张页面里 table + form + dialog 可以同时在）。硬塞进 scene 枚举会让
 * 「scene=composition」与「scene=table」语义不同层，且破坏 SCENE_IDS 的单一真源。
 *
 * ## 路由是确定性的
 *
 * 本工具只做三件事：①每个节点的 intent 用它所属场景的**同一份** Zod 形状校验
 * （不另写一份，漂移会让两个入口对同一 JSON 解析出不同值）；②调 `emitComposition`；
 * ③返回产物文本，并把组合信封挂到 `structuredContent`（节点信封 / 接线 / 对外两面 /
 * 指纹），文本本身不二次加工。
 *
 * 组合节点只能是 table / form / dialog（crud 是整页，不能被二次装配）；form 最多一个
 * （多表单的 submit 语义无法确定性区分），table / dialog 可以多个；vue2 页面的弹窗只能
 * 是 `mode:'component'`。这些约束都由 `planComposition` 结构化拒绝，错误正文原样透出。
 *
 * `behavior` / `role` / `wires` 在此只是**透传**：语义、默认值与校验全在
 * `planComposition` 一处实现，工具面不复制一份规则（否则两个入口对同一份计划会
 * 给出不同结果）。
 */
const COMPOSABLE_SCENES = ["table", "form", "dialog"] as const;

const nodeShape = z
  .object({
    id: z
      .string()
      .describe(
        "Node id in kebab-case (e.g. 'users', 'query-form', 'edit'). It is the output file name (<id>.vue), the template ref source, and — for a dialog node — the row-button key that opens it ('edit' binds the 编辑 button).",
      ),
    role: z
      .string()
      .optional()
      .describe(
        "Optional role label (kebab-case, unique per scene/kind). `master` marks the table that form query/reset and dialog success default to in a multi-table page.",
      ),
    kind: z
      .enum(["fragment", "component", "slot"])
      .optional()
      .describe(
        "Node kind (P1-4 @4): 'fragment' (default — needs scene+intent), 'component' (opaque host component: component+importFrom+manifest), 'slot' (slot name). Omitting kind keeps the legacy fragment shape.",
      ),
    scene: z
      .enum(COMPOSABLE_SCENES as unknown as [string, ...string[]])
      .optional()
      .describe("kind:'fragment' only — which standalone fragment this node is. 'crud' is not composable (it is already a full page)."),
    intent: z
      .record(z.string(), z.any())
      .optional()
      .describe(
        "kind:'fragment' only — the node's intent table: exactly that scene's standalone intent object. For a dialog, `defaultTitle` is the title used by the composed page's open().",
      ),
    component: z
      .string()
      .optional()
      .describe("kind:'component' only — component identifier, e.g. 'HostChart' or '<HostChart>'."),
    importFrom: z
      .string()
      .optional()
      .describe("kind:'component' only — import path, e.g. '@/components/HostChart' or './HostChart.vue' (no URLs / drive letters / '..')."),
    manifest: z
      .object({
        exposes: z.array(z.string()).optional().describe("Callable methods the page may invoke on the component ref (wire targets)."),
        emits: z.array(z.string()).optional().describe("Events the component emits; unwired emits are auto-upgraded to page events '<node>:<emit>'."),
      })
      .passthrough()
      .optional()
      .describe("kind:'component' only — channel manifest { exposes?, emits? }; channels come only from here (no introspection, no generated logic)."),
    slot: z
      .string()
      .optional()
      .describe("kind:'slot' only — slot name ('default' renders <slot />)."),
  })
  // 节点层的未知键（`roles` 拼成 `role` 的反面、把 `intent` 的键写到节点层）必须活到
  // 闸门：handler 只对 `intent` 做 collectUnknownKeys，裸 `z.object` 会让这些键在 SDK
  // 解析阶段消失，于是「以为声明了 master、实际退化为无主表」还会被当成成功产物返回。
  .passthrough();

/**
 * 接线形状。子对象一律 `.passthrough()`：未知键 / `{node, page}` 混用必须**原样到达**
 * `planComposition`，由那唯一一处规则给出带节点名的结构化错误。若这里用 zod 默认的
 * strip，`to: { node, channel, page: 'emit', event }` 会在入口被悄悄削成节点目标 ——
 * 工具面与直接 API 对同一份计划给出不同结果（P11 复核）。
 */
const wireShape = z.object({
  from: z
    .object({
      node: z.string().describe("Source node id."),
      channel: z
        .string()
        .describe("Source channel declared by ARTIFACT_RUNTIME: row-action / submit / query / reset / onSuccess."),
    })
    .passthrough(),
  to: z.union([
    z
      .object({
        node: z.string().describe("Target node id."),
        channel: z
          .string()
          .describe(
            "Target channel the composed page can CALL (ARTIFACT_RUNTIME.invokable): table refresh/reload, form validate/resetFields, component-dialog open/close. `model` is data, not a method. A composable dialog (mode 'composable') has no template ref — only a row-action may open it. `open` requires a row, so it is only accepted from a row-action source.",
          ),
        model: z
          .record(z.string(), z.string())
          .optional()
          .describe(
            "Row → reload params mapping, only for a row-action source targeting `reload`. Values are single-level row fields written as '$row.<field>' (e.g. { departmentId: '$row.departmentId' } → reload({ departmentId: row.departmentId })). Omit to pass the whole row (reload(row)).",
          ),
      })
      .passthrough(),
    z
      .object({
        page: z.literal("emit"),
        event: z.string().describe("Page event name to emit (becomes part of the page's emits face)."),
      })
      .passthrough(),
  ]),
  when: z
    .object({ rowAction: z.string() })
    .passthrough()
    .optional()
    .describe(
      "Required for row-action sources: the button key this wire applies to. It must match a rowButtons key declared in the source table's intent — an undeclared key would generate a branch that never fires.",
    ),
  guard: z
    .any()
    .optional()
    .describe(
      "Optional JSONLogic-subset condition (same operators as isHidden, e.g. {'==':[{'var':'row.status'},'open']}) evaluated at runtime with {action, node, row, payload}; the wire is skipped when falsy.",
    ),
}).passthrough();

const compositionShape = {
  name: z
    .string()
    .optional()
    .describe("Display name for the composed page (summary only). The component name is always ComposedPage."),
  target: z
    .enum(["vue3", "vue2", "antdv"])
    .optional()
    .describe(
      "Page target. When set, every fragment node whose intent omits `target` inherits it; a node declaring a different target is rejected (no mixed frameworks). When omitted, falls back to the first node's explicit target, then vue3 — set this field (or repeat `target` per fragment) to switch the whole page."
    ),
  behavior: z
    .enum(["data-wiring", "ui-only"])
    .optional()
    .describe(
      "Data-wiring mode (default 'data-wiring'). 'data-wiring' derives query/reset → default table reload and dialog onSuccess → default table refresh; it does NOT generate HTTP requests (fragment intents carry no apiUrl/actions) — use scene 'crud' for built-in add/edit/delete requests. 'ui-only' wires only the UI (row button → dialog open) and turns query/reset/success into page events so the host performs requests itself. Explicit wires apply in both modes.",
    ),
  nodes: z
    .array(nodeShape)
    .min(1)
    .describe(
      "The page's nodes: at most one 'form'; 'table' and 'dialog' may repeat (master-detail, multi-dialog). A row button whose key equals a dialog node id opens that dialog.",
    ),
  wires: z
    .array(wireShape)
    .optional()
    .describe(
      "Explicit wiring, validated against the same runtime contract as derived wiring. An explicit wire overrides the derived wire for the same source (node + channel + rowAction key). Row-action targets receive the clicked row by default (e.g. master row → detail table reload(row)); set `to.model` to pass only chosen fields (e.g. { departmentId: '$row.departmentId' }) instead of the whole row.",
    ),
  layout: z
    .object({
      type: z.enum(["stack", "grid", "tabs"]),
      regions: z.array(
        z
          .object({
            id: z.string().describe("Region id (kebab-case)."),
            children: z.array(z.string()).describe("Node ids and/or '@slot' (default slot placeholder)."),
          })
          .passthrough(),
      ),
    })
    .passthrough()
    .optional()
    .describe(
      "P1-4 @4 layout: stack | grid | tabs + regions[{id, children}]; children are node ids and/or '@slot' (default slot, at most once); every node must be placed exactly once. Omit for the default stack layout (one region per node).",
    ),
} as const;

function nodeError(id: string, lines: string[]): string {
  return [`✗ Node "${id}" failed validation — nothing was generated:`, "", ...lines, "", "Fix it and call the tool again."].join(
    "\n"
  );
}

export function registerGenerateComposition(server: McpServer, profile: ToolProfile = "full") {
  registerArtifactTool(
    server,
    "generate_composition",
    "PAGE COMPOSER — assemble standalone fragments into ONE working page (Page.vue + one file per node). nodes: [{ id, role?, scene, intent }] (table/form/dialog; at most one form; tables/dialogs repeat). Wiring is derived deterministically: a row button key equal to a dialog node id opens it; query → default table reload; reset → reload; submit → page event \"save\"; dialog success → default table refresh. Form \"buttons\" emits channels (default none; query = query+reset; submit = submit+reset); non-emittable wires are reported in warnings. Default table = role \"master\" or the only table; multi-table without master turns data channels into page events (+ per-node <nodeCamel>Refresh/Reload). Pass \"wires\" for master-detail (row-action → target; to.model picks row fields); explicit wires override derived ones. Targets: table refresh/reload, form validate/resetFields, component-dialog open/close (open only from a row-action in rowButtons), component exposes, page emit. behavior \"ui-only\" wires UI only; default \"data-wiring\" derives table reload/refresh only (no HTTP; use generate_scene scene=\"crud\" for CRUD). @4: nodes may be kind component/slot/fragment, layout (stack/grid/tabs), wire guard (JSONLogic); component emits without a wire become page events <node>:<emit>; legacy shape emits @3. Envelope + host block in structuredContent; text unchanged.",
    compositionShape,
    async (args: any) => {
      const nodes = Array.isArray(args.nodes) ? args.nodes : [];
      if (nodes.length === 0) {
        return {
          content: [{ type: "text", text: "✗ generate_composition needs at least one node — nothing was generated." }],
          isError: true,
        };
      }

      // P1-4：显式 kind / component / slot / layout 任一出现即走 @4 发射器（emitCompositionV4）。
      // 纯旧形状（无 kind、无 layout、无 component/slot）继续走 @3 的 emitComposition，行为逐字节不变。
      const inferKind = (node: any): "fragment" | "component" | "slot" | undefined => {
        if (node?.kind !== undefined) return node.kind;
        if (node?.component !== undefined || node?.importFrom !== undefined) return "component";
        if (node?.slot !== undefined) return "slot";
        return undefined;
      };
      const kinds: Array<"fragment" | "component" | "slot" | undefined> = nodes.map(inferKind);
      const wantsV4 =
        args.layout !== undefined || kinds.some((k) => k === "fragment" || k === "component" || k === "slot");

      const legacyNodes: Array<{ id: string; role?: string; plan: any }> = [];
      const v4Nodes: any[] = [];
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const id = String(node?.id ?? "");
        const kind = kinds[i];
        if (kind === "component") {
          v4Nodes.push({
            id,
            kind: "component",
            ...(node.role !== undefined ? { role: String(node.role) } : {}),
            ...(node.component !== undefined ? { component: node.component } : {}),
            ...(node.importFrom !== undefined ? { importFrom: node.importFrom } : {}),
            ...(node.manifest !== undefined ? { manifest: node.manifest } : {}),
          });
          continue;
        }
        if (kind === "slot") {
          v4Nodes.push({
            id,
            kind: "slot",
            ...(node.role !== undefined ? { role: String(node.role) } : {}),
            ...(node.slot !== undefined ? { slot: node.slot } : {}),
          });
          continue;
        }
        // fragment（kind 省略或 'fragment'）：继续用所属场景的同一份 Zod 形状校验 intent。
        const scene = node?.scene;
        // 先按**可组合场景**判，再取该场景的校验器：`SCENE_INTENT_SCHEMAS` 含 crud，
        // 若直接查表，crud 节点会落到整页意图表校验上，给出「缺 apiUrl/surfaces」这类
        // 误导性错误，而不是「crud 不能被二次装配」。
        if (!COMPOSABLE_SCENES.includes(scene)) {
          return {
            content: [
              {
                type: "text",
                text: nodeError(id, [
                  `  - scene: must be one of 'table' / 'form' / 'dialog' (got ${JSON.stringify(node?.scene)}).`,
                  "  - 'crud' nodes are full pages and cannot be assembled into another page.",
                ]),
              },
            ],
            isError: true,
          };
        }
        const schema = SCENE_INTENT_SCHEMAS[scene as "table" | "form" | "dialog"];
        const rawIntent = node?.intent ?? {};
        const unknown = collectUnknownKeys(schema, rawIntent);
        if (unknown.length > 0) {
          return {
            content: [
              {
                type: "text",
                text: nodeError(id, [
                  "  - unknown key(s) for this scene (zod would silently strip them):",
                  ...unknown.map((f) => `      ${formatUnknownKey(f)}`),
                ]),
              },
            ],
            isError: true,
          };
        }
        // P0：页面 target 向下继承。片段场景 schema 的 `target` 带 `.default('vue3')`：一旦先
        // safeParse，原始 intent 里「没写 target」就变成显式 `vue3`，页面 target=vue2 会被
        // planComposition 判成混装。故必须在 parse **之前**看原始 intent 是否显式带 target；
        // 未带且页面声明了 target 时先注入页面 target，再 parse（不要依赖 parse 后的默认值）。
        // 显式写了不同 target 的节点仍原样进入 planComposition，由它报原来的混装错误。
        const rawIntentObj =
          rawIntent !== null && typeof rawIntent === "object" && !Array.isArray(rawIntent)
            ? (rawIntent as Record<string, unknown>)
            : undefined;
        const inheritPageTarget =
          args.target !== undefined && rawIntentObj !== undefined && rawIntentObj.target === undefined;
        const intentToParse = inheritPageTarget ? { ...rawIntentObj, target: args.target } : rawIntent;
        const parsed = schema.safeParse(intentToParse);
        if (!parsed.success) {
          return {
            content: [
              {
                type: "text",
                text: nodeError(
                  id,
                  parsed.error.issues.map(
                    (i) => `  - ${i.path.length ? "/" + i.path.join("/") : "(root)"}: ${i.message}`
                  )
                ),
              },
            ],
            isError: true,
          };
        }
        legacyNodes.push({
          id,
          ...(node.role !== undefined ? { role: String(node.role) } : {}),
          plan: { scene: node.scene, intent: parsed.data },
        });
        v4Nodes.push({
          id,
          kind: "fragment",
          scene: node.scene,
          intent: parsed.data,
          ...(node.role !== undefined ? { role: String(node.role) } : {}),
        });
      }

      if (wantsV4) {
        const planV4 = {
          ...(args.name !== undefined ? { name: String(args.name) } : {}),
          ...(args.target !== undefined ? { target: args.target } : {}),
          ...(args.behavior !== undefined ? { behavior: args.behavior } : {}),
          ...(args.layout !== undefined ? { layout: args.layout } : {}),
          ...(Array.isArray(args.wires) ? { wires: args.wires } : {}),
          nodes: v4Nodes,
        } as unknown as CompositionPlanV4;
        const result = emitCompositionV4(planV4);
        return withEnvelope(result.text, result.envelope, result.isError, {
        tool: "generate_composition",
        profile,
      });
      }

      const plan = {
        ...(args.name !== undefined ? { name: String(args.name) } : {}),
        ...(args.target !== undefined ? { target: args.target } : {}),
        ...(args.behavior !== undefined ? { behavior: args.behavior } : {}),
        ...(Array.isArray(args.wires) ? { wires: args.wires } : {}),
        nodes: legacyNodes,
      } as CompositionPlan;
      const result = emitComposition(plan);
      return withEnvelope(result.text, result.envelope, result.isError, {
        tool: "generate_composition",
        profile,
      });
    },
  );
}

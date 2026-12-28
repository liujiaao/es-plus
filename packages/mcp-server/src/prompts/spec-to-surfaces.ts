import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { DESIGN_EXTRACTION_URI } from "../resources/design-extraction.js";

type Target = "vue3" | "vue2" | "antdv";

const PKG: Record<Target, string> = {
  vue3: "@es-plus/vue3",
  vue2: "@es-plus/vue2",
  antdv: "@es-plus/adapter-antdv",
};

function buildInstruction(
  spec: string,
  target: Target,
  mode: "schema" | "sfc",
  scope: "page" | "inventory" = "page",
): string {
  const pageStep = `STEP 3 — call \`generate_scene\` with \`scene: "crud"\` and this object as \`intent\`
(or emit the object as one JSON object) with:

{
  "name": "<PascalCase page name>",
  "apiUrl": "<REST base path, e.g. /api/users>",
  "target": "${target}",
  "mode": "${mode}",
  "surfaces": {
    "query":  [ { "prop": "...", "label": "...", "formtype": "..." } ],
    "table":  [ ... ],
    "form":   [ ... ],
    "dialog": [ "add", "edit" ]  // or full objects for custom dialogs
  }
}

Rules:
1. Use the spec's wording verbatim for \`label\`. Infer camelCase \`prop\` names.
2. Pick \`formtype\` by MEANING: status/enum → Select; date → DatePicker;
   number/money/count → InputNumber; on/off → Switch; image/file → Upload;
   long text → Input with attrs.type "textarea"; multi-choice → Checkbox.
3. Read-only wording ("只读", "仅展示", "不可编辑") removes \`form\` and every
   mutating dialog. Do not add surfaces the spec does not imply.
4. A custom dialog (named id/title or per-dialog fields) uses the full object
   \`{ "key", "title"?, "formItems"? }\`; canned keys stay as strings.
5. Omit keys the spec does not mention. Do not invent validation, options,
   permissions or API parameters.
6. Output ONLY the JSON object — no prose, no markdown fences.`;
  const inventoryStep = `STEP 3 — the spec describes MULTIPLE pages. Output ONE JSON object
conforming to es-plus.spec@1 (do NOT call generate_scene yet):

{
  "contract": "es-plus.spec@1",
  "source": { "kind": "prd", "text": <the specification text verbatim> },
  "pages": [
    {
      "name": "<page name>",
      "scene": "crud",
      "intent": { "name": "<PascalCase>", "apiUrl": "<REST base>", "target": "${target}", "mode": "${mode}", "surfaces": { "...": "..." } },
      "evidence": [{ "path": "/pages/0/intent/surfaces/query/0/label", "quote": "<verbatim text from source.text>" }]
    }
  ]
}

Rules:
1. Every label MUST be copied verbatim from the spec; include at least one
   evidence quote per page for the fields you extracted.
2. Every evidence.quote MUST appear verbatim in source.text — the library checks it.
3. Pages that need multiple generated parts use \`parts\`: [{ scene, intent, evidence? }].
   Pages that need host code declare \`hostCode\`; extension points declare \`extensionPoints\`.
4. Omit pages/keys the spec does not mention. Do not invent validation, options,
   permissions or API parameters.
5. This is an inventory, not code. Output ONLY the JSON object — no prose, no fences.`;
  const outputStep = scope === "inventory" ? inventoryStep : pageStep;
  return `You are the host LLM for the es-plus MCP server. Your job is the FIRST MILE:
turn the specification below into the intent table that the \`generate_scene\`
front door consumes (\`scene: 'crud'\`). Do NOT write Vue code yourself — the
server routes and emits deterministically from your \`surfaces\`.

STEP 0 — get the contract. Read the MCP resource \`${DESIGN_EXTRACTION_URI}\`
(surface decision table, output shape, positive/negative examples, checklist).
If you cannot read resources, use this summary: membership is expressed ONLY by
presence in \`surfaces.query\` / \`surfaces.table\` / \`surfaces.form\` /
\`surfaces.dialog\`; never emit \`inQuery\` / \`inTable\` / \`inForm\`; omit every
surface the spec does not imply; system-generated fields (id / createdAt /
updatedAt / 创建人) are never form fields.

STEP 1 — if the user attached a screenshot, wireframe or design file, YOU (the
host's vision model) must first transcribe it into the text inventory described
in §1 of the resource. The es-plus server does not accept images and performs no
OCR. Pass the transcription, not the image.

STEP 2 — before generating, call \`validate_intent\` with the SAME
\`{ scene: "crud", intent }\` plus this specification as \`spec\`. Fix every error
it reports (unknown keys, duplicate props, missing formtype, membership flags,
labels the spec does not contain) and re-run until it is clean. It only judges;
it never generates.

${outputStep}

Specification (target=${target}, mode=${mode}, package ${PKG[target]}):

${spec}`;
}

export function registerSpecToSurfacesPrompt(server: McpServer) {
  server.prompt(
    "spec-to-surfaces",
    "Turn a PRD / wireframe transcription into es-plus (scene='crud') surfaces or an es-plus.spec@1 multi-page inventory (the first mile)",
    {
      spec: z
        .string()
        .describe(
          "The PRD text, user story, wireframe transcription, or field inventory. Images must be transcribed by the host first — the server does not accept images.",
        ),
      target: z
        .enum(["vue3", "vue2", "antdv"])
        .default("vue3")
        .describe("Renderer target, decided by the host (run detect_project_target)."),
      mode: z
        .enum(["schema", "sfc"])
        .default("schema")
        .describe("Output mode forwarded to generate_scene (scene='crud')."),
      scope: z
        .enum(["page", "inventory"])
        .default("page")
        .describe("'page' = one generate_scene intent table; 'inventory' = an es-plus.spec@1 multi-page inventory with source evidence."),
    },
    async ({ spec, target, mode, scope }) => {
      const t = (target ?? "vue3") as Target;
      const m = mode ?? "schema";
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: buildInstruction(spec, t, m, scope ?? "page"),
            },
          },
        ],
      };
    },
  );
}

export { buildInstruction as buildSpecToSurfacesInstruction };

---
title: 'CLI'
route: '/guide/cli'
canonical: 'https://main.esplus-ai.com/guide/cli/'
source: 'es-plus-docs/src/docs/cli.en.md'
type: 'guide'
---
# @es-plus/cli

`@es-plus/cli` is the official ES-Plus command-line tool. It generates CRUD pages from natural language, validates JSON configs, and quickly scaffolds pages.

> **Note on Chinese strings**: the CLI currently runs its interactive prompts, built-in presets, keyword matching, and some generated labels and validation messages in Chinese. Those runtime values are kept verbatim in the tables and code samples below so the examples match what the tool actually does; all prose and code comments are in English.

## Installation

```bash
# Option 1: run directly with npx (no install needed)
npx @es-plus/cli create user-management

# Option 2: global install
npm install -g @es-plus/cli

# Option 3: project-level install
npm install -D @es-plus/cli
```

Once installed, the `es-plus` command is available in your terminal.

## Command overview

| Command | Description | Example |
|------|------|------|
| `es-plus create <name>` | Interactive / generate a CRUD page from config | `es-plus create user-management` |
| `es-plus create --from-config` | Generate production-grade code from a JSON config (config-driven) | `es-plus create --from-config ./config.json` |
| `es-plus create --ai` | Reason NL→config with an LLM, then generate (requires `ANTHROPIC_API_KEY`) | `es-plus create user --ai -d "..."` |
| `es-plus validate <file>` | Validate a JSON config file | `es-plus validate ./config.json` |
| `es-plus scaffold <name>` | Generate a minimal page scaffold | `es-plus scaffold dashboard` |
| `es-plus ingest <file>` | Draft a config from an existing schema (deterministic, no LLM) | `es-plus ingest ./openapi.json` |
| `es-plus ir <file>` | Output `CrudPageIR` (`es-plus.crud@4`) from a generated page (with `__esPlusSource` provenance) or a `StructuredCrudConfig` JSON | `es-plus ir ./src/views/users/schema.ts` |
| `es-plus patch <file> --ops <ops.json>` | Apply the `patch@1` JSON-Patch subset to a config (no-change / stale-base / rename decisions) | `es-plus patch ./config/orders.json --ops ops.json --out next.json` |

---

## create — generate a CRUD page

Generates a complete Vue 3 CRUD page from a natural-language description. It ships with 6 common business presets and also accepts custom descriptions.

### Basic usage

```bash
# Interactive (prompts you to pick a preset or enter a description)
es-plus create user-management

# Non-interactive (pass the description directly)
es-plus create user-management \
  -d "用户管理，查询姓名、手机号、状态，表格显示姓名、手机号、邮箱、状态、创建时间，支持新增编辑删除" \
  -o ./src/views/UserManagement.vue
```

### Options

| Option | Description | Default |
|------|------|------|
| `<name>` | Page name (kebab-case) | **required** |
| `-d, --description` | Skip interaction and generate from this description | none (enters interactive mode) |
| `-o, --output <path>` | Output file path | `./src/views/<PascalName>.vue` |
| `-m, --mode <mode>` | Output mode: `schema` (default, schema.ts + wrapper SFC) or `sfc` (complete single-file component) | `schema` |
| `-t, --target <target>` | Target framework: `vue3` (default, Element Plus) / `vue2` (Element UI) / `antdv` (Ant Design Vue) | `vue3` |
| `-c, --from-config <path>` | Generate production-grade code from a structured JSON config (config-driven, most reliable) | none |
| `--ai` | Use an LLM (Anthropic) to actually reason NL→config, then run the deterministic generator; enabled automatically when `ANTHROPIC_API_KEY` is detected; `--no-ai` forces the built-in generator | on when a key is detected |

### Three generation paths (accuracy high to low)

`create` has three paths from natural language to code, ordered by reliability:

1. **`--from-config <path>` (config-driven, most reliable)** — when you already have a structured `StructuredCrudConfig`, the CLI validates it with Zod first, then hands it to the deterministic generator `generateFromConfig`. Compilability is guaranteed by construction, and all three renderers are isomorphic. First choice for production.

   ```bash
   es-plus create user-management --from-config ./user.config.json -o ./src/views/user
   ```

2. **`--ai` (LLM semantic reasoning)** — the LLM reads the natural language and infers the config from field **semantics** (in-process Zod validation + self-repair loop, up to 2 retries), then feeds the same deterministic generator. It is not limited by keyword coverage and is the main "AI-native" path. Requires the optional dependency `@anthropic-ai/sdk` and the environment variable `ANTHROPIC_API_KEY`:

   ```bash
   npm i -D @anthropic-ai/sdk
   ANTHROPIC_API_KEY=sk-... es-plus create user-management \
     -d "用户管理，查询姓名、手机号、状态，表格显示姓名、头像、状态、创建时间，支持新增编辑删除" --ai
   ```

   > When `ANTHROPIC_API_KEY` is detected, `--ai` is enabled automatically. If the SDK is not installed, the key is missing, or the LLM call fails, it **automatically falls back to the built-in generator** and prints which path actually ran; it never aborts.

3. **Built-in generator (no-LLM fallback)** — regex keyword parsing used when there is no key, the SDK is not installed, or `--no-ai` is explicit. Accuracy is limited by keyword coverage; use it only for quick prototypes. To force it:

   ```bash
   es-plus create user-management -d "..." --no-ai
   ```

### Interactive flow

```
$ es-plus create order-list

? 选择预设或自定义描述
  ❯ 自定义描述
    用户管理
    订单列表
    商品管理
    日志查询
    角色权限
    员工花名册

? 请描述页面功能（自然语言）: 订单列表，查询订单号、客户名称、日期范围、状态，
  表格显示订单号、客户、金额、状态、创建时间，支持查看详情和删除

? 输出路径: ./src/views/OrderList.vue

⏳ 正在生成...

✔ 已生成: ./src/views/OrderList.vue
  Generated CRUD page with:
  - 4 query form fields
  - 5 table columns
  - Actions: view, delete
```

> The transcript above is verbatim CLI output: prompts and preset labels are currently Chinese, while the structure, generated paths, and summary are unchanged.

### Built-in presets

| Preset | Description |
|--------|------|
| 用户管理 | Query name/phone/status; table shows basic info; supports add, edit, and delete |
| 订单列表 | Query order number/customer/date/status; table shows amount; supports view and delete |
| 商品管理 | Query name/category/status; table shows price and stock; supports add, edit, and delete |
| 日志查询 | Query keyword/level/date; read-only table |
| 角色权限 | Query role name/status; table shows description; supports add, edit, and delete |
| 员工花名册 | Query name/department/position; table shows personal info; supports add and edit |

### Generated code example

```vue
<template>
  <es-table
    ref="tableRef"
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
    v-model:pagination="pagination"
  >
    <es-form :model="queryForm" :form-item-list="formItems" :config-btn="queryBtns" />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useDialog } from '@es-plus/vue3'

const queryForm = reactive({ name: '', phone: '', status: '' })
const tableData = ref([])
const tableRef = ref(null)
const pagination = ref({ current: 1, pageSize: 10, total: 0 })
const dialog = useDialog()

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 },
  { prop: 'phone', label: '手机号', formtype: 'Input', span: 6 },
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
]

const columns = [
  { prop: 'name', label: '姓名' },
  { prop: 'phone', label: '手机号' },
  { prop: 'email', label: '邮箱' },
  { prop: 'status', label: '状态' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'operate', label: '操作', btns: [...] }
]

// ... full CRUD logic (httpRequest, add/edit dialogs, delete confirmation)
</script>
```

### Natural-language description tips

The clearer the description, the more accurate the generated code:

```bash
# ✅ Good description — explicit fields and actions
"用户管理，查询姓名、手机号、状态，表格显示姓名、手机号、邮箱、状态、创建时间，支持新增编辑删除"

# ✅ Segmented description
"商品管理页面，
 查询条件有商品名称、分类、上架状态，
 表格显示名称、分类、价格、库存、状态，
 支持新增、编辑、删除操作"

# ❌ Too vague
"做一个管理页面"
```

**Keyword recognition rules:**

| Keywords | Maps to |
|--------|--------|
| 状态、类型、分类、性别 | Select dropdown |
| 日期、时间 | DatePicker date picker |
| 开关、启用/禁用 | Switch toggle |
| 评分、星级 | Rate rating |
| 头像、图片、附件 | Upload upload |
| 其他 | Input text field |

---

## create --from-config — generate from a structured config (recommended)

When you need production-grade code (zero TODOs, zero placeholders, real API addresses), use `--from-config` to generate from a JSON config file:

### Basic usage

```bash
# Generate from a JSON config file
es-plus create --from-config ./user-manage.json

# Specify the output path and mode
es-plus create --from-config ./user-manage.json -o ./src/views/user/ --mode schema

# Read from stdin (for piping with other tools)
cat config.json | es-plus create --from-config -
```

### Options

| Option | Description | Default |
|------|------|------|
| `--from-config <file>` | Path to the JSON config file (`-` means stdin) | **required** |
| `-o, --output <path>` | Output directory | `./src/views/<Name>/` |
| `--mode <mode>` | Output mode: `schema` or `sfc` | `schema` |
| `--typescript` | Generate TypeScript code | `true` |

### Config file format (StructuredCrudConfig)

```json
{
  "name": "UserManage",
  "apiUrl": "/api/system/users",
  "fields": [
    { "prop": "username", "label": "用户名", "formtype": "Input", "required": true,
      "rules": [{ "min": 2, "max": 20, "message": "用户名长度 2-20 个字符" }] },
    { "prop": "phone", "label": "手机号", "formtype": "Input", "required": true,
      "rules": [{ "pattern": "^1[3-9]\\d{9}$", "message": "手机号格式不正确" }] },
    { "prop": "email", "label": "邮箱", "formtype": "Input", "inQuery": false,
      "rules": [{ "type": "email", "message": "邮箱格式不正确" }] },
    { "prop": "status", "label": "状态", "formtype": "Select",
      "dataOptions": [{ "label": "启用", "value": 1 }, { "label": "禁用", "value": 0 }],
      "render": "(_, { row }) => h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () => row.status === 1 ? '启用' : '禁用')" },
    { "prop": "deptId", "label": "部门", "formtype": "Select", "inTable": false,
      "apiParams": { "url": "/api/system/depts/options" } },
    { "prop": "createTime", "label": "创建时间", "formtype": "DatePicker",
      "attrs": { "type": "daterange", "valueFormat": "YYYY-MM-DD" }, "inForm": false, "querySpan": 8 }
  ],
  "actions": ["add", "edit", "delete"],
  "tableOptions": { "rowkey": "userId" },
  "permissions": { "add": "system:user:add", "edit": "system:user:edit", "delete": "system:user:delete" }
}
```

### Multi-dialog config file example

```json
{
  "name": "OrderManage",
  "apiUrl": "/api/orders",
  "fields": [
    { "prop": "orderNo", "label": "订单号", "formtype": "Input" },
    { "prop": "customerName", "label": "客户", "formtype": "Input" },
    { "prop": "amount", "label": "金额", "formtype": "Input", "inQuery": false,
      "attrs": { "type": "number" } },
    { "prop": "status", "label": "状态", "formtype": "Select",
      "dataOptions": [
        { "label": "待审核", "value": 0 },
        { "label": "已通过", "value": 1 },
        { "label": "已拒绝", "value": 2 }
      ] }
  ],
  "toolbarBtns": [
    { "name": "新建订单", "type": "primary", "icon": "Plus", "dialogKey": "add" },
    { "name": "导出", "icon": "Download", "actionType": "export" }
  ],
  "operationColumn": {
    "width": 280,
    "btns": [
      { "name": "编辑", "type": "primary", "dialogKey": "edit" },
      { "name": "审批", "type": "warning", "dialogKey": "approve" },
      { "name": "查看", "dialogKey": "detail" },
      { "name": "删除", "type": "danger", "confirm": "确定删除该订单？" }
    ]
  },
  "dialogs": {
    "add": {
      "title": "新建订单",
      "width": "700px",
      "formItems": [
        { "prop": "customerName", "label": "客户名称", "formtype": "Input", "required": true },
        { "prop": "amount", "label": "金额", "formtype": "Input", "required": true,
          "attrs": { "type": "number" } },
        { "prop": "remark", "label": "备注", "formtype": "Input",
          "attrs": { "type": "textarea", "rows": 3 } }
      ]
    },
    "edit": {
      "title": "编辑订单",
      "width": "700px",
      "formItems": [
        { "prop": "customerName", "label": "客户名称", "formtype": "Input" },
        { "prop": "amount", "label": "金额", "formtype": "Input",
          "attrs": { "type": "number" } }
      ]
    },
    "approve": {
      "title": "审批",
      "width": "500px",
      "formItems": [
        { "prop": "result", "label": "审批结果", "formtype": "Radio",
          "dataOptions": [{ "label": "通过", "value": 1 }, { "label": "拒绝", "value": 2 }] },
        { "prop": "remark", "label": "审批意见", "formtype": "Input",
          "attrs": { "type": "textarea" } }
      ]
    },
    "detail": {
      "title": "订单详情",
      "width": "800px",
      "isHiddenFooter": true,
      "hasCustomRender": true
    }
  }
}
```

### Output structure

**schema mode** (default) outputs two files:

```
src/views/OrderManage/
├── schema.ts      # CrudPageSchema config JSON
└── index.vue      # wrapper SFC (handles events and API calls; a 3-field page measures 43–49 non-empty lines, varying with field count)
```

**sfc mode** outputs a single complete SFC:

```
src/views/OrderManage.vue   # standalone SFC (~200 lines, includes all logic)
```

### Comparison with natural-language mode

| Feature | `es-plus create -d "..."` | `es-plus create --from-config` |
|------|--------------------------|-------------------------------|
| Input | Natural-language description | Precise JSON config |
| API addresses | Placeholders (must be replaced manually) | Real addresses (ready to use) |
| Validation rules | None | Full rules |
| Multiple dialogs | Not supported | Fully supported |
| Permissions | Not supported | Supported |
| TODO comments | Present (must be handled manually) | Zero TODOs |
| Suitable stage | Prototyping | Production |

### Using with CI/CD

```yaml
# .github/workflows/generate.yml
- name: Generate pages from configs
  run: |
    for f in ./configs/*.json; do
      npx @es-plus/cli create --from-config "$f" -o ./src/views/
    done
```

---

## validate — validate configs

Validates whether a JSON config file conforms to the es-plus component schema.

### Basic usage

```bash
# Specify the schema type
es-plus validate ./config/form-items.json --schema form-item

# Auto-detect the schema type
es-plus validate ./config/table-options.json
```

### Options

| Option | Description | Default |
|------|------|------|
| `<file>` | Path to the JSON config file | **required** |
| `-s, --schema <type>` | Schema type | auto-detected |

### Supported schema types

| Type | What is validated | Corresponding component |
|------|----------|----------|
| `form-item` | Form item config | EsForm `formItemList` |
| `table-column` | Table column config | EsTable `columns` |
| `table-options` | Table options config | EsTable `options` |
| `dialog-options` | Dialog config | useDialog options |

### Output examples

**Validation passed:**

```
✔ 校验通过 (schema: form-item)
```

**Validation failed:**

```
✗ 校验失败（2 个错误）:
  (root): must have required property 'prop'
  /formtype: must be equal to one of the allowed values

建议:
  - Add missing property "prop"
  - Valid values for /formtype: Input, InputNumber, Select, DatePicker, TimePicker,
    Slider, ColorPicker, Transfer, Cascader, Radio, Checkbox, Switch, Rate, Upload

可用 schema: form-item, table-column, table-options, dialog-options
```

> The validation output above is verbatim CLI output; the error details and suggestions are already English while the labels around them are Chinese.

### Auto-detection logic

When `--schema` is not specified, the CLI decides from the JSON content:

| Contains | Detected as |
|----------|----------|
| `columns` / `tableData` | `table-column` |
| `httpRequest` / `configTableOut` / `apiParams` | `table-options` |
| `render` / `configBtn` / `isDraggable` | `dialog-options` |
| Anything else | `form-item` |

### Using with CI

```yaml
# .github/workflows/validate.yml
- name: Validate es-plus configs
  run: |
    npx @es-plus/cli validate ./src/configs/user-form.json --schema form-item
    npx @es-plus/cli validate ./src/configs/table-options.json --schema table-options
```

---

## scaffold — generate a scaffold

Generates a minimal es-plus page template, useful for quickly starting a new page.

### Basic usage

```bash
# Default (query + table)
es-plus scaffold user-list

# Query + table + dialog
es-plus scaffold user-management --features query,table,dialog

# Table only
es-plus scaffold data-view --features table

# Specify the output path
es-plus scaffold report -o ./src/views/report/Index.vue
```

### Options

| Option | Description | Default |
|------|------|------|
| `<name>` | Page name (kebab-case) | **required** |
| `-f, --features <list>` | Feature list (comma-separated) | `query,table` |
| `-o, --output <path>` | Output file path | `./src/views/<PascalName>.vue` |

### Available features

| Feature | What is generated |
|---------|----------|
| `query` | EsForm query form + query/reset buttons |
| `table` | EsTable table + pagination + httpRequest template |
| `dialog` | useDialog import + dialog instance |

### Generated output comparison

**`--features query,table` (default):**

```vue
<template>
  <div class="user-list-page">
    <es-table ref="tableRef" :columns="columns" :options="options"
      v-model:data-source="tableData" v-model:pagination="pagination">
      <es-form :model="queryForm" :form-item-list="formItems" :config-btn="queryBtns" />
    </es-table>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'

const queryForm = reactive({})
const formItems = []
const queryBtns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true },
]

const tableRef = ref(null)
const tableData = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })
const columns = []
const options = {
  border: true,
  httpRequest: async (params) => {
    // TODO: Replace with your API call
  },
  configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' },
}
</script>
```

**`--features query,table,dialog`:**

Additionally includes:

```js
import { useDialog } from '@es-plus/vue3'
const dialog = useDialog()
```

---

## ingest — draft a config from an existing schema

When you already have a schema (OpenAPI / JSON Schema / a sample JSON / a TypeScript interface / SQL DDL) and do not want to hand-write the field table from scratch, `ingest` uses **deterministic rules** (no model calls) to map data types to formtypes and produces a **draft** config.

```bash
# Auto-infer the shape (extension for .sql/.ts; top-level features for JSON)
es-plus ingest ./openapi.json > ./src/configs/ticket.json

# Write to disk + override the name and API address
es-plus ingest ./user.sql -o ./src/configs/user.json --name UserList --api-url /api/users

# Specify explicitly when inference is uncertain
es-plus ingest ./api.yaml --kind openapi
```

### Options

| Option | Description | Default |
|------|------|------|
| `<file>` | Schema source file | **required** |
| `-k, --kind <kind>` | `openapi` / `jsonSchema` / `sample-json` / `ts-interface` / `sql-ddl` | inferred from extension + content |
| `-n, --name <name>` | Page name (PascalCase) | schema title, or the placeholder `IngestedPage` if it cannot be inferred |
| `-a, --api-url <url>` | REST base URL | placeholder `/api/REPLACE_ME` |
| `-o, --output <path>` | Write path | none (the draft JSON goes to stdout) |
| `--force` | Overwrite an existing output file without asking | none |

### Type mapping

| Data type | Generated formtype |
|----------|---------------|
| `integer` / `number` | `InputNumber` |
| `boolean` | `Switch` |
| `string` + date format | `DatePicker` |
| `string` + enum | `Select` |
| `array` + enum | `Checkbox` |
| anything else | `Input` |

For `ts-interface`, JSDoc becomes the label and non-optional members become required; for `sql-ddl`, `COMMENT` becomes the label and `NOT NULL` / `PRIMARY KEY` become required.

### This is a draft, not a finished product

Ingest only settles the deterministic axis of "data type → form control". Which fields take part in the query, which buttons are needed, whether dialogs and permissions are needed — information the schema does not carry still has to be added by a human. Placeholder values (`IngestedPage` / `/api/REPLACE_ME`) are warned about one by one on stderr; after fixing them, hand the result to `generateFromConfig` (or `es-plus create --from-config`) to produce the page.

> **stdout contains only JSON**; explanations and warnings always go to stderr — `es-plus ingest x.json > config.json`
> will not write the "✔ 已生成" (generated) banner into the config file. This version **does not parse YAML**: `.yaml` files are
> recognized as OpenAPI and produce a "convert to JSON first" warning.

---

## ir — output CrudPageIR (P1-1d)

`es-plus ir <file>` outputs `CrudPageIR` (`es-plus.crud@4`) from a **previous-round artifact** (`schema.ts` / `Page.vue`, with `__esPlusSource` provenance) or from a **`StructuredCrudConfig` JSON** — the **same** IR as MCP `read_page({ ir: true })` and the library API `crudIrFromConfig(config).ir` / `generateFromConfig(config,{mode:'schema'}).ir`, ready to feed to `<es-crud-page :ir>`. The IR is derived from the config read back, not from reverse-engineering rendered output out of the source.

```bash
es-plus ir ./src/views/users/schema.ts              # print IR JSON (stdout)
es-plus ir ./config/users.json --full               # output { ir, losses, warnings }
es-plus ir ./src/views/users/schema.ts -o ir.json   # write to a file
```

- Composition pages (`generate_composition`) have no single-page CRUD IR: the command fails with an explicit error and points you to `read_page` to get the `compositionPlan` for replay.
- If the input is neither a generated page with provenance nor a valid config JSON, it errors out (no guessing).
- Projection losses and warnings: by default only the IR is printed; `--full` adds `losses[]` / `warnings[]` (same source as generator warnings).

## patch — config patches (patch@1, P2-1)

`es-plus patch <config> --ops <ops.json>` brings the shared `applyConfigPatch` (`es-plus.patch@1`) to the command line: it applies a JSON-Patch subset to a `StructuredCrudConfig` to produce a new config, then goes through `es-plus create --from-config` (or `generateFromConfig`) to generate; the output is byte-identical to hand-writing the new config (the golden round-trip in `check:patch-roundtrip`).

```bash
es-plus patch ./config/orders.json --ops ops.json --out next.json
es-plus patch ./config/orders.json --ops ops.json --base <上次 nextHash> --out next.json
es-plus patch ./config/orders.json --ops ops.json --json     # view the full result envelope
```

- **ops**: `add / remove / replace / test`; `path` must be `/config/...` (segments such as `__proto__` are rejected); plain JSON values only.
- **`--out` writes only when `applied`**: `no-change` (same value / idempotent) and `rejected` never write to disk; exit codes: `applied` / `no-change` → 0, `rejected` → 1.
- **`--base <hash>`**: the `nextHash` from the previous result; a mismatch → `stale-base`, config is not returned and nothing is written (optimistic concurrency).
- **Default output**: on `applied`, the new config JSON goes to stdout (easy to redirect); `--json` prints the full result (`baseHash` / `nextHash` / `regionHashes` / `changedRegions` / `fieldDiff`).
- **rename detection**: when fields carry a stable `$id`, a prop change on the same `$id` goes into `fieldDiff.renamed` (not misreported as remove+add); without `$id`, it is still reported as remove+add by `prop`.

## Differences from MCP Server

| Feature | @es-plus/cli | @es-plus/mcp-server |
|------|-------------|---------------------|
| How you use it | Run directly on the command line | Called automatically by AI coding tools |
| Suitable scenario | Developers creating pages manually | AI-assisted development |
| Interaction | Interactive terminal Q&A | AI conversation |
| Output | Writes files directly | Returns code strings to the AI |
| Dependencies | Node.js | AI coding tool + MCP protocol |

**Recommended combination:**
- Project initialization → use the CLI to generate pages in batches
- Day-to-day development → use MCP Server so the AI can help modify them

---

## FAQ

### Q: What do I need to change in the generated code?

The generated code is a complete, runnable Vue 3 SFC. You usually need to change:

1. **`httpRequest`** — replace it with the actual API request address
2. **`configTableOut`** — adjust the field mapping to match the backend response structure
3. **Form validation rules** — for example, add validation to dialog forms when needed

### Q: Is TypeScript supported?

What is generated currently is `<script setup>` format (JavaScript). For TypeScript, change `<script setup>` to `<script setup lang="ts">` and add type annotations.

### Q: How do I customize the generated template?

The CLI uses a built-in code generation engine. For deep customization, the recommendation is:

1. Generate the base code with the CLI first
2. Then adjust it manually to the project's needs
3. Or use the `scaffold` command to generate a minimal template and fill in the config by hand

### Q: npx fails on Windows?

Make sure Node.js >= 18, and use PowerShell or Git Bash:

```bash
# PowerShell
npx @es-plus/cli create user-management

# or install globally and use the binary
npm i -g @es-plus/cli
es-plus create user-management
```

---

## Requirements

- Node.js >= 18
- npm >= 8

## Related links

- [@es-plus/vue3 component library](https://www.npmjs.com/package/@es-plus/vue3)
- [@es-plus/mcp-server AI integration](https://www.npmjs.com/package/@es-plus/mcp-server)
- [GitHub repository](https://github.com/liujiaao/es-plus)

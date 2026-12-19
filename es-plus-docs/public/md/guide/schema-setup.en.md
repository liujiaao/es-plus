---
title: 'IDE Schema Setup'
route: '/guide/schema-setup'
canonical: 'https://main.esplus-ai.com/guide/schema-setup/'
source: 'es-plus-docs/src/docs/schema-setup.en.md'
type: 'guide'
---
# IDE Schema Setup

ES-Plus publishes the JSON Schema for `formItemList` and `columns`. Once wired into your IDE, writing JSON form/table configs gives you:

- ✨ Field name / type completion
- ⚠️ Immediate highlighting of invalid properties
- 📚 Hover to see property descriptions

The schema URLs hosted by the docs site are:

| Purpose | URL |
| --- | --- |
| EsForm `formItemList` | `https://main.esplus-ai.com/schemas/es-form.schema.json` |
| EsTable `columns` | `https://main.esplus-ai.com/schemas/es-table-columns.schema.json` |
| EsTable `dataSource` | `https://main.esplus-ai.com/schemas/es-table-data.schema.json` |

> When self-hosting the docs, replace `https://main.esplus-ai.com` with your actual deployment domain.

---

## VS Code

Create `.vscode/settings.json` at the project root (if it already exists, merge the `json.schemas` field):

```json
{
  "json.schemas": [
    {
      "fileMatch": ["**/*.es-form.json", "**/form-config.json"],
      "url": "https://main.esplus-ai.com/schemas/es-form.schema.json"
    },
    {
      "fileMatch": ["**/*.es-table.json", "**/columns.config.json"],
      "url": "https://main.esplus-ai.com/schemas/es-table-columns.schema.json"
    }
  ]
}
```

Matching `.json` files get completions automatically. For example, `src/configs/user.es-form.json`:

```json
[
  {
    "prop": "name",
    "label": "姓名",
    "formtype": "Input",
    "span": 12
  }
]
```

Typing `formtype` brings up a dropdown of `Input | Select | DatePicker | ...`.

---

## JetBrains (WebStorm / IntelliJ IDEA)

### Option A: UI configuration

1. **Settings → Languages & Frameworks → Schemas and DTDs → JSON Schema Mappings**
2. Click `+` to add an entry:
   - **Name**: `es-form`
   - **Schema URL**: `https://main.esplus-ai.com/schemas/es-form.schema.json`
   - **Schema version**: `JSON Schema Version 7`
   - **File path pattern**: `*.es-form.json`
3. Repeat the same steps for `es-table-columns`.

### Option B: Project config file

Create `.idea/jsonSchemas.xml` at the project root (commit it to Git so the team shares it):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project version="4">
  <component name="JsonSchemaMappingsProjectConfiguration">
    <state>
      <map>
        <entry key="es-form">
          <value>
            <SchemaInfo>
              <option name="name" value="es-form" />
              <option name="relativePathToSchema" value="https://main.esplus-ai.com/schemas/es-form.schema.json" />
              <option name="schemaVersion" value="JSON_SCHEMA_VERSION_7" />
              <option name="patterns">
                <list>
                  <Item>
                    <option name="path" value="*.es-form.json" />
                  </Item>
                </list>
              </option>
            </SchemaInfo>
          </value>
        </entry>
      </map>
    </state>
  </component>
</project>
```

---

## Want autocomplete in `.ts` / `.vue` too?

JSON Schema only applies to `.json` files. In `.ts` / `.vue`, import the types directly:

```ts
import type { LayoutFormItemConfig, EsTableColumn } from '@es-plus/vue3'

const formItems: LayoutFormItemConfig[] = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 12 }
]

const columns: EsTableColumn[] = [
  { prop: 'name', label: '姓名', width: 120 }
]
```

TypeScript provides its own completion and checking, which is more precise than JSON Schema. **Where JSON Schema fits**:

- Configs delivered by the backend / generated dynamically
- Low-code platforms that store pages as JSON at runtime
- Non-TS projects (plain JS, or Vue 2 with an older ts-loader)

---

## Advanced: use the `$schema` field instead of global mappings

If you don't want to configure the IDE, declare `$schema` on the first line of the JSON file; both VS Code and WebStorm recognize it (the JSON must be an object — it does not work directly on an array; wrap it in an object):

```json
{
  "$schema": "https://main.esplus-ai.com/schemas/es-form.schema.json",
  "items": [
    { "prop": "name", "label": "姓名", "formtype": "Input" }
  ]
}
```

> Note: ES-Plus schemas are top-level `array`s, and the `$schema` field is only valid at the top level of an object. If you want this usage, wrap the array in `{ items: [...] }` and destructure it yourself.

---

## Feedback

If a property is missing from autocomplete or its type description is inaccurate, report it in [ES-Plus GitHub Issues](https://github.com/liujiaao/es-plus/issues). The schemas are maintained in [`packages/vue3/src/types/index.ts`](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/src/types/index.ts) and kept in sync with the docs site's [`src/schemas/`](https://github.com/liujiaao/es-plus/tree/master/es-plus-docs/src/schemas).

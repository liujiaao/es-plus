// 本文件由 scripts/gen-ai-capability-ledger.mjs 生成，请勿手改。
// 源：packages/shared/src/scene/capability.ts 的 capabilityLedger()（与 MCP esplus://capabilities 同源）
export default {
  "contract": "es-plus.capabilities@1",
  "scenes": [
    {
      "scene": "crud",
      "artifacts": [
        "crud-page"
      ],
      "targets": [
        "vue3",
        "vue2",
        "antdv"
      ],
      "modes": [
        "schema",
        "sfc"
      ],
      "required": [
        "name",
        "apiUrl",
        "surfaces"
      ],
      "accepted": [
        "name",
        "apiUrl",
        "surfaces",
        "target",
        "mode",
        "typescript",
        "i18n",
        "actions",
        "tableOptions",
        "pagination",
        "permissions",
        "formLayout",
        "operationColumn",
        "tableBtns",
        "toolbarBtns",
        "expandConfig",
        "treeConfig",
        "mergeConfig",
        "rowkey"
      ]
    },
    {
      "scene": "table",
      "artifacts": [
        "table"
      ],
      "targets": [
        "vue3",
        "vue2",
        "antdv"
      ],
      "modes": [
        null
      ],
      "required": [
        "fields"
      ],
      "accepted": [
        "fields",
        "apiUrl",
        "target",
        "typescript",
        "i18n",
        "tableOptions",
        "pagination",
        "rowButtons",
        "columns",
        "treeConfig",
        "expandConfig",
        "mergeConfig",
        "rowkey"
      ]
    },
    {
      "scene": "form",
      "artifacts": [
        "form"
      ],
      "targets": [
        "vue3",
        "vue2",
        "antdv"
      ],
      "modes": [
        null
      ],
      "required": [
        "fields"
      ],
      "accepted": [
        "fields",
        "target",
        "typescript",
        "i18n",
        "context",
        "buttons",
        "formLayout"
      ]
    },
    {
      "scene": "dialog",
      "artifacts": [
        "dialog-composable",
        "dialog-component"
      ],
      "targets": [
        "vue3",
        "vue2",
        "antdv"
      ],
      "modes": [
        "composable",
        "component"
      ],
      "required": [
        "fields"
      ],
      "accepted": [
        "fields",
        "apiUrl",
        "rowkey",
        "target",
        "typescript",
        "i18n",
        "composableName",
        "mode",
        "defaultTitle",
        "options"
      ]
    }
  ],
  "crudKeys": [
    {
      "key": "name",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "apiUrl",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "fields",
      "schema": "derive",
      "sfc": "derive"
    },
    {
      "key": "actions",
      "schema": "emit",
      "sfc": "derive"
    },
    {
      "key": "actionsDetail",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "tableOptions",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "pagination",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "mode",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "target",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "typescript",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "permissions",
      "schema": "downgrade",
      "sfc": "emit",
      "reason": "schema mode has no action→permission channel; use mode=sfc or declare operationColumn.btns[].permissionValue / toolbarBtns[].permissionValue explicitly"
    },
    {
      "key": "i18n",
      "schema": "meta",
      "sfc": "meta"
    },
    {
      "key": "formLayout",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "toolbarBtns",
      "schema": "emit",
      "sfc": "downgrade",
      "reason": "toolbarBtns (form-area buttons + position/dialogKey)"
    },
    {
      "key": "tableBtns",
      "schema": "emit",
      "sfc": "downgrade",
      "reason": "tableBtns (toolbar buttons + code:1/2 positioning)"
    },
    {
      "key": "operationColumn",
      "schema": "emit",
      "sfc": "downgrade",
      "reason": "operationColumn (width/label/fixed; only `false` is honored in sfc mode)"
    },
    {
      "key": "dialogs",
      "schema": "emit",
      "sfc": "downgrade",
      "reason": "dialogs (per-dialog titles/formItems/layout — a single generic dialog is derived from actions instead)"
    },
    {
      "key": "columns",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "expandConfig",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "treeConfig",
      "schema": "emit",
      "sfc": "emit"
    },
    {
      "key": "mergeConfig",
      "schema": "emit",
      "sfc": "emit"
    }
  ],
  "crudWithoutTable": {
    "accepted": [
      "surfaces",
      "target",
      "typescript",
      "i18n",
      "formLayout",
      "rowkey",
      "apiUrl"
    ],
    "degraded": [
      "name",
      "mode",
      "actions",
      "tableOptions",
      "pagination",
      "permissions",
      "operationColumn",
      "tableBtns",
      "toolbarBtns",
      "expandConfig",
      "treeConfig",
      "mergeConfig"
    ],
    "carriers": [
      {
        "key": "surfaces",
        "when": "always"
      },
      {
        "key": "target",
        "when": "always"
      },
      {
        "key": "typescript",
        "when": "always"
      },
      {
        "key": "i18n",
        "when": "always"
      },
      {
        "key": "formLayout",
        "when": "form-surface"
      },
      {
        "key": "rowkey",
        "when": "dialog-with-apiUrl"
      },
      {
        "key": "apiUrl",
        "when": "dialog-surface"
      }
    ]
  },
  "targetMatrix": [
    {
      "key": "tableOptions.multiSelect",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "五个列产出路径统一走 core synthesizeLeadingColumns；默认 el-table 引擎修前完全无视该开关"
        },
        "vue2": {
          "level": "full",
          "note": "同上（packages/vue2 es-table filteredColumns 前置合成）"
        },
        "antdv": {
          "level": "full",
          "note": "ADV 走 rowSelection（hasSelection），vxe 引擎走 vxe 适配器"
        }
      }
    },
    {
      "key": "tableOptions.snIndex",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "默认引擎 / 虚拟引擎 / vxe 适配器三处同一判据"
        },
        "vue2": {
          "level": "full",
          "note": "默认引擎 / vxe 适配器同一判据"
        },
        "antdv": {
          "level": "full",
          "note": "a-table 通过 createSnAdvColumn 注入，vxe 引擎走 vxe 适配器"
        }
      }
    },
    {
      "key": "expandConfig",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "顶层 expandConfig：自动前置一条 expand 列，展开内容 = 只读字段明细（el-table expand 列）"
        },
        "vue2": {
          "level": "full",
          "note": "同 vue3（Element UI expand 列，column-item 消费列上 expandConfig）"
        },
        "antdv": {
          "level": "full",
          "note": "expandedRowRender 整行渲染（expandContent）"
        }
      }
    },
    {
      "key": "tableOptions.virtual",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "el-table-v2 引擎（engine: virtual 的等价写法）"
        },
        "vue2": {
          "level": "none",
          "note": "Element UI 没有 el-table-v2，运行时降级普通 el-table 并在控制台告警。大表请用 server 分页，或改 engine: 'vxe'（vue2 有完整 vxe 适配器）"
        },
        "antdv": {
          "level": "none",
          "note": "a-table 从未实现虚拟滚动，运行时告警并降级为默认引擎全量渲染。antdv 的大数据路径是 engine: 'vxe'"
        }
      },
      "equivalents": [
        {
          "key": "engine",
          "value": "virtual"
        }
      ]
    },
    {
      "key": "tableOptions.rowHeight",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅虚拟引擎（el-table-v2）消费；默认 / vxe 引擎忽略"
        },
        "vue2": {
          "level": "none",
          "note": "属内部键，默认引擎与 vxe 引擎都不消费（Element UI 无行高统一控制）"
        },
        "antdv": {
          "level": "none",
          "note": "属内部键（TABLE_INTERNAL_KEYS），不会绑定到 <a-table>"
        }
      }
    },
    {
      "key": "tableOptions.estimatedRowHeight",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅虚拟引擎消费（动态行高估算）"
        },
        "vue2": {
          "level": "none",
          "note": "属内部键，无对应能力"
        },
        "antdv": {
          "level": "none",
          "note": "属内部键，不会绑定到 <a-table>"
        }
      }
    },
    {
      "key": "tableOptions.overscanCount",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅虚拟引擎消费（预渲染行数）"
        },
        "vue2": {
          "level": "none",
          "note": "属内部键，无对应能力"
        },
        "antdv": {
          "level": "none",
          "note": "属内部键，不会绑定到 <a-table>"
        }
      }
    },
    {
      "key": "tableOptions.engine",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "default / virtual / vxe 三引擎"
        },
        "vue2": {
          "level": "full",
          "note": "default / vxe（无 virtual，见 tableOptions.virtual 一格）"
        },
        "antdv": {
          "level": "partial",
          "note": "default / vxe；engine: 'virtual' 在该端被忽略（见 tableOptions.virtual 一格），运行时降级默认引擎"
        }
      }
    },
    {
      "key": "tableOptions.editConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine: 'vxe' 消费，其余引擎运行时忽略（生成器另发告警）"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.expandConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 vxe 引擎的展开行为开关（accordion）；展开**内容**在列上 expandConfig"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      }
    },
    {
      "key": "tableOptions.treeConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "childrenField / expandAll 映射到 el-table；transform / rowField / parentField / mapChildren / lazy 仅 vxe 引擎"
        },
        "vue2": {
          "level": "partial",
          "note": "同 vue3（映射到 Element UI el-table）"
        },
        "antdv": {
          "level": "partial",
          "note": "childrenField / expandAll 映射到 a-table；其余子键仅 vxe 引擎"
        }
      }
    },
    {
      "key": "treeConfig",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "顶层 treeConfig：childrenField / expandAll 映射到 el-table（嵌套 rows）"
        },
        "vue2": {
          "level": "full",
          "note": "同 vue3（Element UI el-table）"
        },
        "antdv": {
          "level": "full",
          "note": "childrenField → childrenColumnName，expandAll → defaultExpandAllRows"
        }
      }
    },
    {
      "key": "mergeConfig",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "AI-23：core resolveMergeConfig → el-table spanMethod"
        },
        "vue2": {
          "level": "full",
          "note": "同上（Element UI span-method）"
        },
        "antdv": {
          "level": "full",
          "note": "同上（a-table 列级 customCell）"
        }
      }
    },
    {
      "key": "tableOptions.cachePageSelection",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "useTableSelection + core restoreSelectionForPage"
        },
        "vue2": {
          "level": "full",
          "note": "同 vue3"
        },
        "antdv": {
          "level": "full",
          "note": "同 vue3"
        }
      }
    },
    {
      "key": "tableOptions.sortParam",
      "targets": {
        "vue3": {
          "level": "full",
          "note": "core table-sort 是唯一求值点：请求漏斗合并 { sortField, sortOrder }，defaultSort 播种首屏参数，表头变化保留当前页重取；el-table 列降为 sortable:'custom'、vxe 置 sortConfig.remote"
        },
        "vue2": {
          "level": "full",
          "note": "同 vue3（Element UI 的 sortable:'custom' + vxe 的 sortConfig.remote）"
        },
        "antdv": {
          "level": "full",
          "note": "a-table 的 sorter:true 本就是服务端语义（从不本地排），故只需漏斗 + change 重取；vxe 引擎置 sortConfig.remote"
        }
      }
    },
    {
      "key": "tableOptions.showFooter",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（core build-grid-config 直传 vxe-grid）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上（vue2 的 vxe 适配器同样消费）"
        },
        "antdv": {
          "level": "partial",
          "note": "同上（antdv 的 vxe 适配器同样消费）"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.footerData",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费；默认 / 虚拟引擎忽略。函数版 footerMethod 不进 AI 契约"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.exportConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "engine:'vxe' 走 vxe-table 原生 exportData（xlsx/csv/xml/html）；默认 / 虚拟引擎只用 filename 与 type:'csv' 驱动 core 的 CSV 兜底，其它格式明确抛错"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      }
    },
    {
      "key": "tableOptions.toolbarConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（vxe-grid 工具栏）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.columnConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（列宽拖拽 / 溢出提示等）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.keepSource",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 的行内编辑消费（保留编辑前快照）；其它引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.keyboardConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（core build-grid-config 直传 vxe-grid）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上（vue2 的 vxe 适配器同样消费）"
        },
        "antdv": {
          "level": "partial",
          "note": "同上（antdv 的 vxe 适配器同样消费）"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.mouseConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（鼠标点选单元格）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.validConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（配合列 editRender 的 rules）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.seqConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（序号列起始值；seqMethod 函数不进 AI 契约）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    },
    {
      "key": "tableOptions.printConfig",
      "targets": {
        "vue3": {
          "level": "partial",
          "note": "仅 engine:'vxe' 消费（true 展开为默认打印配置）；默认 / 虚拟引擎忽略"
        },
        "vue2": {
          "level": "partial",
          "note": "同上"
        },
        "antdv": {
          "level": "partial",
          "note": "同上"
        }
      },
      "requires": {
        "engine": "vxe"
      }
    }
  ]
}

import type { CrudPageSchema } from '@es-plus/vue3'

export const pageSchema: CrudPageSchema = {
  "formItems": [
    {
      "prop": "name",
      "label": "姓名",
      "formtype": "Input",
      "span": 6,
      "attrs": {
        "clearable": true
      }
    },
    {
      "prop": "dept",
      "label": "部门",
      "formtype": "Select",
      "span": 6,
      "attrs": {
        "clearable": true
      },
      "dataOptions": [
        {
          "label": "研发中心",
          "value": "研发中心"
        },
        {
          "label": "产品部",
          "value": "产品部"
        },
        {
          "label": "市场部",
          "value": "市场部"
        },
        {
          "label": "财务部",
          "value": "财务部"
        },
        {
          "label": "运营部",
          "value": "运营部"
        }
      ]
    },
    {
      "prop": "status",
      "label": "状态",
      "formtype": "Select",
      "span": 6,
      "attrs": {
        "clearable": true
      },
      "dataOptions": [
        {
          "label": "在职",
          "value": 1,
          "tagType": "success"
        },
        {
          "label": "离职",
          "value": 0,
          "tagType": "danger"
        }
      ]
    }
  ],
  "columns": [
    {
      "prop": "name",
      "label": "姓名",
      "minWidth": 100
    },
    {
      "prop": "dept",
      "label": "部门",
      "align": "center",
      "dataOptions": [
        {
          "label": "研发中心",
          "value": "研发中心"
        },
        {
          "label": "产品部",
          "value": "产品部"
        },
        {
          "label": "市场部",
          "value": "市场部"
        },
        {
          "label": "财务部",
          "value": "财务部"
        },
        {
          "label": "运营部",
          "value": "运营部"
        }
      ]
    },
    {
      "prop": "status",
      "label": "状态",
      "align": "center",
      "dataOptions": [
        {
          "label": "在职",
          "value": 1,
          "tagType": "success"
        },
        {
          "label": "离职",
          "value": 0,
          "tagType": "danger"
        }
      ]
    },
    {
      "prop": "phone",
      "label": "手机号",
      "width": 140
    },
    {
      "prop": "createTime",
      "label": "创建时间"
    }
  ],
  "tableOptions": {
    "border": true,
    "stripe": true,
    "highlightCurrentRow": true,
    "apiParams": {
      "url": "/api/demo/users"
    },
    "rowkey": "id"
  },
  "dialogs": {
    "add": {
      "title": "新增",
      "formItems": [
        {
          "prop": "name",
          "label": "姓名",
          "formtype": "Input",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "formItemOptions": {
            "rules": [
              {
                "required": true,
                "message": "请输入姓名",
                "trigger": "blur"
              }
            ]
          }
        },
        {
          "prop": "dept",
          "label": "部门",
          "formtype": "Select",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "dataOptions": [
            {
              "label": "研发中心",
              "value": "研发中心"
            },
            {
              "label": "产品部",
              "value": "产品部"
            },
            {
              "label": "市场部",
              "value": "市场部"
            },
            {
              "label": "财务部",
              "value": "财务部"
            },
            {
              "label": "运营部",
              "value": "运营部"
            }
          ],
          "formItemOptions": {
            "rules": [
              {
                "required": true,
                "message": "请选择部门",
                "trigger": "change"
              }
            ]
          }
        },
        {
          "prop": "status",
          "label": "状态",
          "formtype": "Select",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "dataOptions": [
            {
              "label": "在职",
              "value": 1,
              "tagType": "success"
            },
            {
              "label": "离职",
              "value": 0,
              "tagType": "danger"
            }
          ]
        },
        {
          "prop": "phone",
          "label": "手机号",
          "formtype": "Input",
          "span": 24,
          "attrs": {
            "clearable": true
          }
        }
      ]
    },
    "edit": {
      "title": "编辑",
      "formItems": [
        {
          "prop": "name",
          "label": "姓名",
          "formtype": "Input",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "formItemOptions": {
            "rules": [
              {
                "required": true,
                "message": "请输入姓名",
                "trigger": "blur"
              }
            ]
          }
        },
        {
          "prop": "dept",
          "label": "部门",
          "formtype": "Select",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "dataOptions": [
            {
              "label": "研发中心",
              "value": "研发中心"
            },
            {
              "label": "产品部",
              "value": "产品部"
            },
            {
              "label": "市场部",
              "value": "市场部"
            },
            {
              "label": "财务部",
              "value": "财务部"
            },
            {
              "label": "运营部",
              "value": "运营部"
            }
          ],
          "formItemOptions": {
            "rules": [
              {
                "required": true,
                "message": "请选择部门",
                "trigger": "change"
              }
            ]
          }
        },
        {
          "prop": "status",
          "label": "状态",
          "formtype": "Select",
          "span": 24,
          "attrs": {
            "clearable": true
          },
          "dataOptions": [
            {
              "label": "在职",
              "value": 1,
              "tagType": "success"
            },
            {
              "label": "离职",
              "value": 0,
              "tagType": "danger"
            }
          ]
        },
        {
          "prop": "phone",
          "label": "手机号",
          "formtype": "Input",
          "span": 24,
          "attrs": {
            "clearable": true
          }
        }
      ]
    }
  },
  "actions": [
    "add",
    "edit",
    "delete",
    "export"
  ],
  "pagination": {
    "pageSize": 8
  },
  "__esPlusSource": {
    "contract": "es-plus.page-source@1",
    "generator": "es-plus",
    "target": "vue3",
    "mode": "schema",
    "config": {
      "name": "UserManageDemo",
      "apiUrl": "/api/demo/users",
      "fields": [
        {
          "prop": "name",
          "label": "姓名",
          "formtype": "Input",
          "required": true,
          "minWidth": 100,
          "inQuery": true,
          "inTable": true,
          "inForm": true
        },
        {
          "prop": "dept",
          "label": "部门",
          "formtype": "Select",
          "dataOptions": [
            {
              "label": "研发中心",
              "value": "研发中心"
            },
            {
              "label": "产品部",
              "value": "产品部"
            },
            {
              "label": "市场部",
              "value": "市场部"
            },
            {
              "label": "财务部",
              "value": "财务部"
            },
            {
              "label": "运营部",
              "value": "运营部"
            }
          ],
          "required": true,
          "align": "center",
          "inQuery": true,
          "inTable": true,
          "inForm": true
        },
        {
          "prop": "status",
          "label": "状态",
          "formtype": "Select",
          "dataOptions": [
            {
              "label": "在职",
              "value": 1,
              "tagType": "success"
            },
            {
              "label": "离职",
              "value": 0,
              "tagType": "danger"
            }
          ],
          "align": "center",
          "inQuery": true,
          "inTable": true,
          "inForm": true
        },
        {
          "prop": "phone",
          "label": "手机号",
          "formtype": "Input",
          "width": 140,
          "inQuery": false,
          "inTable": true,
          "inForm": true
        },
        {
          "prop": "createTime",
          "label": "创建时间",
          "formtype": "DatePicker",
          "inQuery": false,
          "inTable": true,
          "inForm": false
        }
      ],
      "actions": [
        "add",
        "edit",
        "delete",
        "export"
      ],
      "target": "vue3",
      "mode": "schema",
      "typescript": true,
      "i18n": false,
      "tableOptions": {
        "rowkey": "id"
      },
      "pagination": {
        "pageSize": 8
      },
      "dialogs": {
        "add": {
          "title": "新增",
          "formItems": [
            {
              "prop": "name",
              "label": "姓名",
              "formtype": "Input",
              "required": true
            },
            {
              "prop": "dept",
              "label": "部门",
              "formtype": "Select",
              "required": true,
              "dataOptions": [
                {
                  "label": "研发中心",
                  "value": "研发中心"
                },
                {
                  "label": "产品部",
                  "value": "产品部"
                },
                {
                  "label": "市场部",
                  "value": "市场部"
                },
                {
                  "label": "财务部",
                  "value": "财务部"
                },
                {
                  "label": "运营部",
                  "value": "运营部"
                }
              ]
            },
            {
              "prop": "status",
              "label": "状态",
              "formtype": "Select",
              "dataOptions": [
                {
                  "label": "在职",
                  "value": 1,
                  "tagType": "success"
                },
                {
                  "label": "离职",
                  "value": 0,
                  "tagType": "danger"
                }
              ]
            },
            {
              "prop": "phone",
              "label": "手机号",
              "formtype": "Input"
            }
          ]
        },
        "edit": {
          "title": "编辑",
          "formItems": [
            {
              "prop": "name",
              "label": "姓名",
              "formtype": "Input",
              "required": true
            },
            {
              "prop": "dept",
              "label": "部门",
              "formtype": "Select",
              "required": true,
              "dataOptions": [
                {
                  "label": "研发中心",
                  "value": "研发中心"
                },
                {
                  "label": "产品部",
                  "value": "产品部"
                },
                {
                  "label": "市场部",
                  "value": "市场部"
                },
                {
                  "label": "财务部",
                  "value": "财务部"
                },
                {
                  "label": "运营部",
                  "value": "运营部"
                }
              ]
            },
            {
              "prop": "status",
              "label": "状态",
              "formtype": "Select",
              "dataOptions": [
                {
                  "label": "在职",
                  "value": 1,
                  "tagType": "success"
                },
                {
                  "label": "离职",
                  "value": 0,
                  "tagType": "danger"
                }
              ]
            },
            {
              "prop": "phone",
              "label": "手机号",
              "formtype": "Input"
            }
          ]
        }
      }
    },
    "lossy": []
  }
}

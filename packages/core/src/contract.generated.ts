// GENERATED FILE — do not edit by hand.
// Source: packages/shared/src/contract.ts
// Regenerate: npm run contract:sync   ·   Verify: npm run contract:check
// 手写部分见 constants.ts（normalizeFormType / TABLE_CONTEXT_INJECT_KEY）。

export const VALID_FORM_TYPES = ['Input', 'InputNumber', 'Select', 'DatePicker', 'TimePicker', 'Slider', 'ColorPicker', 'Transfer', 'Cascader', 'TreeSelect', 'Autocomplete', 'Radio', 'Checkbox', 'Switch', 'Rate', 'Upload'] as const

export const FORM_TYPE_ALIASES: Record<string, string> = { datePicker: 'DatePicker', timePicker: 'TimePicker' }

export const SPECIAL_BTN_KEYS = { QUERY: 'query', RESET: 'rest' } as const

export const BUILT_IN_BTN_KEYS = ['query', 'rest', 'add', 'export', 'import'] as const

export const OPERATION_COLUMN_PROP_SFC = 'operate' as const

export const OPERATION_COLUMN_PROP_CRUD_PAGE = 'action' as const

export const VALID_CRUD_ACTIONS = ['add', 'edit', 'delete', 'view', 'export', 'import'] as const

export const DEFAULT_CONFIG_TABLE_OUT = { total: 'records', tableData: 'rows', pageSize: 'pageSize', current: 'pageNo' } as const

export const CRUD_PAGE_BTN_CLICK_KEYS = { ADD_CONFIRM: 'add-confirm', EDIT_CONFIRM: 'edit-confirm' } as const

export const CRUD_PAGE_DIALOG_KEYS = { ADD: 'add', EDIT: 'edit', VIEW: 'view' } as const

export const DEFAULT_TOOLBAR_BTNS = { ADD: { name: '新增', type: 'primary', key: 'add', icon: 'Plus', dialogKey: 'add' }, EXPORT: { name: '导出', key: 'export', icon: 'Download', actionType: 'export' }, IMPORT: { name: '导入', key: 'import', icon: 'Upload', actionType: 'import' } } as const

export const DEFAULT_ROW_BTNS = { VIEW: { name: '查看', type: 'primary', key: 'view', dialogKey: 'view' }, EDIT: { name: '编辑', type: 'primary', key: 'edit', dialogKey: 'edit' }, DELETE: { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该条数据吗？' } } as const

/**
 * 「用户管理」演示页的本地 mock 后端 —— 由 scripts/gen-crud-demo.mjs 生成，禁止手改。
 *
 * 边界：只在本页内存里模拟，不发真实网络请求、不连真实后端；刷新页面后数据恢复为
 * sources/users.data.json 的 14 条初始记录。真实项目里：
 *   - createHttpRequest 换成你的 axios / fetch（或全局 httpRequest）；
 *   - handleDialogConfirm / handleRowAction 换成你的保存 / 删除接口；
 *   - 分页与筛选参数按你后端的字段名适配（这里用 es-table 默认响应键 rows / records）。
 */
const INITIAL = [
  {
    "id": 1,
    "name": "林晓",
    "dept": "研发中心",
    "status": 1,
    "phone": "13800000001",
    "createTime": "2026-09-01"
  },
  {
    "id": 2,
    "name": "周航",
    "dept": "产品部",
    "status": 1,
    "phone": "13800000002",
    "createTime": "2026-08-14"
  },
  {
    "id": 3,
    "name": "陈曦",
    "dept": "市场部",
    "status": 0,
    "phone": "13800000003",
    "createTime": "2025-11-03"
  },
  {
    "id": 4,
    "name": "苏晴",
    "dept": "财务部",
    "status": 1,
    "phone": "13800000004",
    "createTime": "2026-03-22"
  },
  {
    "id": 5,
    "name": "赵一鸣",
    "dept": "研发中心",
    "status": 1,
    "phone": "13800000005",
    "createTime": "2026-06-18"
  },
  {
    "id": 6,
    "name": "何雨",
    "dept": "运营部",
    "status": 1,
    "phone": "13800000006",
    "createTime": "2026-01-09"
  },
  {
    "id": 7,
    "name": "高远",
    "dept": "产品部",
    "status": 0,
    "phone": "13800000007",
    "createTime": "2025-07-27"
  },
  {
    "id": 8,
    "name": "郑楠",
    "dept": "市场部",
    "status": 1,
    "phone": "13800000008",
    "createTime": "2026-02-11"
  },
  {
    "id": 9,
    "name": "孙可",
    "dept": "财务部",
    "status": 1,
    "phone": "13800000009",
    "createTime": "2025-12-05"
  },
  {
    "id": 10,
    "name": "许安",
    "dept": "研发中心",
    "status": 1,
    "phone": "13800000010",
    "createTime": "2026-04-30"
  },
  {
    "id": 11,
    "name": "唐果",
    "dept": "运营部",
    "status": 0,
    "phone": "13800000011",
    "createTime": "2025-10-16"
  },
  {
    "id": 12,
    "name": "韩露",
    "dept": "产品部",
    "status": 1,
    "phone": "13800000012",
    "createTime": "2026-05-08"
  },
  {
    "id": 13,
    "name": "沈飞",
    "dept": "研发中心",
    "status": 0,
    "phone": "13800000013",
    "createTime": "2024-12-19"
  },
  {
    "id": 14,
    "name": "卢佳",
    "dept": "运营部",
    "status": 1,
    "phone": "13800000014",
    "createTime": "2026-07-01"
  }
]

let DB = INITIAL.map((row) => ({ ...row }))
let nextId = DB.reduce((max, row) => Math.max(max, row.id), 0) + 1

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** es-table 请求契约：{ pageNo, pageSize, formParams } → { rows, records, pageNo, pageSize }。 */
export function createHttpRequest({ delay = 140 } = {}) {
  return async (params = {}) => {
    const { formParams = {} } = params
    const pageNo = Number(params.pageNo || params.pageIndex || 1)
    const pageSize = Number(params.pageSize || 8)
    if (delay) await sleep(delay)
    const name = String(formParams.name || '').trim()
    const dept = String(formParams.dept || '').trim()
    const status = formParams.status
    const rows = DB.filter((row) => {
      if (name && !row.name.includes(name)) return false
      if (dept && row.dept !== dept) return false
      if (status !== undefined && status !== '' && status !== null && Number(row.status) !== Number(status)) return false
      return true
    })
    const start = (pageNo - 1) * pageSize
    return {
      rows: rows.slice(start, start + pageSize).map((row) => ({ ...row })),
      records: rows.length,
      pageNo,
      pageSize,
    }
  }
}

/** 弹窗确认：add 新建、edit 原地更新（用打开弹窗时的 row 定位）；返回提示文案。 */
export function handleDialogConfirm(key, data = {}, openedRow) {
  if (key === 'add') {
    const record = {
      id: nextId++,
      name: data.name || '-',
      dept: data.dept || '',
      // 没选状态时按「在职」入库：0 是合法取值，不能把空值当 0。
      status: data.status === undefined || data.status === null || data.status === '' ? 1 : Number(data.status),
      phone: data.phone || '-',
      createTime: new Date().toISOString().slice(0, 10),
    }
    DB.unshift(record)
    return `已新增：${record.name}（${record.dept}）`
  }
  if (key === 'edit') {
    const id = Number(openedRow?.id ?? data.id)
    const target = DB.find((item) => item.id === id)
    if (!target) return null
    Object.assign(target, {
      name: data.name ?? target.name,
      dept: data.dept ?? target.dept,
      status: data.status === undefined || data.status === null || data.status === '' ? target.status : Number(data.status),
      phone: data.phone ?? target.phone,
    })
    return `已保存：${target.name}（${target.dept}）`
  }
  return null
}

/** 行 / 工具栏按钮副作用：本页只有「删除」会改内存数据；导出由宿主读 listUsers() 生成 CSV。 */
export function handleRowAction(key, row) {
  if (key === 'delete') {
    const id = Number(row?.id)
    const index = DB.findIndex((item) => item.id === id)
    if (index === -1) return null
    const [removed] = DB.splice(index, 1)
    return `已删除：${removed.name}（${removed.dept}）`
  }
  return null
}

/** 当前内存快照（导出 / 调试用）。 */
export function listUsers() {
  return DB.map((row) => ({ ...row }))
}

/** 将用户行导出为 CSV（带 BOM，Excel 直接打开不乱码）。 */
export function toCsv(rows = DB) {
  const header = ['姓名', '部门', '状态', '手机号', '创建时间']
  const body = rows.map((row) => [
    row.name,
    row.dept,
    Number(row.status) === 1 ? '在职' : '离职',
    row.phone,
    row.createTime,
  ])
  const quote = (cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`
  return '\uFEFF' + [header, ...body].map((cols) => cols.map(quote).join(',')).join('\n')
}

export const STATUS_LABELS = {
  pending: '待处理',
  processing: '处理中',
  done: '已完成'
}

export const WORK_ORDERS = [
  { id: 1, code: 'WO-1001', title: '仓库温控巡检', status: 'pending', owner: '张三', priority: '高' },
  { id: 2, code: 'WO-1002', title: '冷链设备保养', status: 'processing', owner: '李四', priority: '中' },
  { id: 3, code: 'WO-1003', title: '消防通道复核', status: 'done', owner: '王五', priority: '低' },
  { id: 4, code: 'WO-1004', title: '退货入库核验', status: 'pending', owner: '赵六', priority: '高' },
  { id: 5, code: 'WO-1005', title: '夜班交接检查', status: 'processing', owner: '张三', priority: '中' },
  { id: 6, code: 'WO-1006', title: '供应商到货抽检', status: 'done', owner: '李四', priority: '低' },
  { id: 7, code: 'WO-1007', title: '库位标签盘点', status: 'pending', owner: '王五', priority: '中' },
  { id: 8, code: 'WO-1008', title: '异常库存复盘', status: 'processing', owner: '赵六', priority: '高' }
]

export const CUSTOMERS = [
  { id: 201, code: 'C-001', title: '华东供应链', status: 'processing', owner: '李四', priority: '高' },
  { id: 202, code: 'C-002', title: '星河零售', status: 'pending', owner: '张三', priority: '中' },
  { id: 203, code: 'C-003', title: '远航物流', status: 'done', owner: '王五', priority: '低' },
  { id: 204, code: 'C-004', title: '青禾食品', status: 'processing', owner: '赵六', priority: '中' },
  { id: 205, code: 'C-005', title: '北辰仓储', status: 'pending', owner: '李四', priority: '高' }
]

export const AUDIT_LOGS = [
  { id: 301, code: 'LOG-01', title: '创建工单', status: 'done', owner: '张三', priority: '中' },
  { id: 302, code: 'LOG-02', title: '提交审批', status: 'done', owner: '张三', priority: '中' },
  { id: 303, code: 'LOG-03', title: '修改负责人', status: 'done', owner: '李四', priority: '低' },
  { id: 304, code: 'LOG-04', title: '补充巡检记录', status: 'processing', owner: '李四', priority: '中' },
  { id: 305, code: 'LOG-05', title: '关闭工单', status: 'done', owner: '王五', priority: '低' },
  { id: 306, code: 'LOG-06', title: '复核驳回', status: 'pending', owner: '赵六', priority: '高' }
]

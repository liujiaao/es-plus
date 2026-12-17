<template>
  <es-crud-page
    ref="crudRef"
    :schema="pageSchema"
    :http-request="fetchData"
    @delete="handleDelete"
    @dialog-confirm="handleDialogConfirm"
    @dialog-open="handleDialogOpen"
    @btn-click="handleBtnClick"
  >
  </es-crud-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { httpRequest } from '@es-plus/vue3'
import { pageSchema } from './schema'

const crudRef = ref(null)
const dialogRows = {}

function handleDialogOpen(key: string, row: any) {
  if (row) dialogRows[key] = row
  else delete dialogRows[key]
}

async function fetchData(params: any) {
  const res = await httpRequest({
    url: '/api/demo/users',
    method: 'GET',
    params: { ...params.formParams, pageIndex: params.pageIndex, pageSize: params.pageSize }
  })
  return res
}

// P1-2c：显式动作请求表（actionsDetail 或旧约定回退；与 IR data.write 同源；method/url 不按 key/title 约定推导）
const ACTION_REQUESTS: Record<string, any> = {
  'add': { method: 'POST', url: '/api/demo/users', body: 'form', onSuccess: 'refresh' },
  'delete': { method: 'DELETE', url: '/api/demo/users/:id', onSuccess: 'refresh' },
  'edit': { method: 'PUT', url: '/api/demo/users/:id', body: 'form', onSuccess: 'refresh' },
}

async function runAction(key: string, row: any, form: any, successText: string = '操作成功', errorText: string = '操作失败') {
  const req = ACTION_REQUESTS[key]
  if (!req) return false
  try {
    const url = req.url.replace(/:([A-Za-z_$][\w$]*)/g, (_m: string, name: string) => {
      let value = (row || {})[name]
      if (value === undefined || value === null || value === '') value = (form || {})[name]
      if (value === undefined || value === null) throw new Error('请求 URL 的 :' + name + ' 无法从 row/form 解析')
      return encodeURIComponent(String(value))
    })
    let data: any
    if (req.body === 'form') data = form
    else if (req.body === 'row') data = row
    else if (req.body) {
      data = {}
      for (const [field, expr] of Object.entries(req.body)) {
        const parts = String(expr).split('.')
        const src = parts[0] === 'row' ? row : form
        if (!src || src[parts[1]] === undefined) throw new Error('请求体映射 ' + field + ' 取不到值：' + expr)
        data[field] = src[parts[1]]
      }
    }
    const res = await httpRequest({ url, method: req.method, ...(data !== undefined ? { data } : {}) })
    ElMessage.success(successText)
    const mode = req.onSuccess || 'refresh'
    if (mode === 'reload') {
      const tableRef = crudRef.value?.tableRef
      const table = tableRef?.value ?? tableRef
      table?.httpRequestInstance?.()
    } else if (mode === 'patch-row') {
      const patch = form && Object.keys(form).length ? form : res && typeof res === 'object' ? res : {}
      if (row && typeof row === 'object') Object.assign(row, patch)
    } else if (mode !== 'none') {
      crudRef.value?.refresh?.()
    }
    return true
  } catch {
    ElMessage.error(errorText)
    return false
  }
}

function handleDelete(row: any) {
  ElMessageBox.confirm('确定删除该条数据吗？', '提示', { type: 'warning' })
    .then(async () => {
      try {
        await runAction('delete', row, row, '删除成功', '删除失败')
      } catch (err) {
        ElMessage.error('删除失败')
      }
    })
    .catch(() => {})
}

function handleDialogConfirm(dialogKey: string, data: any) {
  if (dialogKey === 'add') {
    runAction('add', dialogRows[dialogKey] || {}, data || {})
    return
  }
  if (dialogKey === 'edit') {
    runAction('edit', dialogRows[dialogKey] || {}, data || {})
    return
  }
}

function handleBtnClick(key: string, payload?: any) {
  if (key === 'export') {
    window.open(`/api/demo/users/export?${new URLSearchParams(payload || {}).toString()}`)
  }
}
</script>
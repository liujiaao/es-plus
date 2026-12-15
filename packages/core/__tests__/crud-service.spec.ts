/**
 * P1-2a：`defineCrudService` —— 接后端三件套（httpRequest / apiParams / configTableOut）+ 错误三通道收敛。
 *
 * 锁定：
 *   1. 列表请求：core 表形状 `{ url, formParams, pageIndex, pageSize }` 与 wrapper 形状
 *      `{ url, method:'GET', params: { ...formParams, pageIndex, pageSize } }` 都归并成
 *      `transport({ url, method:'GET', query })`（业务代码零 formParams 手工拼装）；
 *   2. 写请求：`{ url, method, data }` 原样进 transport；无 data 时不带字段；
 *   3. 三件套：`apiParams` / `configTableOut` / `tableOptions` / `httpRequest` 同源；
 *   4. 错误三通道：transport 抛错 → kind 'transport'；带 status / response.status → kind 'http'；
 *      业务信封 `{ code: 500 }` / `{ success: false }` → kind 'business'；onError 各调一次，
 *      错误仍 reject（交给 es-table 既有 requestError/request-error/Promise 拒绝这条展示链）；
 *   5. `urlOf` / `requestSpec` 的 `:rowkey` 解析与 add/edit/delete/custom 动作映射。
 */
import { describe, it, expect, vi } from 'vitest'
import { defineCrudService, CrudServiceError } from '../src/crud-service.js'

function setup(over: Record<string, unknown> = {}) {
  const requests: Array<Record<string, unknown>> = []
  const errors: CrudServiceError[] = []
  const transport = vi.fn(async (req: Record<string, unknown>) => {
    requests.push(req)
    if (req.method === 'GET') return { records: 2, rows: [{ id: 1, name: 'Alice' }], pageSize: 10, pageIndex: 1 }
    return { code: 0, ok: true }
  })
  const service = defineCrudService({
    baseUrl: 'https://api.example.com',
    resource: '/users',
    rowkey: 'id',
    transport: transport as never,
    response: { total: 'records', tableData: 'rows', pageSize: 'pageSize', current: 'pageIndex' },
    onError: (e) => errors.push(e),
    ...over,
  })
  return { service, requests, transport, errors }
}

describe('defineCrudService — 三件套（httpRequest / apiParams / configTableOut）', () => {
  it('端点解析：baseUrl + resource + rowkey；apiParams/configTableOut/tableOptions 同源', () => {
    const { service } = setup()
    expect(service.endpoints).toEqual({
      list: 'https://api.example.com/users',
      create: 'https://api.example.com/users',
      update: 'https://api.example.com/users/:id',
      remove: 'https://api.example.com/users/:id',
    })
    expect(service.apiParams).toEqual({ url: 'https://api.example.com/users' })
    expect(service.configTableOut).toEqual({
      total: 'records',
      tableData: 'rows',
      pageSize: 'pageSize',
      current: 'pageIndex',
    })
    expect(service.tableOptions).toEqual({
      apiParams: { url: 'https://api.example.com/users' },
      configTableOut: { total: 'records', tableData: 'rows', pageSize: 'pageSize', current: 'pageIndex' },
    })
  })

  it('缺 resource/endpoints.list 或 transport 时入口抛错（不静默）', () => {
    expect(() => defineCrudService({ transport: async () => ({}) } as never)).toThrow(/需要 resource/)
    expect(() => defineCrudService({ resource: '/x' } as never)).toThrow(/缺少 transport/)
  })

  it('相对 baseUrl（/api）+ 端点覆盖', () => {
    const { service } = setup({
      baseUrl: '/api',
      resource: undefined,
      endpoints: { list: '/orders', update: '/orders/:orderNo/update', remove: '/orders/:orderNo' },
      rowkey: 'orderNo',
    })
    expect(service.endpoints).toEqual({
      list: '/api/orders',
      create: '/api/orders',
      update: '/api/orders/:orderNo/update',
      remove: '/api/orders/:orderNo',
    })
  })

  it('未声明 response 时不伪造 configTableOut（沿用表格默认映射）', () => {
    const { service } = setup({ response: undefined })
    expect(service.configTableOut).toBeUndefined()
    expect(service.tableOptions).toEqual({ apiParams: { url: 'https://api.example.com/users' } })
  })
})

describe('defineCrudService — 列表归并（零 formParams 手工拼装）', () => {
  it('core 表形状：{ url, formParams, pageIndex, pageSize } → transport({ url, method:GET, query })', async () => {
    const { service, requests } = setup()
    const res = await service.httpRequest({
      url: 'https://api.example.com/users',
      formParams: { name: '张', status: 1 },
      pageIndex: 2,
      pageSize: 20,
      headers: { 'X-Token': 't' },
    })
    expect(res).toEqual({ records: 2, rows: [{ id: 1, name: 'Alice' }], pageSize: 10, pageIndex: 1 })
    expect(requests[0]).toEqual({
      url: 'https://api.example.com/users',
      method: 'GET',
      query: { name: '张', status: 1, pageIndex: 2, pageSize: 20 },
      headers: { 'X-Token': 't' },
    })
  })

  it('wrapper 形状：{ url, method:GET, params: { ...formParams, pageIndex, pageSize } } 也归并', async () => {
    const { service, requests } = setup()
    await service.httpRequest({
      url: 'https://api.example.com/users',
      method: 'GET',
      params: { name: '李', pageIndex: 1, pageSize: 10 },
    })
    expect(requests[0]).toEqual({
      url: 'https://api.example.com/users',
      method: 'GET',
      query: { name: '李', pageIndex: 1, pageSize: 10 },
    })
  })

  it('url 缺省（纯列表调用）时用 apiParams.url；无 query 时不带 query 键', async () => {
    const { service, requests } = setup()
    await service.httpRequest({ pageIndex: 1, pageSize: 10 })
    expect(requests[0]).toEqual({
      url: 'https://api.example.com/users',
      method: 'GET',
      query: { pageIndex: 1, pageSize: 10 },
    })
    await service.httpRequest({})
    expect(requests[1]).toEqual({ url: 'https://api.example.com/users', method: 'GET' })
  })

  it('写请求：{ url, method, data } 原样进 transport；无 data 不携带 data 键', async () => {
    const { service, requests } = setup()
    await service.httpRequest({ url: 'https://api.example.com/users/1', method: 'PUT', data: { name: 'A' } })
    await service.httpRequest({ url: 'https://api.example.com/users/1', method: 'DELETE' })
    expect(requests[0]).toEqual({ url: 'https://api.example.com/users/1', method: 'PUT', data: { name: 'A' } })
    expect(requests[1]).toEqual({ url: 'https://api.example.com/users/1', method: 'DELETE' })
  })
})

describe('defineCrudService — 错误三通道收敛', () => {
  it('transport 抛普通 Error → kind transport；onError 一次；仍 reject', async () => {
    const raw = new Error('网络断开')
    const { service, errors } = setup({ transport: async () => { throw raw } })
    await expect(service.httpRequest({ url: '/api/x', formParams: {} })).rejects.toMatchObject({
      name: 'CrudServiceError',
      kind: 'transport',
      message: '网络断开',
    })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toBeInstanceOf(CrudServiceError)
    expect(errors[0].kind).toBe('transport')
    expect(errors[0].raw).toBe(raw)
  })

  it('transport 抛带 status / response.status 的错误 → kind http + status', async () => {
    const e1 = Object.assign(new Error('Unauthorized'), { status: 401 })
    const { service: s1, errors: errs1 } = setup({ transport: async () => { throw e1 } })
    await expect(s1.httpRequest({ url: '/api/x' })).rejects.toMatchObject({ kind: 'http', status: 401 })
    expect(errs1[0].status).toBe(401)

    const e2 = Object.assign(new Error('Bad Gateway'), { response: { status: 502 } })
    const { service: s2, errors: errs2 } = setup({ transport: async () => { throw e2 } })
    await expect(s2.httpRequest({ url: '/api/x' })).rejects.toMatchObject({ kind: 'http', status: 502 })
    expect(errs2[0].status).toBe(502)
  })

  it('业务信封 code 非成功码 / success:false → kind business + code + message；onError 一次', async () => {
    const { service, errors } = setup({
      transport: async () => ({ code: 40001, message: '库存不足', data: null }),
    })
    await expect(service.httpRequest({ url: '/api/orders/1/approve', method: 'POST', data: {} })).rejects.toMatchObject({
      kind: 'business',
      code: 40001,
      message: '库存不足',
    })
    expect(errors).toHaveLength(1)
    expect(errors[0].kind).toBe('business')

    const { service: s2, errors: errs2 } = setup({
      transport: async () => ({ success: false, msg: '无权限' }),
    })
    await expect(s2.httpRequest({ url: '/api/x', method: 'DELETE' })).rejects.toMatchObject({
      kind: 'business',
      message: '无权限',
    })
    expect(errs2).toHaveLength(1)
  })

  it('成功响应（code:0 / code:200 / success:true / 纯列表信封）原样返回，不触发 onError', async () => {
    const { service, errors } = setup({
      transport: async () => ({ code: 0, data: { id: 1 } }),
    })
    await expect(service.httpRequest({ url: '/api/x', method: 'POST', data: {} })).resolves.toEqual({
      code: 0,
      data: { id: 1 },
    })
    expect(errors).toHaveLength(0)
    // 纯列表信封（无 code）也不误报
    const { service: s2, errors: errs2 } = setup()
    await expect(s2.httpRequest({ url: '/api/x', formParams: {} })).resolves.toMatchObject({ rows: expect.any(Array) })
    expect(errs2).toHaveLength(0)
  })

  it('onError 自身抛错不掩盖原错误', async () => {
    const { service } = setup({
      transport: async () => { throw new Error('boom') },
      onError: () => { throw new Error('onError 自己也炸了') },
    })
    await expect(service.httpRequest({ url: '/api/x' })).rejects.toMatchObject({ kind: 'transport', message: 'boom' })
  })

  it('fetch 形状的 4xx/5xx 响应（ok:false,status）归入 http 通道', async () => {
    const { service, errors } = setup({
      transport: async () => ({ ok: false, status: 503, statusText: 'Service Unavailable' }),
    })
    await expect(service.httpRequest({ url: '/api/x' })).rejects.toMatchObject({
      kind: 'http',
      status: 503,
      message: 'Service Unavailable',
    })
    expect(errors).toHaveLength(1)
  })
})

describe('defineCrudService — urlOf / requestSpec（为 actionsDetail 与 IR data.write 铺路）', () => {
  it('urlOf：:rowkey 从 row 取值并 URL 编码；custom 动作走 endpoints', () => {
    const { service } = setup({ endpoints: { approve: '/users/:id/approve' } })
    expect(service.urlOf('list')).toBe('https://api.example.com/users')
    expect(service.urlOf('create')).toBe('https://api.example.com/users')
    expect(service.urlOf('edit', { id: 7 })).toBe('https://api.example.com/users/7')
    expect(service.urlOf('delete', { id: 'a b' })).toBe('https://api.example.com/users/a%20b')
    expect(service.urlOf('approve', { id: 7 })).toBe('https://api.example.com/users/7/approve')
    expect(() => service.urlOf('edit', {})).toThrow(/参数 ":id" 无法从 row 解析/)
    expect(() => service.urlOf('unknown', { id: 1 })).toThrow(/未知动作 "unknown"/)
  })

  it('requestSpec：add/edit/delete/list 与自定义动作（可覆盖 onSuccess/body/method）', () => {
    const { service } = setup({ endpoints: { approve: '/users/:id/approve' } })
    expect(service.requestSpec('list')).toEqual({ method: 'GET', url: 'https://api.example.com/users' })
    expect(service.requestSpec('add')).toEqual({
      method: 'POST',
      url: 'https://api.example.com/users',
      body: 'form',
      onSuccess: 'refresh',
    })
    expect(service.requestSpec('edit')).toEqual({
      method: 'PUT',
      url: 'https://api.example.com/users/:id',
      body: 'form',
      onSuccess: 'refresh',
    })
    expect(service.requestSpec('delete')).toEqual({
      method: 'DELETE',
      url: 'https://api.example.com/users/:id',
      onSuccess: 'refresh',
    })
    expect(service.requestSpec('approve', { onSuccess: 'reload' })).toEqual({
      method: 'POST',
      url: 'https://api.example.com/users/:id/approve',
      body: 'form',
      onSuccess: 'reload',
    })
    expect(() => service.requestSpec('unknown')).toThrow(/未知动作 "unknown"/)
  })
})

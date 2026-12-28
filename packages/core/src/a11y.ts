/**
 * 表单错误的 **aria 关联**（WP-C4 / D29）。
 *
 * ## 缺陷（实测，不是推断）
 *
 * 真实浏览器里校验失败后：
 *
 *   input:  { ariaDescribedby: null, ariaInvalid: null }
 *   错误元素: [ { id: '', role: null, txt: '请输入姓名' } ]
 *
 * 也就是说：读屏用户听到「姓名，编辑框」，**永远听不到错误文案** —— 视觉用户看到红字，
 * 键盘/读屏用户毫无感知。Element Plus / Ant Design Vue 都**不会**替我们建立这条关联
 * （EP 只给 `.el-form-item` 加 `is-error` 类，错误 div 没有 id、控件没有 aria-describedby）。
 *
 * 对照：`aria-sort` 曾被我误判为缺陷 —— 实测 EP/ADV 排序后都会正确设置
 * `aria-sort="ascending"`，是我第一次点错了元素（点 `th` 而不是排序小三角）导致读数错误。
 * 记在这里是因为它说明：**a11y 的结论必须取自真实浏览器的 DOM**。
 *
 * ## 为什么是「DOM 后处理」而不是模板属性
 *
 * 错误文案与 `is-error` 状态由 UI 库**内部**渲染（`el-form-item` / `a-form-item`），
 * 我们既不能给那个 div 加 id，也不能把自己的 `aria-describedby` 绑到它上面。
 * 唯一可行的位置是「校验状态变化后，把 DOM 上已有的错误节点与控件的 aria 关联起来」。
 *
 * 本模块**不依赖任何框架**（纯 DOM），由三端在 `validate` 之后 / 错误状态变化时调用。
 * 每端的差异只体现在选择器参数上。
 */

/**
 * 断言「当前必须在客户端」——用于只能在浏览器里工作的 API（D10，SSR）。
 *
 * ## 为什么需要
 *
 * `useDialog()` 是**命令式**弹窗：它要 `document.createElement` 造容器、
 * `document.body` 挂载、`appendTo` 解析选择器 —— 服务端（SSR）跑这些只会得到
 * `document is not defined` / `Cannot read properties of undefined` 这类裸引用错误。
 * 堆栈指不到本库的 API 名，用户很难判断「是我在 setup 里调了它」还是「库坏了」。
 *
 * 这里统一抛一条**可操作**的错误：说明是哪个 API、为什么、以及正确做法
 * （放到 `onMounted` / 事件回调里）。
 *
 * 判据用 `typeof document === 'undefined'` 而不是 `typeof window`：
 * 有些非浏览器环境（如 jsdom 之外的自定义运行时）可能给了 window 却没有 document，
 * 而本库要的正是 document。
 *
 * @param apiName 调用的 API 名（如 `useDialog`）
 * @param hint 额外提示（可选）
 */
export function assertClientSide(apiName: string, hint?: string): void {
  if (typeof document !== 'undefined') return
  throw new Error(
    `[@es-plus] \`${apiName}()\` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。\n` +
      '  · 把它放进 `onMounted()`、生命周期钩子之外的用户事件（click 等），或者只在客户端组件里调用；\n' +
      '  · 声明式 EsForm / EsTable 通常可在 SSR 渲染（取决于 UI 库自身 SSR 支持），但**弹窗是客户端能力**；\n' +
      (hint ? `  · ${hint}` : '  · 若只想在 SSR 期跳过，用 `import.meta.env.SSR` / `process.server` 判断。'),
  )
}

/** 每端的选择器差异（由渲染器传入）。 */
export interface FormA11ySelectors {
  /** 表单项：`.el-form-item` / `.ant-form-item` */
  itemSelector: string
  /** 错误文案节点：`.el-form-item__error` / `.ant-form-item-explain-error` */
  errorSelector: string
  /**
   * 「该表单项处于错误态」的类名（UI 库对整项打标记）：
   * EP → `is-error`；ADV → `ant-form-item-has-error`。
   */
  errorClassName: string
  /** 生成的错误节点 id 前缀（同页多个表单也不会撞）。 */
  idPrefix?: string
}

/** 可接收 aria 关联的控件选择器（覆盖三端常见的输入控件与自定义控件容器）。 */
const CONTROL_SELECTOR = [
  'input',
  'textarea',
  'select',
  '[contenteditable="true"]',
  // antdv 的 Select / DatePicker 内部有 input；EP 的 Select 同理。这两个兜底容器
  // 在「没有原生 input」的自定义控件上仍有意义（例如纯展示型 combo）。
  '.ant-select-selector',
  '.el-select__wrapper',
].join(',')

/** 本模块写过的属性前缀，便于精确回收、不碰宿主自己设置的 aria。 */
const OWN_ATTR = 'data-es-a11y'

/**
 * 全局自增序号：生成的 id 必须在**整个页面**内唯一。
 *
 * 踩过的坑：最初用「每次调用的局部 seq + Date.now()」，而一次校验会触发多次
 * `syncA11y`（暴露方法 + MutationObserver），每次局部 seq 都从 0 开始 ——
 * 两个错误节点因此拿到**同一个 id**（`es-form-err-xxx-0`），
 * `aria-describedby` 就指向了第一条错误文案，第二条读屏时被跳过。
 */
let idSeq = 0

/**
 * 给「错误态表单项」建立 aria 关联；对已恢复的表单项**精确回收**。
 *
 * 幂等：可反复调用（每次 `validate` 后、或错误状态变化后）。
 *
 * @param root 表单根节点（调用方传 `$el`）
 * @param selectors 本端选择器
 * @returns 本次处理中「处于错误态」的表单项数量（便于测试与排查）
 */
export function wireFormItemA11y(root: ParentNode | null | undefined, selectors: FormA11ySelectors): number {
  if (!root || typeof (root as Element).querySelectorAll !== 'function') return 0
  const { itemSelector, errorSelector, errorClassName, idPrefix = 'es-a11y-err' } = selectors

  let errorCount = 0

  for (const item of Array.from((root as Element).querySelectorAll<HTMLElement>(itemSelector))) {
    const errorEl = item.querySelector<HTMLElement>(errorSelector)
    const control = item.querySelector<HTMLElement>(CONTROL_SELECTOR)
    // 「错误态」的判据取 UI 库自己的标记（比「有没有错误节点」稳：动画/过渡期间节点可能已移除）
    const isError = !!errorEl || item.classList.contains(errorClassName)

    if (isError) errorCount++

    if (!control) continue

    if (isError && errorEl) {
      // ① 错误节点需要 id 才能被 aria-describedby 指向
      if (!errorEl.id) {
        errorEl.id = `${idPrefix}-${++idSeq}`
      }
      // ② 控件标记为 invalid，并把错误节点加进 describedby（保留宿主已有的值）
      control.setAttribute('aria-invalid', 'true')
      const prev = control.getAttribute('aria-describedby') || ''
      const ids = prev.split(/\s+/).filter(Boolean)
      if (!ids.includes(errorEl.id)) ids.push(errorEl.id)
      control.setAttribute('aria-describedby', ids.join(' '))
      control.setAttribute(OWN_ATTR, errorEl.id)
    } else if (control.getAttribute(OWN_ATTR)) {
      // ③ 已恢复：只回收**我们**加的部分，宿主的 describedby 原样保留
      const own = control.getAttribute(OWN_ATTR) as string
      const rest = (control.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((v) => v && v !== own)
      if (rest.length) control.setAttribute('aria-describedby', rest.join(' '))
      else control.removeAttribute('aria-describedby')
      control.removeAttribute('aria-invalid')
      control.removeAttribute(OWN_ATTR)
    }
  }

  return errorCount
}

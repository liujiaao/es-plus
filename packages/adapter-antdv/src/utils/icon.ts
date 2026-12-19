/**
 * Ant Design Vue 图标适配
 *
 * Element Plus 使用组件式图标（<Plus />），ADV 也使用组件式图标（@ant-design/icons-vue）。
 * 两者都是组件式，但图标名称不同。此模块提供 EP 图标名 → ADV 图标组件的映射。
 */
import { defineAsyncComponent, h } from 'vue'
import type { Component, VNode } from 'vue'
import { ANTD_ICON_NAMES, DEFAULT_ANTD_ICONS } from './antdv-icons.generated'

/**
 * 图标解析（P1-7）：
 *   - 默认只同步注册「仓库真实用到的 ADV 图标 + ICON_NAME_MAP 映射值」，
 *     首屏不再为 700+ 个图标买单（旧 `import * as Icons` 实测 1,114KB raw / 181.4KB gz）。
 *   - 合法但未注册的 ADV 图标名 → 惰性 `import('@ant-design/icons-vue')` 兜底（异步 chunk），
 *     保持「任意 ADV 图标名」契约；真正未知的名字仍返回 null / undefined。
 *   - 用户可 `registerAntdIcons({ SomeIcon })` 把图标放进同步注册表（首屏零异步）。
 */
const iconRegistry: Record<string, Component> = { ...DEFAULT_ANTD_ICONS }
const lazyIcons = new Map<string, Component>()

/** 运行时注册 ADV 图标组件（键为 ADV 导出名，如 `UserOutlined`）；可多次调用。 */
export function registerAntdIcons(icons: Record<string, Component>): void {
  Object.assign(iconRegistry, icons)
}

function resolveIconComponent(name: string): Component | undefined {
  const registered = iconRegistry[name]
  if (registered) return registered
  if (!ANTD_ICON_NAMES.has(name)) return undefined
  let lazy = lazyIcons.get(name)
  if (!lazy) {
    lazy = defineAsyncComponent(async () => {
      const mod = (await import('@ant-design/icons-vue')) as unknown as Record<string, Component>
      return mod[name] ?? { render: () => null }
    })
    lazyIcons.set(name, lazy)
  }
  return lazy
}

function resolveIcon(iconName: string): Component | undefined {
  const advName = ICON_NAME_MAP[iconName]
  if (advName) {
    const mapped = resolveIconComponent(advName)
    if (mapped) return mapped
  }
  return resolveIconComponent(iconName) ?? resolveIconComponent(`${iconName}Outlined`)
}

/**
 * EP 图标名 → ADV 图标名 映射表
 */
const ICON_NAME_MAP: Record<string, string> = {
  // 方向类
  ArrowDown: 'DownOutlined',
  ArrowUp: 'UpOutlined',
  ArrowLeft: 'LeftOutlined',
  ArrowRight: 'RightOutlined',
  CaretTop: 'CaretUpOutlined',
  CaretBottom: 'CaretDownOutlined',
  // 操作类
  Plus: 'PlusOutlined',
  Close: 'CloseOutlined',
  Check: 'CheckOutlined',
  Search: 'SearchOutlined',
  Edit: 'EditOutlined',
  Delete: 'DeleteOutlined',
  View: 'EyeOutlined',
  Refresh: 'ReloadOutlined',
  // EP 的「重置」按钮用左右向的 RefreshLeft/RefreshRight，ADV 对应撤销/重做
  RefreshLeft: 'UndoOutlined',
  RefreshRight: 'RedoOutlined',
  Tools: 'ToolOutlined',
  Setting: 'SettingOutlined',
  // 导航类
  Home: 'HomeOutlined',
  Back: 'ArrowLeftOutlined',
  // 文件/数据类
  Download: 'DownloadOutlined',
  Upload: 'UploadOutlined',
  CopyDocument: 'CopyOutlined',
  Document: 'FileOutlined',
  Folder: 'FolderOutlined',
  Files: 'FileTextOutlined',
  Picture: 'PictureOutlined',
  VideoCamera: 'VideoCameraOutlined',
  // 状态类
  FullScreen: 'FullscreenOutlined',
  Loading: 'LoadingOutlined',
  Warning: 'WarningOutlined',
  Info: 'InfoCircleOutlined',
  WarningFilled: 'WarningFilled',
  CircleCheckFilled: 'CheckCircleFilled',
  CircleCloseFilled: 'CloseCircleFilled',
  // 用户类
  User: 'UserOutlined',
  UserFilled: 'UserOutlined',
  // 其他常用
  Menu: 'MenuOutlined',
  Expand: 'ExpandOutlined',
  Fold: 'CompressOutlined',
  Filter: 'FilterOutlined',
  Printer: 'PrinterOutlined',
  Share: 'ShareAltOutlined',
  Link: 'LinkOutlined',
  Unlink: 'DisconnectOutlined',
  Lock: 'LockOutlined',
  Unlock: 'UnlockOutlined',
  Bell: 'BellOutlined',
  Message: 'MessageOutlined',
  ChatDotSquare: 'MessageOutlined',
  Calendar: 'CalendarOutlined',
  Clock: 'ClockCircleOutlined',
  Location: 'EnvironmentOutlined',
  Phone: 'PhoneOutlined',
  MessageFilled: 'MessageFilled',
  Star: 'StarOutlined',
  StarFilled: 'StarFilled',
}

/**
 * 根据 EP 图标名获取 ADV 图标 VNode
 * @param iconName EP 图标名（PascalCase，如 'ArrowDown', 'Plus'）
 * @param size 图标大小
 * @returns VNode 或 null
 */
export function getAdvIcon(iconName: string, size: number = 14): VNode | null {
  if (!iconName) return null
  const icon = resolveIcon(iconName)
  if (!icon) return null
  return h(icon, { style: { fontSize: `${size}px` } })
}

/**
 * 获取 ADV 图标组件类（用于模板 `:is`）
 * @param iconName EP 图标名或 ADV 图标名
 * @returns 组件构造函数、异步组件包装或 undefined
 */
export function getAdvIconComponent(iconName: string): Component | undefined {
  if (!iconName) return undefined
  return resolveIcon(iconName)
}

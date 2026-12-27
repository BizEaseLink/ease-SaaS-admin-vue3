import { onBeforeUnmount, onMounted } from 'vue'

/** 仅当焦点位于真正可编辑文本控件（或 contenteditable）时，才让浏览器原生处理快捷键 */
function isTextEditingTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null
  if (!target) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return !target.readOnly && !target.disabled
  if (target instanceof HTMLInputElement) {
    if (target.readOnly || target.disabled) return false
    return ['text', 'search', 'url', 'tel', 'email', 'password', 'number'].includes(target.type)
  }
  return false
}

/** 画布交互时主动移开旧焦点，避免下拉框/输入框残留焦点拦截 Ctrl/Cmd+C 等快捷键 */
export function blurActiveFormControl() {
  const active = document.activeElement as HTMLElement | null
  if (active && active !== document.body && active !== document.documentElement) {
    active.blur()
  }
}

/** 画布元素删除快捷键（Delete / Backspace），输入框聚焦或弹层打开时不响应 */
export function useDeleteShortcut(options: {
  enabled: () => boolean
  hasSelection: () => boolean
  isDialogOpen: () => boolean
  onDelete: () => void
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return
    if (!options.enabled() || !options.hasSelection() || options.isDialogOpen()) return
    if (isTextEditingTarget(event)) return
    event.preventDefault()
    options.onDelete()
  }
  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
}

/** 撤销 / 重做快捷键（Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z、Ctrl+Y） */
export function useUndoRedoShortcuts(options: {
  enabled: () => boolean
  isDialogOpen: () => boolean
  onUndo: () => void
  onRedo: () => void
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (!options.enabled() || options.isDialogOpen()) return
    if (isTextEditingTarget(event)) return
    if (!(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault()
      options.onUndo()
    } else if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault()
      options.onRedo()
    }
  }
  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
}

/** 常用编辑快捷键：Ctrl+S 保存、Ctrl+C/V 复制粘贴元素、Ctrl+A 全选；仅实际处理时才阻止默认行为 */
export function useDesignerActionShortcuts(options: {
  enabled: () => boolean
  isDialogOpen: () => boolean
  onSave: () => void
  onCopy: () => boolean
  onPaste: () => boolean
  onSelectAll: () => void
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (!options.enabled() || options.isDialogOpen()) return
    if (isTextEditingTarget(event)) return
    if (!(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 's') {
      event.preventDefault()
      options.onSave()
    } else if (key === 'c') {
      if (options.onCopy()) event.preventDefault()
    } else if (key === 'v') {
      if (options.onPaste()) event.preventDefault()
    } else if (key === 'a') {
      event.preventDefault()
      options.onSelectAll()
    }
  }
  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
}

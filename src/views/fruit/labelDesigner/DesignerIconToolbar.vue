<!--
  标签设计器图标工具栏：只放常用操作，纯图标 + 悬停提示（tooltip），
  与顶部一级菜单里的同名功能互为快捷入口（PS 式菜单 + 工具栏双入口）。
-->
<template>
  <div class="designer-icon-toolbar">
    <el-tooltip v-for="btn in buttons" :key="btn.command" :content="btn.title" placement="bottom" :show-after="250">
      <el-button
        text
        :class="['tool-btn', { 'tool-btn-danger': btn.danger }]"
        :disabled="isDisabled(btn)"
        @click="emit(btn.command)"
      >
        <Icon :icon="btn.icon" />
      </el-button>
    </el-tooltip>

    <el-divider direction="vertical" />

    <el-tooltip :content="`画布尺寸：${width}×${height}mm`" placement="bottom" :show-after="250">
      <el-dropdown trigger="click" :disabled="disabled" @command="(p: string) => emit('set-size', p)">
        <button class="tool-btn tool-dropdown" type="button" :disabled="disabled">
          <Icon icon="mdi:shape-outline" />
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item
              v-for="p in LABEL_SIZE_PRESETS"
              :key="p.label"
              :command="p.width ? `${p.width}x${p.height}` : 'custom'"
            >
              <Icon v-if="sizePreset === (p.width ? `${p.width}x${p.height}` : 'custom')" icon="mdi:check" class="mr-4px" />
              {{ p.label }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </el-tooltip>

    <el-tooltip :content="`缩放：${Math.round(zoom * 100)}%`" placement="bottom" :show-after="250">
      <el-dropdown trigger="click" @command="(z: number) => emit('set-zoom', z)">
        <button class="tool-btn tool-dropdown" type="button">
          <Icon icon="mdi:magnify" />
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="z in [0.75, 1, 1.25, 1.5]" :key="z" :command="z">
              <Icon v-if="zoom === z" icon="mdi:check" class="mr-4px" />
              {{ Math.round(z * 100) }}%
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </el-tooltip>

    <el-tooltip content="预览并打印（必须先预览）" placement="bottom" :show-after="250">
      <el-button text class="tool-btn" @click="emit('preview')">
        <Icon icon="mdi:eye-outline" />
      </el-button>
    </el-tooltip>

    <div class="toolbar-status">
      <span>{{ width }}×{{ height }}mm</span>
      <span class="status-sep">·</span>
      <span>{{ Math.round(zoom * 100) }}%</span>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { LABEL_SIZE_PRESETS } from '@/api/fruit/labelTemplate'

defineOptions({ name: 'DesignerIconToolbar' })

type ToolCommand =
  | 'new' | 'save' | 'copy-template' | 'undo' | 'redo'
  | 'copy-elements' | 'paste-elements' | 'select-all' | 'delete-selected'

interface ToolButton {
  command: ToolCommand
  title: string
  icon: string
  danger?: boolean
  requiresTemplate?: boolean
  requiresSelection?: boolean
  disabledWhenHistory?: boolean
}

const props = defineProps<{
  disabled: boolean
  hasTemplate: boolean
  hasSelection: boolean
  canUndo: boolean
  canRedo: boolean
  canPaste: boolean
  width: number
  height: number
  zoom: number
  sizePreset: string
}>()

const emit = defineEmits<{
  (e: ToolCommand): void
  (e: 'set-size', preset: string): void
  (e: 'set-zoom', zoom: number): void
}>()

const buttons: ToolButton[] = [
  { command: 'new', title: '新建空白模板', icon: 'mdi:file-plus-outline' },
  { command: 'save', title: '保存为新版本 (Ctrl+S)', icon: 'mdi:content-save-check' },
  { command: 'copy-template', title: '复制模板', icon: 'mdi:content-copy', requiresTemplate: true },
  { command: 'undo', title: '上一步 / 撤销 (Ctrl+Z)', icon: 'mdi:undo-variant', disabledWhenHistory: true },
  { command: 'redo', title: '下一步 / 重做 (Ctrl+Shift+Z)', icon: 'mdi:redo-variant', disabledWhenHistory: true },
  { command: 'copy-elements', title: '复制选中元素 (Ctrl+C)', icon: 'mdi:content-duplicate', requiresSelection: true, disabledWhenHistory: true },
  { command: 'paste-elements', title: '粘贴元素 (Ctrl+V)', icon: 'mdi:content-paste', disabledWhenHistory: true },
  { command: 'select-all', title: '全选元素 (Ctrl+A)', icon: 'mdi:select-all' },
  { command: 'delete-selected', title: '删除选中元素 (Delete)', icon: 'mdi:trash-can-outline', danger: true, requiresSelection: true, disabledWhenHistory: true }
]

function isDisabled(btn: ToolButton): boolean {
  if (btn.requiresTemplate && !props.hasTemplate) return true
  if (btn.requiresSelection && !props.hasSelection) return true
  if (btn.disabledWhenHistory && props.disabled) return true
  if (btn.command === 'undo' && !props.canUndo) return true
  if (btn.command === 'redo' && !props.canRedo) return true
  if (btn.command === 'paste-elements' && !props.canPaste) return true
  return false
}
</script>

<style scoped>
.designer-icon-toolbar { display: flex; align-items: center; gap: 2px; height: 38px; padding: 0 10px; background: var(--el-fill-color-lighter); }
.tool-btn { width: 30px; height: 30px !important; padding: 0 !important; display: inline-flex; align-items: center; justify-content: center; font-size: 17px; color: var(--el-text-color-regular); border: none; border-radius: 4px; }
.tool-btn:hover:not(:disabled) { background: var(--el-fill-color); color: var(--el-color-primary); }
.tool-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.tool-btn-danger:hover:not(:disabled) { color: var(--el-color-danger); }
.tool-dropdown { background: transparent; cursor: pointer; }
.toolbar-status { margin-left: auto; display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--el-text-color-secondary); }
.status-sep { color: var(--el-text-color-placeholder); }
</style>

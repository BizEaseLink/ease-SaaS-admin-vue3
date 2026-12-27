<!--
  标签设计器顶部一级菜单（PS 式两级结构：一级菜单 → 二级下拉项，无三级级联）
  仅保留常用入口，不常用操作收在菜单内；工具栏保留常用图标（带悬停提示）。
-->
<template>
  <div class="designer-menu-bar">
    <div class="menu-brand">
      <Icon icon="mdi:fruit-cherries" />
      <span>标签设计器</span>
    </div>

    <el-dropdown
      v-for="menu in menus"
      :key="menu.key"
      trigger="click"
      @command="onCommand"
    >
      <span class="menu-trigger" :class="{ 'menu-trigger-active': activeMenu === menu.key }" @mouseenter="activeMenu = menu.key" @mouseleave="activeMenu = ''">
        {{ menu.label }}
      </span>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item
            v-for="item in menu.items"
            :key="item.command"
            :command="item.command"
            :disabled="isDisabled(item)"
            :divided="item.divided"
          >
            <span class="menu-item-content">
              <Icon v-if="item.icon" :icon="item.icon" class="menu-item-icon" />
              <span>{{ item.label }}</span>
              <kbd v-if="item.shortcut" class="menu-item-kbd">{{ item.shortcut }}</kbd>
            </span>
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <div class="menu-context">
      <span class="context-label">单据类型</span>
      <el-select
        :model-value="bizType"
        placeholder="先选择单据类型"
        size="small"
        style="width: 150px"
        @change="(v: string) => emit('biz-type', v)"
      >
        <el-option v-for="t in LABEL_BIZ_TYPES" :key="t.bizType" :label="t.label" :value="t.bizType" />
      </el-select>
      <span class="context-label">模板</span>
      <el-select
        :model-value="currentTemplateId"
        placeholder="选择模板（可新建）"
        size="small"
        clearable
        filterable
        style="width: 230px"
        @change="(v: number | undefined) => emit('select-template', v)"
      >
        <el-option
          v-for="t in templates"
          :key="t.id"
          :label="`${t.templateName} (${t.templateCode}) v${t.currentVersion}${t.bizType ? '' : ' · 通用'}`"
          :value="t.id"
        />
      </el-select>
      <el-tag v-if="isDirty" type="warning" size="small" effect="dark">
        <Icon icon="mdi:circle-edit-outline" /> 未保存
      </el-tag>
      <el-tag v-else-if="currentTemplate" size="small" effect="plain">
        {{ currentTemplate.status === 'ENABLED' ? '启用' : '停用' }}
      </el-tag>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import { LABEL_SIZE_PRESETS } from '@/api/fruit/labelTemplate'
import { LABEL_BIZ_TYPES } from './labelBizFields'

defineOptions({ name: 'DesignerMenuBar' })

interface MenuItem {
  command: string
  label: string
  icon?: string
  shortcut?: string
  divided?: boolean
  requiresTemplate?: boolean
  requiresSelection?: boolean
  requiresHistory?: boolean
  disabledWhenHistory?: boolean
}

interface MenuGroup {
  key: string
  label: string
  items: MenuItem[]
}

const props = defineProps<{
  bizType: string
  currentTemplateId?: number
  currentTemplate?: { status: string }
  templates: any[]
  isDirty: boolean
  isReadOnly: boolean
  hasSelection: boolean
  canUndo: boolean
  canRedo: boolean
  hasClipboard: boolean
  canPaste: boolean
}>()

const emit = defineEmits<{
  (e: 'new'): void
  (e: 'save'): void
  (e: 'copy-template'): void
  (e: 'toggle-status'): void
  (e: 'delete-template'): void
  (e: 'close'): void
  (e: 'undo'): void
  (e: 'redo'): void
  (e: 'copy-elements'): void
  (e: 'paste-elements'): void
  (e: 'select-all'): void
  (e: 'delete-selected'): void
  (e: 'preview'): void
  (e: 'set-size', preset: string): void
  (e: 'set-zoom', zoom: number): void
  (e: 'biz-type', bizType: string): void
  (e: 'select-template', id?: number): void
  (e: 'back-current'): void
  (e: 'shortcuts'): void
}>()

const activeMenu = ref('')

const menus: MenuGroup[] = [
  {
    key: 'file',
    label: '文件',
    items: [
      { command: 'file:new', label: '新建空白模板', icon: 'mdi:file-plus-outline' },
      { command: 'file:save', label: '保存为新版本', icon: 'mdi:content-save-check', shortcut: 'Ctrl+S' },
      { command: 'file:copy-template', label: '复制模板', icon: 'mdi:content-copy', requiresTemplate: true, divided: true },
      { command: 'file:toggle-status', label: '启用 / 停用模板', icon: 'mdi:toggle-switch-outline', requiresTemplate: true },
      { command: 'file:delete-template', label: '删除模板', icon: 'mdi:trash-can-outline', requiresTemplate: true, divided: true },
      { command: 'file:close', label: '关闭返回', icon: 'mdi:close-circle-outline' }
    ]
  },
  {
    key: 'edit',
    label: '编辑',
    items: [
      { command: 'edit:undo', label: '上一步（撤销）', icon: 'mdi:undo-variant', shortcut: 'Ctrl+Z', disabledWhenHistory: true },
      { command: 'edit:redo', label: '下一步（重做）', icon: 'mdi:redo-variant', shortcut: 'Ctrl+Shift+Z', disabledWhenHistory: true },
      { command: 'edit:copy-elements', label: '复制选中元素', icon: 'mdi:content-copy', shortcut: 'Ctrl+C', requiresSelection: true, disabledWhenHistory: true, divided: true },
      { command: 'edit:paste-elements', label: '粘贴元素', icon: 'mdi:content-paste', shortcut: 'Ctrl+V', disabledWhenHistory: true },
      { command: 'edit:select-all', label: '全选元素', icon: 'mdi:select-all', shortcut: 'Ctrl+A' },
      { command: 'edit:delete-selected', label: '删除选中元素', icon: 'mdi:trash-can-outline', shortcut: 'Delete', requiresSelection: true, disabledWhenHistory: true, divided: true }
    ]
  },
  {
    key: 'view',
    label: '视图',
    items: [
      ...LABEL_SIZE_PRESETS.map((p, i) => ({
        command: `size:${p.width ? `${p.width}x${p.height}` : 'custom'}`,
        label: `画布尺寸 · ${p.label}`,
        icon: 'mdi:shape-outline',
        disabledWhenHistory: true,
        divided: i === 0
      })),
      ...[0.75, 1, 1.25, 1.5].map((z, i) => ({
        command: `zoom:${z}`,
        label: `缩放 · ${Math.round(z * 100)}%`,
        icon: 'mdi:magnify',
        divided: i === 0
      })),
      { command: 'view:preview', label: '预览并打印', icon: 'mdi:eye-outline', divided: true }
    ]
  },
  {
    key: 'template',
    label: '模板',
    items: [
      ...LABEL_BIZ_TYPES.map((t, i) => ({
        command: `biz:${t.bizType}`,
        label: `单据类型 · ${t.label}`,
        icon: 'mdi:file-document-outline',
        divided: i === 0
      })),
      { command: 'template:back-current', label: '返回当前版本', icon: 'mdi:history', requiresHistory: true, divided: true }
    ]
  },
  {
    key: 'help',
    label: '帮助',
    items: [
      { command: 'help:shortcuts', label: '快捷键说明', icon: 'mdi:keyboard-variant' }
    ]
  }
]

function isDisabled(item: MenuItem): boolean {
  if (item.requiresTemplate && !props.currentTemplateId) return true
  if (item.requiresSelection && !props.hasSelection) return true
  if (item.requiresHistory && !props.isReadOnly) return true
  if (item.disabledWhenHistory && props.isReadOnly) return true
  if (item.command === 'edit:undo' && !props.canUndo) return true
  if (item.command === 'edit:redo' && !props.canRedo) return true
  if (item.command === 'edit:paste-elements' && !props.canPaste) return true
  return false
}

function onCommand(command: string) {
  if (command === 'file:new') emit('new')
  else if (command === 'file:save') emit('save')
  else if (command === 'file:copy-template') emit('copy-template')
  else if (command === 'file:toggle-status') emit('toggle-status')
  else if (command === 'file:delete-template') emit('delete-template')
  else if (command === 'file:close') emit('close')
  else if (command === 'edit:undo') emit('undo')
  else if (command === 'edit:redo') emit('redo')
  else if (command === 'edit:copy-elements') emit('copy-elements')
  else if (command === 'edit:paste-elements') emit('paste-elements')
  else if (command === 'edit:select-all') emit('select-all')
  else if (command === 'edit:delete-selected') emit('delete-selected')
  else if (command === 'view:preview') emit('preview')
  else if (command === 'template:back-current') emit('back-current')
  else if (command === 'help:shortcuts') emit('shortcuts')
  else if (command.startsWith('size:')) emit('set-size', command.slice(5))
  else if (command.startsWith('zoom:')) emit('set-zoom', Number(command.slice(5)))
  else if (command.startsWith('biz:')) emit('biz-type', command.slice(4))
}
</script>

<style scoped>
.designer-menu-bar { display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 10px; border-bottom: 1px solid var(--el-border-color-lighter); background: var(--el-bg-color); }
.menu-brand { display: flex; align-items: center; gap: 5px; font-size: 13px; font-weight: 600; color: var(--el-text-color-primary); margin-right: 10px; white-space: nowrap; }
.menu-brand :deep(svg) { width: 17px; height: 17px; color: var(--el-color-primary); }
.menu-trigger { display: inline-flex; align-items: center; height: 30px; padding: 0 10px; font-size: 13px; color: var(--el-text-color-regular); border-radius: 4px; cursor: pointer; user-select: none; white-space: nowrap; }
.menu-trigger:hover, .menu-trigger-active { background: var(--el-fill-color-light); color: var(--el-color-primary); }
.menu-context { display: flex; align-items: center; gap: 6px; margin-left: auto; flex-wrap: nowrap; }
.context-label { font-size: 12px; color: var(--el-text-color-secondary); white-space: nowrap; }
.menu-item-content { display: inline-flex; align-items: center; gap: 8px; width: 100%; justify-content: space-between; }
.menu-item-content > span:nth-child(2) { flex: 1; }
.menu-item-icon { width: 15px; height: 15px; color: var(--el-text-color-secondary); }
.menu-item-kbd { font-size: 10px; padding: 1px 4px; border-radius: 3px; color: var(--el-text-color-secondary); background: var(--el-fill-color-light); border: 1px solid var(--el-border-color-lighter); }
</style>

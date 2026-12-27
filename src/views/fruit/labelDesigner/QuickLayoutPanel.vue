<!-- 左侧编辑器布局面板：快速布局 / 移动十字 / 旋转翻转 / 图层（图标 + 文字，直接操作不弹窗） -->
<template>
  <div class="quick-layout-panel">
    <div class="panel-title">快速布局（选中元素）</div>
    <div class="panel-grid">
      <el-button
        v-for="a in ALIGN_ACTIONS"
        :key="a.action"
        size="small"
        :disabled="disabled"
        :class="{ 'layout-btn-active': activeLayout === a.action, 'panel-span-2': a.action === 'center-both' }"
        :title="a.label"
        @click="emit('action', a.action)"
      >
        <Icon :icon="a.icon" :size="14" /><span>{{ a.shortLabel }}</span>
      </el-button>
      <el-button
        type="danger"
        plain
        size="small"
        class="panel-span-2"
        :disabled="disabled"
        :title="DELETE_SELECTED_META.label"
        @click="emit('delete')"
      >
        <Icon :icon="DELETE_SELECTED_META.icon" :size="14" /><span>{{ DELETE_SELECTED_META.shortLabel }}</span>
      </el-button>
    </div>

    <el-divider />
    <div class="panel-title">移动（0.5mm）</div>
    <div class="panel-cross">
      <span />
      <el-button size="small" :disabled="disabled" title="上移 0.5mm" @click="emit('action', 'move-up')">
        <Icon :icon="MOVE_ACTIONS[0].icon" :size="14" /><span>{{ MOVE_ACTIONS[0].shortLabel }}</span>
      </el-button>
      <span />
      <el-button size="small" :disabled="disabled" title="左移 0.5mm" @click="emit('action', 'move-left')">
        <Icon :icon="MOVE_ACTIONS[1].icon" :size="14" /><span>{{ MOVE_ACTIONS[1].shortLabel }}</span>
      </el-button>
      <el-button size="small" :disabled="!canSelectAll" title="全选" @click="emit('select-all')">
        <Icon :icon="SELECT_ALL_META.icon" :size="14" /><span>{{ SELECT_ALL_META.shortLabel }}</span>
      </el-button>
      <el-button size="small" :disabled="disabled" title="右移 0.5mm" @click="emit('action', 'move-right')">
        <Icon :icon="MOVE_ACTIONS[2].icon" :size="14" /><span>{{ MOVE_ACTIONS[2].shortLabel }}</span>
      </el-button>
      <span />
      <el-button size="small" :disabled="disabled" title="下移 0.5mm" @click="emit('action', 'move-down')">
        <Icon :icon="MOVE_ACTIONS[3].icon" :size="14" /><span>{{ MOVE_ACTIONS[3].shortLabel }}</span>
      </el-button>
      <span />
    </div>

    <el-divider />
    <div class="panel-title">旋转 / 翻转</div>
    <div class="panel-grid">
      <el-button
        v-for="t in TRANSFORM_ACTIONS"
        :key="t.action"
        size="small"
        :disabled="disabled"
        :title="t.label"
        @click="emit('transform', t.action)"
      >
        <Icon :icon="t.icon" :size="14" /><span>{{ t.shortLabel }}</span>
      </el-button>
    </div>

    <el-divider />
    <div class="panel-title">图层</div>
    <div class="panel-grid">
      <el-button
        v-for="l in LAYER_ACTIONS"
        :key="l.action"
        size="small"
        :disabled="disabled"
        :class="{ 'layout-btn-active': activeLayout === l.action }"
        :title="l.label"
        @click="emit('action', l.action)"
      >
        <Icon :icon="l.icon" :size="14" /><span>{{ l.shortLabel }}</span>
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ALIGN_ACTIONS,
  DELETE_SELECTED_META,
  LAYER_ACTIONS,
  MOVE_ACTIONS,
  SELECT_ALL_META,
  TRANSFORM_ACTIONS,
  type TransformAction
} from './labelDesignerIcons'
import type { LayoutAction } from './labelDesignerUtils'

defineOptions({ name: 'FruitLabelQuickLayoutPanel' })

defineProps<{
  disabled: boolean
  canSelectAll: boolean
  activeLayout: LayoutAction | null
}>()

const emit = defineEmits<{
  (e: 'action', action: LayoutAction): void
  (e: 'transform', action: TransformAction): void
  (e: 'select-all'): void
  (e: 'delete'): void
}>()
</script>

<style scoped>
.panel-title { font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-regular); }
.panel-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.panel-cross { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 6px; background: var(--el-fill-color-light); border-radius: 4px; }
.quick-layout-panel :deep(.el-button) { margin: 0 !important; padding: 5px 6px; display: inline-flex; align-items: center; justify-content: flex-start; gap: 4px; font-size: 12px; }
.panel-cross .el-button { justify-content: center; }
.panel-span-2 { grid-column: span 2; justify-content: center !important; }
.layout-btn-active { color: var(--el-color-primary) !important; border-color: var(--el-color-primary) !important; background: var(--el-color-primary-light-9) !important; }
</style>

// 标签设计器布局动作图标与文案
// 图标统一取自 Material Design Icons（@iconify/json 的 mdi 集合，7600+ 图标），
// 由 build/vite/offlineIcons.ts 在构建/dev 启动时扫描本文件字面量生成离线子集。
import type { AlignAction, LabelElementType, LayoutAction } from './labelDesignerUtils'

/** 元素类型按钮：图标取自 MDI 本地子集 */
export const ELEMENT_TYPES: { type: LabelElementType; label: string; icon: string }[] = [
  { type: 'TEXT', label: '文字', icon: 'mdi:form-textbox' },
  { type: 'FORM', label: '表单', icon: 'mdi:form-select' },
  { type: 'IMAGE', label: '图片', icon: 'mdi:image-outline' },
  { type: 'BARCODE', label: '条码', icon: 'mdi:barcode' },
  { type: 'QRCODE', label: '二维码', icon: 'mdi:qrcode' },
  { type: 'LINE', label: '直线', icon: 'mdi:vector-line' },
  { type: 'RECT', label: '矩形', icon: 'mdi:vector-square' },
  { type: 'ELLIPSE', label: '椭圆', icon: 'mdi:vector-circle' }
]

export interface LayoutActionMeta {
  action: LayoutAction
  label: string
  shortLabel: string
  icon: string
}

/** 9 种对齐：左侧快速布局与「布局」弹层共用 */
export const ALIGN_ACTIONS: (LayoutActionMeta & { action: AlignAction })[] = [
  { action: 'left', label: '左对齐', shortLabel: '左对齐', icon: 'mdi:align-horizontal-left' },
  { action: 'center-h', label: '水平居中', shortLabel: '水平居中', icon: 'mdi:align-horizontal-center' },
  { action: 'right', label: '右对齐', shortLabel: '右对齐', icon: 'mdi:align-horizontal-right' },
  { action: 'top', label: '顶对齐', shortLabel: '顶对齐', icon: 'mdi:align-vertical-top' },
  { action: 'center-v', label: '垂直居中', shortLabel: '垂直居中', icon: 'mdi:align-vertical-center' },
  { action: 'bottom', label: '底对齐', shortLabel: '底对齐', icon: 'mdi:align-vertical-bottom' },
  { action: 'distribute-h', label: '水平分布（需选 ≥3 个）', shortLabel: '水平分布', icon: 'mdi:align-horizontal-distribute' },
  { action: 'distribute-v', label: '垂直分布（需选 ≥3 个）', shortLabel: '垂直分布', icon: 'mdi:align-vertical-distribute' },
  { action: 'center-both', label: '水平垂直居中', shortLabel: '双向居中', icon: 'mdi:target' }
]

/** 微移十字 4 方向 */
export const MOVE_ACTIONS: LayoutActionMeta[] = [
  { action: 'move-up', label: '上移 0.5mm', shortLabel: '上移', icon: 'mdi:arrow-up' },
  { action: 'move-left', label: '左移 0.5mm', shortLabel: '左移', icon: 'mdi:arrow-left' },
  { action: 'move-right', label: '右移 0.5mm', shortLabel: '右移', icon: 'mdi:arrow-right' },
  { action: 'move-down', label: '下移 0.5mm', shortLabel: '下移', icon: 'mdi:arrow-down' }
]

export const SELECT_ALL_META = { label: '全选', shortLabel: '全选', icon: 'mdi:select-all' }

export const DELETE_SELECTED_META = {
  label: '删除选中元素',
  shortLabel: '删除选中',
  icon: 'mdi:trash-can-outline'
}

/** 旋转与翻转（与左侧布局面板一致） */
export type TransformAction = 'rotate-90' | 'rotate+90' | 'flipH' | 'flipV'
export const TRANSFORM_ACTIONS: { action: TransformAction; label: string; shortLabel: string; icon: string }[] = [
  { action: 'rotate-90', label: '逆时针旋转 90°', shortLabel: '左转90°', icon: 'mdi:rotate-left' },
  { action: 'rotate+90', label: '顺时针旋转 90°', shortLabel: '右转90°', icon: 'mdi:rotate-right' },
  { action: 'flipH', label: '水平翻转', shortLabel: '水平翻转', icon: 'mdi:flip-horizontal' },
  { action: 'flipV', label: '垂直翻转', shortLabel: '垂直翻转', icon: 'mdi:flip-vertical' }
]

/** 图层 4 种 */
export const LAYER_ACTIONS: LayoutActionMeta[] = [
  { action: 'bring-to-front', label: '置于顶层', shortLabel: '置于顶层', icon: 'mdi:arrange-bring-to-front' },
  { action: 'bring-forward', label: '上移一层', shortLabel: '上移一层', icon: 'mdi:arrange-bring-forward' },
  { action: 'send-backward', label: '下移一层', shortLabel: '下移一层', icon: 'mdi:arrange-send-backward' },
  { action: 'send-to-back', label: '置于底层', shortLabel: '置于底层', icon: 'mdi:arrange-send-to-back' }
]

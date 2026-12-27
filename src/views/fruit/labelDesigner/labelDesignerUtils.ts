import {
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  MAX_LABEL_HEIGHT_MM,
  MAX_LABEL_WIDTH_MM,
  MANUAL_FIELD_PREFIX,
  type LabelElement,
  type LabelElementType,
  type LabelTemplateJson,
  type ManualControlType
} from '@/api/fruit/labelTemplate'
import {
  ALL_ALLOWED_LABEL_FIELDS,
  RAW_RECEIPT_FIELD_DEFS,
  SALES_DELIVERY_FIELD_DEFS,
  getAllowedFieldsForBizType
} from './labelBizFields'

/** 自定义表单控件类型（与后端 LabelTemplateJsonValidator 对齐） */
export const MANUAL_CONTROL_TYPES: ManualControlType[] = [
  'input', 'textarea', 'number', 'date', 'datetime', 'time', 'daterange', 'datetimerange', 'timerange', 'select'
]

export const MANUAL_CONTROL_LABELS: Record<ManualControlType, string> = {
  input: '单行输入（input）',
  textarea: '多行文本（textarea）',
  number: '数字（number）',
  date: '日期（date）',
  datetime: '日期时间（datetime）',
  time: '时间（time）',
  daterange: '日期范围（daterange）',
  datetimerange: '日期时间范围（datetimerange）',
  timerange: '时间范围（timerange）',
  select: '下拉选择（select）'
}

/** 字段显示名：自定义表单字段取 label，内置字段按单据类型取表字段注释 */
export function resolveFieldLabel(
  field?: string,
  manualFields?: { id: string; label: string }[],
  bizType?: string | null
): string {
  if (!field) return ''
  if (field.startsWith(MANUAL_FIELD_PREFIX)) {
    const id = field.slice(MANUAL_FIELD_PREFIX.length)
    return manualFields?.find((f) => f.id === id)?.label || id
  }
  return getFieldLabel(field, bizType)
}

/** 动态字段白名单（与后端 LabelTemplateJsonValidator 对齐） */
export const ALLOWED_LABEL_FIELDS = ALL_ALLOWED_LABEL_FIELDS

export const FIELD_LABELS: Record<string, string> = {
  productName: '产品名称',
  productSku: '产品编码',
  batchNo: '生产批次',
  productionDate: '生产日期',
  expiryDate: '保质期至',
  weight: '重量(kg)',
  unit: '单位',
  warehouseName: '仓库名称',
  supplierName: '供应商',
  receiptNo: '验收单号',
  recordNo: '记录号',
  inboundNo: '入库单号',
  outboundNo: '出库单号',
  deliveryNo: '发货单号',
  orderNo: '订单号',
  customerName: '客户名称',
  operator: '操作人',
  printTime: '打印时间',
  remark: '备注',
  ...Object.fromEntries([...RAW_RECEIPT_FIELD_DEFS, ...SALES_DELIVERY_FIELD_DEFS]
    .filter((f) => !['operator', 'printTime', 'remark'].includes(f.field))
    .map((f) => [f.field, f.label]))
}

/** 按单据类型取字段显示名（原料验收单、发货单按真实表字段注释） */
export function getFieldLabel(field?: string, bizType?: string | null): string {
  if (!field) return ''
  if (bizType === 'RAW_RECEIPT' || bizType === 'SALES_DELIVERY') {
    const defs = bizType === 'RAW_RECEIPT' ? RAW_RECEIPT_FIELD_DEFS : SALES_DELIVERY_FIELD_DEFS
    const def = defs.find((f) => f.field === field)
    if (def) return def.label
  }
  return FIELD_LABELS[field] || field
}

/** 屏幕渲染比例：1mm ≈ 3.78px（96dpi） */
export const PX_PER_MM = 3.78

/** 本地图片 base64 上限约 2MB（与后端 3_000_000 字符上限对齐） */
export const MAX_LOCAL_IMAGE_BYTES = 2 * 1024 * 1024

export function createBlankTemplate(): LabelTemplateJson {
  return { width: LABEL_WIDTH_MM, height: LABEL_HEIGHT_MM, elements: [], manualFields: [] }
}

export function createElement(type: LabelElementType, index: number): LabelElement {
  const offset = (index % 6) * 4
  const base: LabelElement = {
    id: `el_${Date.now()}_${index}_${Math.floor(Math.random() * 10000)}`,
    type,
    x: 4 + offset,
    y: 6 + offset,
    w: type === 'QRCODE' ? 18 : type === 'FORM' ? 48 : type === 'LINE' ? 40 : 40,
    h: type === 'QRCODE' ? 18 : type === 'LINE' ? 0.5 : type === 'RECT' || type === 'ELLIPSE' ? 16 : 10,
    fontSize: 10,
    align: 'left',
    fontWeight: 'normal'
  }
  // FORM 默认整体模式：labelFontSize 留空，渲染时跟随 fontSize
  if (type === 'TEXT') {
    base.text = '固定文本'
  } else if (type === 'IMAGE') {
    base.src = ''
  } else if (type === 'BARCODE') {
    base.field = 'batchNo'
  } else if (type === 'QRCODE') {
    base.field = 'orderNo'
  } else if (type === 'LINE' || type === 'RECT' || type === 'ELLIPSE') {
    base.color = '#000000'
    base.strokeWidth = 0.4
  }
  return base
}

/** 数值四舍五入到 0.1mm，并限制在画布范围内（线段最小 0.2mm） */
export function clampElement(el: LabelElement, width: number, height: number): LabelElement {
  const round1 = (v: number) => Math.round(v * 10) / 10
  const minSize = el.type === 'LINE' ? 0.2 : 1
  const w = round1(Math.min(Math.max(minSize, el.w), width))
  const h = round1(Math.min(Math.max(minSize, el.h), height))
  const x = round1(Math.min(Math.max(0, el.x), width - w))
  const y = round1(Math.min(Math.max(0, el.y), height - h))
  return { ...el, x, y, w, h }
}

/** 9 种对齐动作（前 6 种对齐到画布/选中包围盒，后 3 种用于分布与居中） */
export type AlignAction =
  | 'left' | 'center-h' | 'right'
  | 'top' | 'center-v' | 'bottom'
  | 'distribute-h' | 'distribute-v' | 'center-both'

/** 移动 / 图层动作（与「布局」弹层一致） */
export type LayoutAction =
  | AlignAction
  | 'move-left' | 'move-right' | 'move-up' | 'move-down'
  | 'bring-to-front' | 'bring-forward' | 'send-backward' | 'send-to-back'

const MOVE_STEP_MM = 0.5

/** 单选对齐（保留兼容：始终对齐到画布） */
export function alignElement(el: LabelElement, action: AlignAction, width: number, height: number): LabelElement {
  const result = applyLayoutAction([el], [el.id], action, width, height, false)
  return result.find((e) => e.id === el.id) || el
}

/**
 * 布局动作统一入口：支持多选、对齐/分布/微移/图层重排。
 * 单选时 left/center-h/right/top/center-v/bottom 对齐到画布；
 * 多选时对齐到选中元素的整体包围盒。
 */
export function applyLayoutAction(
  elements: LabelElement[],
  selectedIds: string[],
  action: LayoutAction,
  width: number,
  height: number,
  alignToSelectionWhenMulti = true
): LabelElement[] {
  const selectedSet = new Set(selectedIds)
  const selected = elements.filter((e) => selectedSet.has(e.id))
  if (selected.length === 0) return elements

  // 图层重排：按数组顺序，索引越大越靠上
  if (action === 'bring-to-front' || action === 'bring-forward'
      || action === 'send-backward' || action === 'send-to-back') {
    const rest = elements.filter((e) => !selectedSet.has(e.id))
    if (action === 'bring-to-front') return [...rest, ...selected]
    if (action === 'send-to-back') return [...selected, ...rest]
    const indices = elements.map((e, i) => selectedSet.has(e.id) ? i : -1).filter((i) => i >= 0)
    if (action === 'bring-forward') {
      for (let i = indices.length - 1; i >= 0; i--) {
        const idx = indices[i]
        if (idx < elements.length - 1 && !selectedSet.has(elements[idx + 1].id)) {
          const next = elements.slice()
          ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
          return next
        }
      }
    } else {
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i]
        if (idx > 0 && !selectedSet.has(elements[idx - 1].id)) {
          const next = elements.slice()
          ;[next[idx], next[idx - 1]] = [next[idx - 1], next[idx]]
          return next
        }
      }
    }
    return elements
  }

  const box = alignToSelectionWhenMulti && selected.length > 1 ? boundingBox(selected) : { x: 0, y: 0, w: width, h: height }
  const updates = new Map<string, LabelElement>()

  for (const el of selected) {
    let { x, y } = el
    switch (action) {
      case 'left': x = box.x; break
      case 'center-h': x = box.x + (box.w - el.w) / 2; break
      case 'right': x = box.x + box.w - el.w; break
      case 'top': y = box.y; break
      case 'center-v': y = box.y + (box.h - el.h) / 2; break
      case 'bottom': y = box.y + box.h - el.h; break
      case 'center-both':
        x = (width - el.w) / 2
        y = (height - el.h) / 2
        break
      case 'move-left': x = el.x - MOVE_STEP_MM; break
      case 'move-right': x = el.x + MOVE_STEP_MM; break
      case 'move-up': y = el.y - MOVE_STEP_MM; break
      case 'move-down': y = el.y + MOVE_STEP_MM; break
      case 'distribute-h':
      case 'distribute-v':
        break
    }
    updates.set(el.id, clampElement({ ...el, x, y }, width, height))
  }

  // 水平/垂直分布（选中 >= 3 个才生效，首尾保持原位、中间均匀分布）
  if ((action === 'distribute-h' || action === 'distribute-v') && selected.length >= 3) {
    const sorted = selected.slice().sort((a, b) => action === 'distribute-h' ? a.x - b.x : a.y - b.y)
    const isH = action === 'distribute-h'
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const start = isH ? first.x : first.y
    const end = isH ? last.x + last.w : last.y + last.h
    const totalSize = sorted.reduce((sum, e) => sum + (isH ? e.w : e.h), 0)
    const gap = (end - start - totalSize) / (sorted.length - 1)
    let cursor = start
    for (const el of sorted) {
      const base = updates.get(el.id) || el
      const next = isH ? { ...base, x: cursor } : { ...base, y: cursor }
      updates.set(el.id, clampElement(next, width, height))
      cursor += (isH ? el.w : el.h) + gap
    }
  }

  return elements.map((e) => updates.get(e.id) || e)
}

function boundingBox(elements: LabelElement[]) {
  const minX = Math.min(...elements.map((e) => e.x))
  const minY = Math.min(...elements.map((e) => e.y))
  const maxX = Math.max(...elements.map((e) => e.x + e.w))
  const maxY = Math.max(...elements.map((e) => e.y + e.h))
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

export function cloneTemplateJson(json: string): string {
  const parsed = JSON.parse(json) as LabelTemplateJson
  return JSON.stringify({
    width: parsed.width ?? LABEL_WIDTH_MM,
    height: parsed.height ?? LABEL_HEIGHT_MM,
    elements: (parsed.elements || []).map((el: LabelElement) => ({ ...el })),
    ...(parsed.manualFields?.length ? { manualFields: parsed.manualFields.map((f) => ({ ...f })) } : {})
  })
}

/** 本地校验（与后端一致），不依赖网络即可给出错误提示 */
export function validateTemplateJson(json: LabelTemplateJson, bizType?: string | null): string | null {
  const allowedFields: string[] = [...(bizType ? getAllowedFieldsForBizType(bizType) : ALLOWED_LABEL_FIELDS)]
  const manualFields = json.manualFields || []
  if (manualFields.length > 20) {
    return '自定义表单字段数量不能超过 20'
  }
  const manualIds = new Set<string>()
  for (let i = 0; i < manualFields.length; i++) {
    const mf = manualFields[i]
    const prefix = `第 ${i + 1} 个自定义表单字段`
    if (!mf.id || !/^[A-Za-z0-9_-]{1,40}$/.test(mf.id)) {
      return `${prefix} id 须为 1~40 位字母/数字/下划线/短横线`
    }
    if (manualIds.has(mf.id)) {
      return `${prefix} id 重复：${mf.id}`
    }
    manualIds.add(mf.id)
    if (!mf.label || mf.label.length > 50) {
      return `${prefix} label 须为 1~50 个字符`
    }
    if (!MANUAL_CONTROL_TYPES.includes(mf.control)) {
      return `${prefix} control 非法：${mf.control}`
    }
    allowedFields.push(MANUAL_FIELD_PREFIX + mf.id)
  }
  if (json.width <= 0 || json.width > MAX_LABEL_WIDTH_MM || json.height <= 0 || json.height > MAX_LABEL_HEIGHT_MM) {
    return `画布尺寸须在 0 < width <= ${MAX_LABEL_WIDTH_MM}mm、0 < height <= ${MAX_LABEL_HEIGHT_MM}mm`
  }
  if (json.elements.length > 100) {
    return '元素数量不能超过 100'
  }
  for (let i = 0; i < json.elements.length; i++) {
    const el = json.elements[i]
    const prefix = `第 ${i + 1} 个元素`
    if (!['TEXT', 'IMAGE', 'BARCODE', 'QRCODE', 'LINE', 'RECT', 'ELLIPSE', 'FORM'].includes(el.type)) {
      return `${prefix} 类型非法`
    }
    for (const sizeKey of ['fontSize', 'labelFontSize'] as const) {
      const sizeVal = el[sizeKey]
      if (sizeVal != null && (sizeVal < 6 || sizeVal > 32)) {
        return `${prefix} ${sizeKey} 须在 6~32 之间`
      }
    }
    if (el.x < 0 || el.y < 0 || el.w <= 0 || el.h <= 0) {
      return `${prefix} 坐标/尺寸非法`
    }
    if (el.x + el.w > json.width + 0.01 || el.y + el.h > json.height + 0.01) {
      return `${prefix} 超出画布边界`
    }
    if (el.rotation != null && (el.rotation < 0 || el.rotation > 360)) {
      return `${prefix} 旋转角度须在 0~360 之间`
    }
    if (el.strokeWidth != null && (el.strokeWidth <= 0 || el.strokeWidth > 5)) {
      return `${prefix} 线宽须在 0~5 之间`
    }
    if (el.field && !allowedFields.includes(el.field)) {
      return `${prefix} 绑定字段不在当前单据类型可用字段内：${el.field}`
    }
    if ((el.type === 'BARCODE' || el.type === 'QRCODE') && !el.field) {
      return `${prefix} 条码/二维码必须绑定动态字段`
    }
    if (el.type === 'FORM' && (!el.field || !el.field.startsWith(MANUAL_FIELD_PREFIX))) {
      return `${prefix} 表单元素必须绑定手动表单字段`
    }
    if (el.type === 'TEXT' && !el.field && !el.text) {
      return `${prefix} 文字元素须提供固定文本或绑定字段`
    }
    if (el.type === 'IMAGE' && !el.field && !el.src) {
      return `${prefix} 图片元素须提供 src 或绑定字段`
    }
    if (el.src) {
      if (el.src.startsWith('data:')) {
        if (!el.src.startsWith('data:image/') || !el.src.includes(';base64,')) {
          return `${prefix} 内嵌图片仅支持 data:image base64`
        }
        if (el.src.length > 3_000_000) {
          return `${prefix} 内嵌图片超过 2MB 上限`
        }
      } else if (el.src.includes(':') && !el.src.startsWith('http://') && !el.src.startsWith('https://')) {
        return `${prefix} 图片地址协议不支持`
      }
    }
  }
  return null
}

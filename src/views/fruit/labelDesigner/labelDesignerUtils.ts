import {
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  type LabelElement,
  type LabelElementType,
  type LabelTemplateJson
} from '@/api/fruit/labelTemplate'

/** 动态字段白名单（与后端 LabelTemplateJsonValidator 对齐） */
export const ALLOWED_LABEL_FIELDS = [
  'productName', 'productSku', 'batchNo', 'productionDate', 'expiryDate',
  'weight', 'unit', 'warehouseName', 'supplierName', 'receiptNo',
  'deliveryNo', 'orderNo', 'operator', 'printTime', 'remark'
]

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
  deliveryNo: '发货单号',
  orderNo: '订单号',
  operator: '操作人',
  printTime: '打印时间',
  remark: '备注'
}

/** 屏幕渲染比例：1mm ≈ 3.78px（96dpi） */
export const PX_PER_MM = 3.78

export function createBlankTemplate(): LabelTemplateJson {
  return { width: LABEL_WIDTH_MM, height: LABEL_HEIGHT_MM, elements: [] }
}

export function createElement(type: LabelElementType, index: number): LabelElement {
  const offset = (index % 6) * 4
  const base: LabelElement = {
    id: `el_${Date.now()}_${index}`,
    type,
    x: 4 + offset,
    y: 6 + offset,
    w: type === 'QRCODE' ? 18 : 40,
    h: type === 'QRCODE' ? 18 : 10,
    fontSize: 10,
    align: 'left',
    fontWeight: 'normal'
  }
  if (type === 'TEXT') {
    base.text = '固定文本'
  } else if (type === 'IMAGE') {
    base.src = ''
  } else {
    base.field = type === 'BARCODE' ? 'batchNo' : 'orderNo'
  }
  return base
}

/** 数值四舍五入到 0.1mm，并限制在画布范围内 */
export function clampElement(el: LabelElement, width: number, height: number): LabelElement {
  const round1 = (v: number) => Math.round(v * 10) / 10
  const w = round1(Math.min(Math.max(1, el.w), width))
  const h = round1(Math.min(Math.max(1, el.h), height))
  const x = round1(Math.min(Math.max(0, el.x), width - w))
  const y = round1(Math.min(Math.max(0, el.y), height - h))
  return { ...el, x, y, w, h }
}

export type AlignAction = 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'

export function alignElement(el: LabelElement, action: AlignAction, width: number, height: number): LabelElement {
  let x = el.x
  let y = el.y
  switch (action) {
    case 'left': x = 0; break
    case 'center-h': x = (width - el.w) / 2; break
    case 'right': x = width - el.w; break
    case 'top': y = 0; break
    case 'center-v': y = (height - el.h) / 2; break
    case 'bottom': y = height - el.h; break
  }
  return clampElement({ ...el, x, y }, width, height)
}

export function cloneTemplateJson(json: string): string {
  const parsed = JSON.parse(json) as LabelTemplateJson
  return JSON.stringify({
    width: parsed.width ?? LABEL_WIDTH_MM,
    height: parsed.height ?? LABEL_HEIGHT_MM,
    elements: (parsed.elements || []).map((el: LabelElement) => ({ ...el }))
  })
}

/** 本地校验（与后端一致），不依赖网络即可给出错误提示 */
export function validateTemplateJson(json: LabelTemplateJson): string | null {
  if (json.width <= 0 || json.width > LABEL_WIDTH_MM || json.height <= 0 || json.height > LABEL_HEIGHT_MM) {
    return `画布尺寸须在 0 < width <= ${LABEL_WIDTH_MM}mm、0 < height <= ${LABEL_HEIGHT_MM}mm`
  }
  if (json.elements.length > 100) {
    return '元素数量不能超过 100'
  }
  for (let i = 0; i < json.elements.length; i++) {
    const el = json.elements[i]
    const prefix = `第 ${i + 1} 个元素`
    if (!['TEXT', 'IMAGE', 'BARCODE', 'QRCODE'].includes(el.type)) {
      return `${prefix} 类型非法`
    }
    if (el.x < 0 || el.y < 0 || el.w <= 0 || el.h <= 0) {
      return `${prefix} 坐标/尺寸非法`
    }
    if (el.x + el.w > json.width + 0.01 || el.y + el.h > json.height + 0.01) {
      return `${prefix} 超出画布边界`
    }
    if (el.field && !ALLOWED_LABEL_FIELDS.includes(el.field)) {
      return `${prefix} 绑定字段不在白名单：${el.field}`
    }
    if ((el.type === 'BARCODE' || el.type === 'QRCODE') && !el.field) {
      return `${prefix} 条码/二维码必须绑定动态字段`
    }
    if (el.type === 'TEXT' && !el.field && !el.text) {
      return `${prefix} 文字元素须提供固定文本或绑定字段`
    }
    if (el.type === 'IMAGE' && !el.field && !el.src) {
      return `${prefix} 图片元素须提供 src 或绑定字段`
    }
  }
  return null
}

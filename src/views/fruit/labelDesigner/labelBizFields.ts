/**
 * 标签模板单据类型与可用动态字段映射
 * 原料验收单按真实表字段（主表 + 明细表 + 详情装配名称）生成；与后端 LabelTemplateJsonValidator 对齐
 */
import type { ManualControlType } from '@/api/fruit/labelTemplate'

export interface LabelBizTypeOption {
  bizType: string
  label: string
}

export interface LabelFieldDef {
  field: string
  label: string
  group: '表头字段' | '明细字段' | '打印信息' | '单据字段'
  control?: ManualControlType
}

export interface LabelFieldGroup {
  title: string
  fields: string[]
}

/** 可选单据类型（与标签打印页 DOCUMENT_SOURCES 对齐） */
export const LABEL_BIZ_TYPES: LabelBizTypeOption[] = [
  { bizType: 'RAW_RECEIPT', label: '原料验收单' },
  { bizType: 'PRODUCTION_RECORD', label: '生产记录' },
  { bizType: 'PRODUCT_INBOUND', label: '成品入库单' },
  { bizType: 'PRODUCT_OUTBOUND', label: '成品出库单' },
  { bizType: 'SALES_DELIVERY', label: '发货单' },
  { bizType: 'SALES_ORDER', label: '销售订单' }
]

/** 原料验收单真实表字段：主表 fruit_raw_material_receipt + 明细 fruit_raw_material_receipt_item + 详情装配名称 */
export const RAW_RECEIPT_FIELD_DEFS: LabelFieldDef[] = [
  { field: 'receiptNo', label: '验收单号', group: '表头字段' },
  { field: 'supplierName', label: '供应商名称', group: '表头字段' },
  { field: 'receiptDate', label: '验收日期', group: '表头字段', control: 'date' },
  { field: 'status', label: '单据状态', group: '表头字段' },
  { field: 'totalSupplierWeight', label: '到货总重', group: '表头字段', control: 'number' },
  { field: 'totalDeductionWeight', label: '扣减总重', group: '表头字段', control: 'number' },
  { field: 'totalAcceptedWeight', label: '入库总重', group: '表头字段', control: 'number' },
  { field: 'totalAmount', label: '结算总额', group: '表头字段', control: 'number' },
  { field: 'remark', label: '表头备注', group: '表头字段' },
  { field: 'createTime', label: '创建时间', group: '表头字段', control: 'datetime' },
  { field: 'item.fruitTypeName', label: '品种名称', group: '明细字段' },
  { field: 'item.productName', label: '原料SKU名称', group: '明细字段' },
  { field: 'item.supplierWeight', label: '到货重量', group: '明细字段', control: 'number' },
  { field: 'item.deductionRate', label: '扣减比例', group: '明细字段', control: 'number' },
  { field: 'item.deductionWeight', label: '扣减重量', group: '明细字段', control: 'number' },
  { field: 'item.acceptedWeight', label: '入库净重', group: '明细字段', control: 'number' },
  { field: 'item.deductionReason', label: '扣减原因', group: '明细字段' },
  { field: 'item.unitPrice', label: '单价', group: '明细字段', control: 'number' },
  { field: 'item.settlementAmount', label: '结算额', group: '明细字段', control: 'number' },
  { field: 'item.remark', label: '明细备注', group: '明细字段' },
  { field: 'operator', label: '操作人', group: '打印信息' },
  { field: 'printTime', label: '打印时间', group: '打印信息', control: 'datetime' }
]

/** 原料验收单旧模板兼容字段：存量模板仍可保存/打印，设计器不再列出 */
export const RAW_RECEIPT_LEGACY_FIELDS = [
  'warehouseName', 'productSku', 'productionDate', 'batchNo', 'weight', 'unit', 'productName'
]

/** 发货单真实表字段：主表 fruit_sales_delivery + 明细 fruit_sales_delivery_item + 详情装配名称 */
export const SALES_DELIVERY_FIELD_DEFS: LabelFieldDef[] = [
  { field: 'deliveryNo', label: '发货单号', group: '表头字段' },
  { field: 'customerName', label: '客户名称', group: '表头字段' },
  { field: 'warehouseName', label: '出库仓库名称', group: '表头字段' },
  { field: 'deliveryTime', label: '发货时间', group: '表头字段', control: 'datetime' },
  { field: 'totalAmount', label: '本次发货金额', group: '表头字段', control: 'number' },
  { field: 'status', label: '状态', group: '表头字段' },
  { field: 'confirmUser', label: '确认人', group: '表头字段' },
  { field: 'confirmTime', label: '确认时间', group: '表头字段', control: 'datetime' },
  { field: 'cancelReason', label: '反确认原因', group: '表头字段' },
  { field: 'remark', label: '备注', group: '表头字段' },
  { field: 'createTime', label: '创建时间', group: '表头字段', control: 'datetime' },
  { field: 'item.productName', label: '产品名称', group: '明细字段' },
  { field: 'item.quantity', label: '发货数量(kg)', group: '明细字段', control: 'number' },
  { field: 'item.unitPrice', label: '单价快照', group: '明细字段', control: 'number' },
  { field: 'item.amount', label: '金额', group: '明细字段', control: 'number' },
  { field: 'item.batchId', label: '实际出库批次编号', group: '明细字段', control: 'number' },
  { field: 'operator', label: '操作人', group: '打印信息' },
  { field: 'printTime', label: '打印时间', group: '打印信息', control: 'datetime' }
]

/** 发货单旧模板兼容字段：存量模板仍可保存/打印，设计器不再列出 */
export const SALES_DELIVERY_LEGACY_FIELDS = [
  'orderNo', 'productName', 'productSku', 'batchNo', 'productionDate', 'expiryDate', 'weight', 'unit'
]

/** 其它单据类型共用的动态字段 */
export const COMMON_LABEL_FIELDS = ['operator', 'printTime', 'remark']

/** 其它单据类型专属动态字段（不含通用字段） */
export const BIZ_TYPE_FIELDS: Record<string, string[]> = {
  RAW_RECEIPT: RAW_RECEIPT_FIELD_DEFS.map((f) => f.field),
  PRODUCTION_RECORD: ['recordNo', 'productName', 'productSku', 'batchNo', 'productionDate', 'weight', 'unit'],
  PRODUCT_INBOUND: ['inboundNo', 'productName', 'productSku', 'batchNo', 'productionDate', 'expiryDate', 'weight', 'unit', 'warehouseName'],
  PRODUCT_OUTBOUND: ['outboundNo', 'productName', 'productSku', 'batchNo', 'productionDate', 'expiryDate', 'weight', 'unit', 'warehouseName'],
  SALES_DELIVERY: [
    ...SALES_DELIVERY_FIELD_DEFS.map((f) => f.field),
    ...SALES_DELIVERY_LEGACY_FIELDS
  ],
  SALES_ORDER: ['orderNo', 'customerName', 'productName', 'productSku', 'batchNo', 'weight', 'unit']
}

/** 全量白名单（兼容历史通用模板） */
export const ALL_ALLOWED_LABEL_FIELDS: string[] = Array.from(
  new Set([
    ...COMMON_LABEL_FIELDS,
    ...RAW_RECEIPT_LEGACY_FIELDS,
    ...SALES_DELIVERY_LEGACY_FIELDS,
    ...Object.values(BIZ_TYPE_FIELDS).flat()
  ])
)

/** 指定单据类型的可用字段；未绑定时返回全量白名单 */
export function getAllowedFieldsForBizType(bizType?: string | null): string[] {
  if (!bizType) return ALL_ALLOWED_LABEL_FIELDS
  const specific = BIZ_TYPE_FIELDS[bizType]
  if (!specific) return ALL_ALLOWED_LABEL_FIELDS
  return Array.from(new Set([...specific, ...COMMON_LABEL_FIELDS]))
}

/** 指定单据类型的可用字段分组（设计器左侧按表分组展示） */
export function getFieldGroupsForBizType(bizType?: string | null): LabelFieldGroup[] {
  if (bizType === 'RAW_RECEIPT' || bizType === 'SALES_DELIVERY') {
    const defs = bizType === 'RAW_RECEIPT' ? RAW_RECEIPT_FIELD_DEFS : SALES_DELIVERY_FIELD_DEFS
    return (['表头字段', '明细字段', '打印信息'] as const).map((group) => ({
      title: group,
      fields: defs.filter((f) => f.group === group).map((f) => f.field)
    }))
  }
  const all = getAllowedFieldsForBizType(bizType)
  return [
    { title: '单据字段', fields: all.filter((f) => !COMMON_LABEL_FIELDS.includes(f)) },
    { title: '打印信息', fields: all.filter((f) => COMMON_LABEL_FIELDS.includes(f)) }
  ]
}

/** 字段的打印弹窗默认控件类型 */
export function getFieldControl(bizType: string | undefined, field: string): ManualControlType {
  if (bizType === 'RAW_RECEIPT') {
    return RAW_RECEIPT_FIELD_DEFS.find((f) => f.field === field)?.control || 'input'
  }
  if (bizType === 'SALES_DELIVERY') {
    return SALES_DELIVERY_FIELD_DEFS.find((f) => f.field === field)?.control || 'input'
  }
  if (field === 'printTime') return 'datetime'
  if (field === 'productionDate' || field === 'expiryDate') return 'date'
  if (field === 'weight') return 'number'
  return 'input'
}

export function getBizTypeLabel(bizType?: string | null): string {
  return LABEL_BIZ_TYPES.find((t) => t.bizType === bizType)?.label || (bizType ? bizType : '通用')
}

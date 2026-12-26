/**
 * FE-8.1 打印模板配置：6 类单据的打印字段定义
 *
 * 契约依据：docs/api-contracts.md §136-146（单据打印数据支撑，BE-8.1 后端填充展示名称）
 * 字段名以契约为准，前端不自行发明字段。
 *
 * amount: true 的列受 INV-17 金额权限控制——后端 detail 端点无权限时金额字段返回 null，
 * 前端据此整列不渲染（非显示"-"或 0）。
 */

/** 单据类型标识 */
export type PrintDocType =
  | 'raw-receipt'
  | 'production-record'
  | 'production-labor-detail'
  | 'product-inbound'
  | 'product-outbound'
  | 'delivery-order'

/** 打印模板配置 */
export interface PrintDocConfig {
  /** 单据标题（打印居中） */
  title: string
  /** 表头字段（key-value 网格） */
  headerFields: { label: string; prop: string }[]
  /** 明细表列 */
  columns: { label: string; prop: string; amount?: boolean; right?: boolean }[]
  /** 合计行：数量合计 / 金额合计 */
  totals: { label: string; prop: string; amount?: boolean }[]
  /** 签字栏来源：制单人（creator+createTime）或确认人（confirmUser+confirmTime） */
  signature: 'creator' | 'confirmer'
  /** 金额字段集合（用于 INV-17 判断，与 columns.amount 对应） */
  amountFields: string[]
}

/** 6 类单据打印配置 */
export const PRINT_DOC_CONFIGS: Record<PrintDocType, PrintDocConfig> = {
  // 原料验收单：金额受 fruit:raw-receipt:query-amount 控制
  'raw-receipt': {
    title: '原料验收单',
    headerFields: [
      { label: '验收单号', prop: 'receiptNo' },
      { label: '供应商', prop: 'supplierName' },
      { label: '验收日期', prop: 'receiptDate' },
      { label: '状态', prop: 'status' }
    ],
    columns: [
      { label: '水果品种', prop: 'fruitTypeName' },
      { label: '原料名称', prop: 'productName' },
      { label: '到货重量(kg)', prop: 'supplierWeight', right: true },
      { label: '扣减重量(kg)', prop: 'deductionWeight', right: true },
      { label: '净重(kg)', prop: 'acceptedWeight', right: true },
      { label: '单价(元/kg)', prop: 'unitPrice', amount: true, right: true },
      { label: '结算金额(元)', prop: 'settlementAmount', amount: true, right: true }
    ],
    totals: [
      { label: '到货总重(kg)', prop: 'totalSupplierWeight' },
      { label: '净重合计(kg)', prop: 'totalAcceptedWeight' },
      { label: '结算总金额(元)', prop: 'totalAmount', amount: true }
    ],
    signature: 'creator',
    amountFields: ['unitPrice', 'settlementAmount', 'totalAmount']
  },

  // 生产记录：无金额，不适用 INV-17
  'production-record': {
    title: '生产记录单',
    headerFields: [
      { label: '记录号', prop: 'recordNo' },
      { label: '生产批次', prop: 'batchNo' },
      { label: '水果品种', prop: 'fruitTypeName' },
      { label: '员工', prop: 'employeeName' },
      { label: '生产日期', prop: 'productionDate' },
      { label: '状态', prop: 'status' }
    ],
    columns: [
      { label: '投入重量(kg)', prop: 'inputWeight', right: true },
      { label: '计件数量(kg)', prop: 'pieceworkQuantity', right: true }
    ],
    totals: [{ label: '投入重量合计(kg)', prop: 'inputWeight' }],
    signature: 'creator',
    amountFields: []
  },

  // 计件明细：单价受 fruit:production-labor-detail:query-amount 控制
  'production-labor-detail': {
    title: '计件明细单',
    headerFields: [
      { label: '生产记录号', prop: 'productionRecordNo' },
      { label: '员工', prop: 'employeeName' },
      { label: '工序', prop: 'processTypeName' },
      { label: '状态', prop: 'settlementStatus' }
    ],
    columns: [
      { label: '计件数量(kg)', prop: 'quantity', right: true },
      { label: '单价(元/kg)', prop: 'unitPrice', amount: true, right: true }
    ],
    totals: [{ label: '计件数量合计(kg)', prop: 'quantity' }],
    signature: 'creator',
    amountFields: ['unitPrice']
  },

  // 成品入库单：无金额
  'product-inbound': {
    title: '成品入库单',
    headerFields: [
      { label: '入库单号', prop: 'inboundNo' },
      { label: '入库仓库', prop: 'warehouseName' },
      { label: '入库时间', prop: 'inboundTime' },
      { label: '状态', prop: 'status' }
    ],
    columns: [
      { label: '产品名称', prop: 'productName' },
      { label: '入库数量(kg)', prop: 'quantity', right: true }
    ],
    totals: [{ label: '入库数量合计(kg)', prop: 'quantity' }],
    signature: 'confirmer',
    amountFields: []
  },

  // 成品出库单：无金额
  'product-outbound': {
    title: '成品出库单',
    headerFields: [
      { label: '出库单号', prop: 'outboundNo' },
      { label: '出库仓库', prop: 'warehouseName' },
      { label: '出库时间', prop: 'outboundTime' },
      { label: '状态', prop: 'status' }
    ],
    columns: [
      { label: '产品名称', prop: 'productName' },
      { label: '出库数量(kg)', prop: 'quantity', right: true }
    ],
    totals: [{ label: '出库数量合计(kg)', prop: 'quantity' }],
    signature: 'confirmer',
    amountFields: []
  },

  // 销售发货单：金额受 fruit:sales-delivery:query-amount 控制
  'delivery-order': {
    title: '销售发货单',
    headerFields: [
      { label: '发货单号', prop: 'deliveryNo' },
      { label: '客户', prop: 'customerName' },
      { label: '出库仓库', prop: 'warehouseName' },
      { label: '发货时间', prop: 'deliveryTime' },
      { label: '状态', prop: 'status' }
    ],
    columns: [
      { label: '产品名称', prop: 'productName' },
      { label: '发货数量(kg)', prop: 'quantity', right: true },
      { label: '单价(元/kg)', prop: 'unitPrice', amount: true, right: true },
      { label: '金额(元)', prop: 'amount', amount: true, right: true }
    ],
    totals: [
      { label: '发货数量合计(kg)', prop: 'quantity' },
      { label: '发货总金额(元)', prop: 'totalAmount', amount: true }
    ],
    signature: 'confirmer',
    amountFields: ['unitPrice', 'amount', 'totalAmount']
  }
}

/** 获取单据类型的打印配置 */
export function getPrintDocConfig(type: PrintDocType): PrintDocConfig | undefined {
  return PRINT_DOC_CONFIGS[type]
}

/**
 * 判断金额字段是否有值（INV-17）
 * 后端无权限时金额字段返回 null/undefined/空字符串，据此判断是否渲染金额列。
 */
export function hasAmountValue(value: unknown): boolean {
  return value !== null && value !== undefined && value !== ''
}

/**
 * 判断某金额列是否应渲染：明细行中只要有一行金额字段有值即渲染。
 * 全部为 null（无权限）时不渲染。
 */
export function shouldShowAmountColumn(items: Record<string, any>[], prop: string): boolean {
  return items.some((row) => hasAmountValue(row[prop]))
}

/**
 * 判断合计金额是否应渲染：合计字段有值则渲染。
 */
export function shouldShowAmountTotal(value: unknown): boolean {
  return hasAmountValue(value)
}

/**
 * 计算合计行"合计"标签的跨列数：表体可见列数 − 合计值列数。
 * 保证 tfoot 总跨列数与表体一致（colspan 差一缺陷回归防线）。
 */
export function calcTotalLabelColspan(visibleColumnCount: number, visibleTotalCount: number): number {
  return Math.max(1, visibleColumnCount - visibleTotalCount)
}

/**
 * 计算单个合计值：表头有合计字段时直接取，否则从明细行汇总；空明细无表头值返回 '-'。
 */
export function calcTotalValue(
  data: Record<string, any>,
  items: Record<string, any>[],
  total: PrintDocConfig['totals'][number]
): string {
  const fmt = (val: unknown): string =>
    val === null || val === undefined || val === '' ? '-' : String(val)
  if (hasAmountValue(data[total.prop])) return fmt(data[total.prop])
  if (!items.length) return '-'
  let sum = 0
  for (const row of items) {
    const val = Number(row[total.prop])
    if (!Number.isNaN(val)) sum += val
  }
  return fmt(sum)
}

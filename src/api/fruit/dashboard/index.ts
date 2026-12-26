import request from '@/config/axios'

/**
 * 经营总览看板（阶段 7，BE-7.5）
 *
 * 契约源：后端 OverviewRespVO（扁平结构，日+月双维度）
 * 统计口径：日+月双维度（D36），销售额按发货日、收款按核销日
 */

/** 统计维度：日 / 月 */
export type StatDimension = 'day' | 'month'

/** 看板指标组（日/月通用，扁平字段，对应 OverviewMetricsVO） */
export interface OverviewMetrics {
  purchaseWeight: string | null // 采购入库重量(kg)
  purchaseAmount: string | null // 采购金额（无 fruit:cost:query-amount 权限时为 null）
  productionInputWeight: string | null // 生产投入/产出重量(kg，按入库时间)
  salesAmount: string | null // 销售发货金额（按发货日；无 query-amount 权限时 null）
  receivedAmount: string | null // 已收款金额（按核销日）
  pendingReceiveAmount: string | null // 待收款金额（应收余额全量）
  claimAmount: string | null // 已确认索赔金额
  discountAmount: string | null // 已确认折让金额
  laborAmount: string | null // 计件工资金额（已结算）
}

/** 库存 SKU（对应 InventorySkuVO） */
export interface InventorySku {
  productId: number // 产品编号
  productName: string // 产品名称
  outputWeight: string // 累计产量(kg，已确认入库)
  stockWeight: string // 当前库存(kg)
}

/** 待核算批次项（对应 PendingBatchItemVO，INV-4：待核算不得为 0） */
export interface PendingBatchItem {
  batchId: number // 生产批次编号
  batchNo: string // 批次号
  pendingWeight: string // 待核算销售出库重量合计(kg)
}

/** 估算毛利概览（对应 GrossMarginRespVO，INV-16） */
export interface GrossMarginOverview {
  deliveryAmount: string | null // 已确认发货金额合计
  discountAmount: string | null // 已确认折让金额合计（减项）
  claimOffsetAmount: string | null // 已确认冲减应收的索赔金额（INV-10 当前恒为 0，预留口径）
  netSalesAmount: string | null // 净销售收入 = 发货金额 − 折让 − 冲减应收索赔
  estimatedCostAmount: string | null // 已销售估算成本合计（仅 ESTIMATED 行）
  grossMargin: string | null // 估算毛利 = 净销售收入 − 已销售估算成本
  grossMarginRate: string | null // 估算毛利率 %（净销售收入 > 0 时计算，否则 null）
  pendingBatches: PendingBatchItem[] // 待核算批次清单（PENDING）
}

/** 低库存预警项（对应 LowStockVO，BE-8.10/D43） */
export interface LowStockItem {
  productId: number // 产品编号
  productName: string // 产品名称
  stockWeight: string // 当前库存(kg)
  safeStock: string // 安全库存阈值(kg)
  shortage: string // 缺口量(kg) = 安全库存 − 当前库存
}

/** 经营总览响应（对应 OverviewRespVO，扁平结构） */
export interface DashboardOverview {
  day: OverviewMetrics | null // 今日指标
  month: OverviewMetrics | null // 本月指标
  inventory: InventorySku[] // 各 SKU 成品产量与库存
  lowStock: LowStockItem[] // 低库存预警清单（BE-8.10/D43）
  grossMargin: GrossMarginOverview | null // 估算毛利概览（全量，含待核算批次清单）
  pendingBatchCount: number // 待核算批次数量
  pendingReasons: string[] // 待核算原因清单
  statTime?: string // 统计时间（后端可选返回）
}

/** 排名类型（客户/产品/供应商） */
export type DashboardRankType = 'CUSTOMER' | 'PRODUCT' | 'SUPPLIER'

/** 排名项（对应 DashboardRankItemVO） */
export interface DashboardRankItem {
  rank: number // 排名序号（从 1 开始）
  targetId: number // 主体编号
  targetName: string // 主体名称
  amount: string // 金额（元）
}

/** 排名响应（对应 DashboardRankRespVO） */
export interface DashboardRankResp {
  type: DashboardRankType
  list: DashboardRankItem[]
}

/** 下钻查询请求 */
export interface DashboardDrillReq {
  metric: string // 下钻指标（purchase/sales/receipt/...）
  dimension?: StatDimension
  // 可选过滤条件（后端按需扩展）
  [key: string]: any
}

/** 下钻明细项（对应后端 DashboardDrillItemVO，后端返回扁平数组） */
export interface DashboardDrillItem {
  bizType?: string // 业务类型
  bizNo?: string // 单据编号
  bizTime?: string // 业务时间
  amount?: string | null // 金额（null 时 INV-4 显示"待核算"）
  weight?: string | null // 重量（null 时 INV-4 显示"待核算"）
}

/** 下钻查询响应（后端 GET /fruit/dashboard/drill 返回扁平数组） */
export type DashboardDrillResult = DashboardDrillItem[]

/** trend 趋势指标：采购 / 销售 / 收款 */
export type StatTrendMetric = 'PURCHASE' | 'SALES' | 'RECEIPT'

/** trend 时间桶（对应后端 DashboardTrendRespVO.Bucket） */
export interface DashboardTrendBucket {
  label: string // x轴标签
  date: string // 桶标识（day=YYYY-MM-DD，month=YYYY-MM）
  amount: string // 金额（元）
}

/** trend 趋势响应（对应后端 DashboardTrendRespVO） */
export interface DashboardTrendResult {
  list: DashboardTrendBucket[]
}

// 经营看板 API
export const DashboardApi = {
  // 经营总览（日+月双维度，后端一次返回 day/month 两套指标）
  getOverview: async (dimension: StatDimension): Promise<DashboardOverview> => {
    return await request.get({ url: `/fruit/dashboard/overview`, params: { dimension } })
  },

  // 下钻查询（metric + dimension + filters → 对应单据/明细列表）
  getDrill: async (params: DashboardDrillReq): Promise<DashboardDrillResult> => {
    return await request.get({ url: `/fruit/dashboard/drill`, params })
  },

  // 趋势查询（metric + dimension → 时间序列桶列表，阶段A trend 端点）
  getTrend: async (params: { metric: StatTrendMetric; dimension: StatDimension }): Promise<DashboardTrendResult> => {
    return await request.get({ url: `/fruit/dashboard/trend`, params })
  },

  // 经营排名（type + dimension → 排名列表，BE-8.10/D43）
  getRank: async (params: {
    type: DashboardRankType
    dimension: StatDimension
    limit?: number
  }): Promise<DashboardRankResp> => {
    return await request.get({ url: `/fruit/dashboard/rank`, params })
  },
}

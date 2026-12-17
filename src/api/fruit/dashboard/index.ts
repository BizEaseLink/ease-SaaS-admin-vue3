import request from '@/config/axios'

/**
 * 经营总览看板（阶段 7，BE-7.5）
 *
 * 契约源：session-8-phase7-plan.md §5 BE-7.5
 * 统计口径：日+月双维度（D36），销售额按发货日、收款按核销日
 * 后端尚未实现，前端先行定义类型，联调时对齐字段漂移
 */

/** 统计维度：日 / 月 */
export type StatDimension = 'day' | 'month'

/** 采购指标 */
export interface OverviewPurchase {
  weight: string | null // 采购重量(kg)
  amount: string | null // 采购金额（无 fruit:cost:query-amount 权限时为 null）
}

/** 生产指标 */
export interface OverviewProduction {
  inputWeight: string | null // 生产投入重量(kg)
}

/** 库存指标（各 SKU 成品产量与库存） */
export interface OverviewInventoryItem {
  productId: number
  productName: string
  productCode?: string
  outputWeight: string // 成品产量(kg)
  stockWeight: string // 库存(kg)
}

/** 销售指标 */
export interface OverviewSales {
  amount: string | null // 销售发货金额（按发货日；无 query-amount 权限时 null）
}

/** 收款指标（按核销日） */
export interface OverviewReceipt {
  receivedAmount: string | null // 已收款金额
  pendingAmount: string | null // 待收款金额
}

/** 售后指标 */
export interface OverviewAfterSale {
  claimAmount: string | null // 已确认索赔金额
  discountAmount: string | null // 已确认折让金额
}

/** 人工指标 */
export interface OverviewLabor {
  amount: string | null // 计件工资金额
}

/** 毛利指标 */
export interface OverviewMargin {
  soldCost: string | null // 已销售估算成本
  grossMargin: string | null // 估算毛利
  grossMarginRate: string | null // 估算毛利率 %
}

/** 待核算指标（INV-4：不伪造 0） */
export interface OverviewPending {
  batchCount: number // 待核算批次数量
  reasons: string[] // 待核算原因汇总
}

/** 经营总览响应 */
export interface DashboardOverview {
  dimension: StatDimension // 当前统计维度
  statTime: string // 统计时间

  purchase: OverviewPurchase // 采购
  production: OverviewProduction // 生产
  inventory: OverviewInventoryItem[] // 库存（各 SKU）
  sales: OverviewSales // 销售
  receipt: OverviewReceipt // 收款
  afterSale: OverviewAfterSale // 售后
  labor: OverviewLabor // 人工
  margin: OverviewMargin // 毛利
  pending: OverviewPending // 待核算
}

/** 下钻查询请求 */
export interface DashboardDrillReq {
  metric: string // 下钻指标（purchase/sales/receipt/...）
  dimension?: StatDimension
  // 可选过滤条件（后端按需扩展）
  [key: string]: any
}

/** 下钻查询响应（对应单据/明细列表，结构由后端按 metric 决定） */
export interface DashboardDrillResult {
  metric: string
  dimension?: StatDimension
  columns: { prop: string; label: string }[] // 动态列定义
  list: Record<string, any>[] // 明细行
}

// 经营看板 API
export const DashboardApi = {
  // 经营总览（日+月双维度）
  getOverview: async (dimension: StatDimension): Promise<DashboardOverview> => {
    return await request.get({ url: `/fruit/dashboard/overview`, params: { dimension } })
  },

  // 下钻查询（metric + dimension + filters → 对应单据/明细列表）
  getDrill: async (params: DashboardDrillReq): Promise<DashboardDrillResult> => {
    return await request.get({ url: `/fruit/dashboard/drill`, params })
  },
}

import request from '@/config/axios'

/**
 * 估算毛利（阶段 7，BE-7.4）
 *
 * 契约源：api-contracts.md §GET /admin-api/fruit/dashboard/gross-margin
 * 权限：fruit:cost:query（页面）+ fruit:cost:query-amount（金额，INV-17 权限分离）
 */

/** 待核算批次（成本缺失，不得为 0，INV-4） */
export interface PendingBatch {
  batchId: number // 批次编号
  batchNo: string // 批次号
  fruitTypeName?: string // 品种名称（后端装配）
  reasons: string[] // 待核算原因
}

/** 估算毛利响应 */
export interface GrossMargin {
  netSalesRevenue: string | null // 净销售收入（发货金额 − 索赔 − 折让，INV-16）
  soldCost: string | null // 已销售估算成本
  grossMargin: string | null // 估算毛利 = 净销售收入 − 已销售成本
  grossMarginRate: string | null // 估算毛利率 %（= 毛利 ÷ 净销售收入 × 100）
  pendingBatches: PendingBatch[] // 待核算批次清单（成本缺失，不得为 0）
}

// 估算毛利 API
export const GrossMarginApi = {
  // 查询估算毛利汇总（含待核算批次清单）
  getGrossMargin: async (): Promise<GrossMargin> => {
    return await request.get({ url: `/fruit/dashboard/gross-margin` })
  },
}

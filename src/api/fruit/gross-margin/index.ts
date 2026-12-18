import request from '@/config/axios'

/**
 * 估算毛利（阶段 7，BE-7.4）
 *
 * 契约源：api-contracts.md §GET /admin-api/fruit/dashboard/gross-margin
 * 权限：fruit:cost:query（页面）+ fruit:cost:query-amount（金额，INV-17 权限分离）
 */

/** 待核算批次（对应 PendingBatchItemVO，INV-4：待核算不得为 0） */
export interface PendingBatch {
  batchId: number // 生产批次编号
  batchNo: string // 批次号
  pendingWeight: string // 待核算销售出库重量合计(kg)
}

/** 估算毛利响应（对应 GrossMarginRespVO，INV-16） */
export interface GrossMargin {
  deliveryAmount: string | null // 已确认发货金额合计（净销售收入基数）
  discountAmount: string | null // 已确认折让金额合计（减项）
  claimOffsetAmount: string | null // 已确认冲减应收的索赔金额（INV-10 当前恒为 0，预留口径）
  netSalesAmount: string | null // 净销售收入 = 发货金额 − 折让 − 冲减应收索赔
  estimatedCostAmount: string | null // 已销售估算成本合计（仅 ESTIMATED 行）
  grossMargin: string | null // 估算毛利 = 净销售收入 − 已销售估算成本
  grossMarginRate: string | null // 估算毛利率 %（净销售收入 > 0 时计算，否则为 null）
  pendingBatches: PendingBatch[] // 待核算批次清单（PENDING）
}

// 估算毛利 API
export const GrossMarginApi = {
  // 查询估算毛利汇总（含待核算批次清单）
  getGrossMargin: async (): Promise<GrossMargin> => {
    return await request.get({ url: `/fruit/dashboard/gross-margin` })
  },
}

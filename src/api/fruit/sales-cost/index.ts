import request from '@/config/axios'

/**
 * 销售出库成本快照（阶段 7，BE-7.3）
 *
 * 契约源：session-8-phase7-plan.md §4 fruit_sales_cost_detail + §5 BE-7.3
 * 后端尚未实现，前端先行定义类型，联调时对齐字段漂移
 */

/** 计算状态：已核算 / 待核算（INV-4） */
export type CalcStatus = 'ESTIMATED' | 'PENDING'

/** 销售成本查询过滤条件 */
export interface SalesCostPageReq {
  pageNo: number
  pageSize: number
  deliveryNo?: string // 发货单号（模糊）
  batchId?: number // 批次编号
  productId?: number // 产品编号
  calcStatus?: CalcStatus // 计算状态
}

/** 销售成本明细（fruit_sales_cost_detail） */
export interface SalesCost {
  id?: number // 编号
  deliveryItemId: number // 发货单明细编号
  deliveryNo?: string // 发货单号（后端装配）
  batchId?: number // 出库批次编号
  batchNo?: string // 批次号（后端装配）
  productId: number // 产品编号（快照）
  productName?: string // 产品名称（后端装配）
  productCode?: string // 产品编码
  soldWeight: string // 销售出库重量(kg)
  unitCost: string | null // 估算单位成本（PENDING 时为 null）
  costAmount: string | null // 估算成本金额（PENDING 时为 null）
  calcStatus: CalcStatus // 计算状态
  recalcTime?: string // 重算时间（补齐重算时更新，D37）
  createTime?: string // 创建时间
}

// 销售成本 API
export const SalesCostApi = {
  // 查询销售成本分页（多维过滤）
  getSalesCostPage: async (params: SalesCostPageReq): Promise<{ list: SalesCost[]; total: number }> => {
    return await request.get({ url: `/fruit/sales-cost/page`, params })
  },
}

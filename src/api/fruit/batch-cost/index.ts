import request from '@/config/axios'

/**
 * 批次成本归集（阶段 7，BE-7.2）
 *
 * 契约源：session-8-phase7-plan.md §4 fruit_batch_cost_record + §5 BE-7.2
 * 后端尚未实现，前端先行定义类型，联调时对齐字段漂移
 */

/** 成本类型：原料 / 计件工资 */
export type BatchCostType = 'RAW_MATERIAL' | 'LABOR'

/** 来源单据类型：验收单 / 计件结算 */
export type BatchCostSourceType = 'RECEIPT' | 'PAYROLL'

/** 计算状态：已核算 / 待核算（INV-4：待核算不得显示 0） */
export type CalcStatus = 'ESTIMATED' | 'PENDING'

/** 追溯来源（fruit_batch_cost_record） */
export interface BatchCostSource {
  id?: number // 快照编号
  batchId?: number // 批次编号
  costType: BatchCostType // 成本类型
  amount: string // 金额（DECIMAL 字符串，精度由后端定）
  sourceType: BatchCostSourceType // 来源单据类型
  sourceId?: number // 来源单据 ID
  sourceNo?: string // 来源单据号（后端装配）
  sourceName?: string // 来源单据名称（后端装配，如验收单号/结算单号）
  ruleVersion?: string // 规则版本（快照）
  calcTime?: string // 计算时间
  calcStatus: CalcStatus // 计算状态
}

/** SKU 分摊（按重量分摊批次生产成本） */
export interface BatchCostSkuAllocation {
  productId: number // 产品编号
  productName: string // 产品名称（后端装配）
  productCode?: string // 产品编码
  outputWeight: string // 该 SKU 产出重量(kg)
  unitCost: string | null // 分摊单位成本（PENDING 时为 null）
  allocatedCost: string | null // 分摊成本金额（PENDING 时为 null）
}

/** 批次成本明细响应 */
export interface BatchCostDetail {
  batchId: number // 批次编号
  batchNo: string // 批次号
  fruitTypeId?: number // 品种编号
  fruitTypeName?: string // 品种名称（后端装配）
  startDate?: string // 开始日期
  lastProductionDate?: string // 最后生产日期
  status?: string // 批次状态

  // 成本汇总
  rawMaterialCost: string | null // 原料成本（Σ 验收单采购金额，全额归集 D34；PENDING 时 null）
  laborCost: string | null // 计件工资（Σ 已结算计件明细金额；PENDING 时 null）
  productionCost: string | null // 生产成本 = 原料成本 + 计件工资（任一 PENDING 则 null）
  totalOutputWeight: string | null // 批次成品总产出重量(kg)
  unitCost: string | null // 单位估算成本 = 生产成本 ÷ 总产出重量（PENDING 时 null）

  // 状态与待核算
  calcStatus: CalcStatus // 批次整体计算状态
  pendingReasons: string[] // 待核算原因列表（空=已核算；INV-4：不伪造 0）

  // SKU 分摊
  skuAllocations: BatchCostSkuAllocation[] // 各 SKU 分摊明细

  // 追溯来源
  sources: BatchCostSource[] // 成本归集来源（验收单/计件结算）

  // 快照元信息
  ruleVersion?: string // 规则版本
  calcTime?: string // 计算时间
}

// 批次成本 API
export const BatchCostApi = {
  // 查询批次成本明细（含追溯来源、SKU 分摊、待核算原因）
  getBatchCostDetail: async (batchId: number): Promise<BatchCostDetail> => {
    return await request.get({ url: `/fruit/batch-cost/detail`, params: { batchId } })
  },

  // 手动触发批次成本重算（写快照，PENDING→ESTIMATED 级联重算销售成本，D37）
  calculateBatchCost: async (batchId: number): Promise<void> => {
    return await request.post({ url: `/fruit/batch-cost/calculate`, params: { batchId } })
  },
}

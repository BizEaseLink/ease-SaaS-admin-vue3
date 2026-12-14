import request from '@/config/axios'

/** 生产批次（阶段 2 最小 CRUD，OPEN 态；close/reopen/recommend 阶段 3） */
export interface ProductionBatch {
  id?: number // 编号
  batchNo?: string // 批次号（编码规则 PRODUCTION_BATCH，填了沿用/不填自动生成）
  fruitTypeId?: number // 水果品种
  startDate?: string // 开始日期 yyyy-MM-dd
  lastProductionDate?: string // 最后生产日期
  status?: string // 状态（OPEN/CLOSED/ARCHIVED）
  remark?: string // 备注
  createTime?: string // 创建时间
}

/** 批次推荐（BE-3.1） */
export interface ProductionBatchRecommend {
  recommendedBatch: ProductionBatch | null // 推荐批次（可复用则返回，否则 null）
  alternativeBatches: ProductionBatch[] // 其他可选批次（OPEN 态）
  batchIntervalDays: number // 该品种批次间隔天数（自然日）
}

/** 批次统计（BE-3.1，D18 三个累计量与损耗） */
export interface ProductionBatchStatistics {
  batchId: number // 批次编号
  batchNo: string // 批次号
  totalInputWeight: number // 累计1：原料入库（验收流水累计）
  totalPeeledInputWeight: number // 累计2：去皮原料投入（生产投入流水累计）
  totalOutputWeight: number // 累计3：产品（阶段 5 预留）
  peelingLoss: number // 初加工去皮损耗 = 1 - 2
  processingLoss: number // 加工产品损耗 = 2 - 3（阶段 5 预留）
}

// 生产批次 API
export const ProductionBatchApi = {
  // 查询批次分页
  getProductionBatchPage: async (params: any) => {
    return await request.get({ url: `/fruit/production-batch/page`, params })
  },

  // 查询批次详情
  getProductionBatch: async (id: number) => {
    return await request.get({ url: `/fruit/production-batch/get?id=` + id })
  },

  // 新建批次（batch_no 不传则自动生成）
  createProductionBatch: async (data: ProductionBatch) => {
    return await request.post({ url: `/fruit/production-batch/create`, data })
  },

  // 修改批次
  updateProductionBatch: async (data: ProductionBatch) => {
    return await request.put({ url: `/fruit/production-batch/update`, data })
  },

  // 删除批次
  deleteProductionBatch: async (id: number) => {
    return await request.delete({ url: `/fruit/production-batch/delete?id=` + id })
  },

  // 批次推荐（2 自然日推荐，INV-12）
  getProductionBatchRecommend: async (fruitTypeId: number) => {
    return await request.get({ url: `/fruit/production-batch/recommend`, params: { fruitTypeId } })
  },

  // 关闭批次（后端算初加工去皮损耗，不强制余额=0）
  closeProductionBatch: async (data: { id: number; closeReason?: string }) => {
    return await request.post({ url: `/fruit/production-batch/close`, data })
  },

  // 重开批次（记录重开原因）
  reopenProductionBatch: async (data: { id: number; reopenReason?: string }) => {
    return await request.post({ url: `/fruit/production-batch/reopen`, data })
  },

  // 批次统计（累计量与损耗）
  getProductionBatchStatistics: async (batchId: number) => {
    return await request.get({ url: `/fruit/production-batch/statistics`, params: { batchId } })
  },
}

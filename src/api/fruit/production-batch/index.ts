import request from '@/config/axios'

/** 生产批次（阶段 2 最小 CRUD，OPEN 态；close/reopen/recommend 阶段 3） */
export interface ProductionBatch {
  id?: number // 编号
  batchNo?: string // 批次号（编码规则 PRODUCTION_BATCH，填了沿用/不填自动生成）
  fruitTypeId?: number // 水果品种
  startDate?: string // 开始日期 yyyy-MM-dd
  lastProductionDate?: string // 最后生产日期
  status?: string // 状态（一期仅 OPEN，String）
  remark?: string // 备注
  createTime?: string // 创建时间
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
}

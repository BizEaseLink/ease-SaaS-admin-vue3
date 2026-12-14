import request from '@/config/axios'

/** 生产记录（阶段 3，BE-3.2 生产记录 CRUD+confirm/cancel） */
export interface ProductionRecord {
  id?: number // 编号
  recordNo?: string // 记录号（编码规则 PRODUCTION_RECORD，后端生成）
  productionDate?: string // 生产日期 yyyy-MM-dd
  fruitTypeId?: number // 水果品种
  productionBatchId?: number // 生产批次（D-09 先有批次）
  inputWeight?: number // 投入重量 kg（去皮原料量，DECIMAL(12,3)，INV-21 只录投入不录产出）
  employeeId?: number // 员工
  peelCorePieceworkQty?: number // 去皮去心计件数量（INV-14 去皮去心合并 PEEL_CORE 工序）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  remark?: string // 备注
  createTime?: string // 创建时间
}

/** 生产计件明细（随生产记录确认生成，单价快照，阶段 4 工资结算） */
export interface ProductionLaborDetail {
  id?: number // 明细编号
  productionRecordId?: number // 关联生产记录
  employeeId?: number // 员工
  employeeName?: string // 员工姓名
  processTypeId?: number // 工序（PEEL_CORE 去皮去心）
  processTypeName?: string // 工序名称
  pieceworkQty?: number // 计件数量
  unitPrice?: number // 单价快照（元，确认时固化，INV-3）
  amount?: number // 金额（= 数量 × 单价快照）
  settleStatus?: string // 结算状态（UNSETTLED/SETTLED，阶段 4）
  createTime?: string // 创建时间
}

// 生产记录 API（后端路径 /fruit/production-record）
export const ProductionRecordApi = {
  // 查询生产记录分页
  getProductionRecordPage: async (params: any) => {
    return await request.get({ url: `/fruit/production-record/page`, params })
  },

  // 查询生产记录详情
  getProductionRecord: async (id: number) => {
    return await request.get({ url: `/fruit/production-record/get?id=` + id })
  },

  // 新建生产记录草稿
  createProductionRecord: async (data: ProductionRecord) => {
    return await request.post({ url: `/fruit/production-record/create`, data })
  },

  // 修改生产记录（仅 DRAFT 态可改）
  updateProductionRecord: async (data: ProductionRecord) => {
    return await request.put({ url: `/fruit/production-record/update`, data })
  },

  // 确认（DRAFT→CONFIRMED，扣减原料库存 + 更新批次 last_production_date + 生成计件明细 UNSETTLED）
  confirmProductionRecord: async (id: number) => {
    return await request.post({ url: `/fruit/production-record/confirm`, params: { id } })
  },

  // 反确认（CONFIRMED→CANCELLED，冲回投入流水与计件明细）
  cancelProductionRecord: async (id: number) => {
    return await request.post({ url: `/fruit/production-record/cancel`, params: { id } })
  },
}

// 生产计件明细 API（后端路径 /fruit/production-labor-detail）
export const ProductionLaborDetailApi = {
  // 查询计件明细分页
  getProductionLaborDetailPage: async (params: any) => {
    return await request.get({ url: `/fruit/production-labor-detail/page`, params })
  },
}

import request from '@/config/axios'

/** 生产记录（阶段 3，BE-3.2 生产记录 CRUD+confirm/cancel） */
export interface ProductionRecord {
  id?: number // 编号
  recordNo?: string // 记录号（编码规则 PRODUCTION_RECORD，后端生成）
  productionBatchId?: number // 生产批次（D-07 必选）
  productionDate?: string // 生产日期 yyyy-MM-dd
  inputWeight?: number // 投入重量 kg（去皮原料量，DECIMAL(12,3)，INV-21 只录投入不录产出）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  remark?: string // 备注
  createTime?: string // 创建时间
}

/** 混批投入明细（逐批，D-09 一单可投多批次） */
export interface ProductionInputBatch {
  batchId: number // 来源批次
  inputWeight: number // 该批投入重量 kg（DECIMAL(12,3)）
}

/** 生产计件明细（确认时生成，单价快照，阶段 4 工资结算） */
export interface ProductionLaborDetail {
  employeeId: number // 员工
  processTypeId: number // 工序（PEEL_CORE 去皮去心）
  pieceworkQty: number // 计件数量 kg
  unitPrice?: number // 实际执行单价快照（元/kg，取 fruit_piecework_price 默认价，可覆盖，INV-3）
}

/** 生产记录新建/修改请求（对齐 api-contracts.md POST /fruit/production-record/create） */
export interface ProductionRecordSaveReqVO {
  id?: number // 修改时传
  productionBatchId: number // 生产批次（必填）
  productionDate: string // 生产日期（必填）
  inputWeight: number // 投入重量 kg（必填，该次总投入）
  inputBatches: ProductionInputBatch[] // 混批逐批（必填，Σ inputWeight = inputWeight）
  labors: ProductionLaborDetail[] // 计件明细（必填）
  remark?: string // 备注
}

/** 生产记录列表查询 */
export interface ProductionRecordPageReqVO {
  pageNo: number
  pageSize: number
  recordNo?: string
  fruitTypeId?: number
  productionBatchId?: number
  status?: string
  productionDateStart?: string
  productionDateEnd?: string
}

/** 计件明细列表查询 */
export interface ProductionLaborDetailPageReqVO {
  pageNo: number
  pageSize: number
  productionRecordId?: number
  employeeId?: number
  processTypeId?: number
  settleStatus?: string
}

// 生产记录 API（后端路径 /fruit/production-record）
export const ProductionRecordApi = {
  // 查询生产记录分页
  getProductionRecordPage: async (params: ProductionRecordPageReqVO) => {
    return await request.get({ url: `/fruit/production-record/page`, params })
  },

  // 查询生产记录详情（含 inputBatches/labors 子表）
  getProductionRecord: async (id: number) => {
    return await request.get({ url: `/fruit/production-record/get?id=` + id })
  },

  // 新建生产记录草稿
  createProductionRecord: async (data: ProductionRecordSaveReqVO) => {
    return await request.post({ url: `/fruit/production-record/create`, data })
  },

  // 修改生产记录（仅 DRAFT 态可改）
  updateProductionRecord: async (data: ProductionRecordSaveReqVO) => {
    return await request.put({ url: `/fruit/production-record/update`, data })
  },

  // 确认（DRAFT→CONFIRMED，扣减原料库存 + 更新批次 last_production_date + 生成计件明细 UNSETTLED）
  // HIGH-4：confirm 只传 id，不重复传明细
  confirmProductionRecord: async (id: number) => {
    return await request.post({ url: `/fruit/production-record/confirm`, params: { id } })
  },

  // 反确认（CONFIRMED→CANCELLED，冲回投入流水与计件明细）
  cancelProductionRecord: async (id: number) => {
    return await request.post({ url: `/fruit/production-record/cancel`, params: { id } })
  },

  // 删除（仅 DRAFT 态可删）
  deleteProductionRecord: async (id: number) => {
    return await request.delete({ url: `/fruit/production-record/delete?id=` + id })
  },
}

// 生产计件明细 API（后端路径 /fruit/production-labor-detail）
export const ProductionLaborDetailApi = {
  // 查询计件明细分页
  getProductionLaborDetailPage: async (params: ProductionLaborDetailPageReqVO) => {
    return await request.get({ url: `/fruit/production-labor-detail/page`, params })
  },
}

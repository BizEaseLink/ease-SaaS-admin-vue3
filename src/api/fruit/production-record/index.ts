import request from '@/config/axios'

/** 生产记录（阶段 3，BE-3.2 生产记录 CRUD+confirm/cancel） */
export interface ProductionRecord {
  id?: number // 编号
  recordNo?: string // 记录号（编码规则 PRODUCTION_RECORD，后端生成）
  productionBatchId?: number // 生产批次（D-07 必选）
  fruitTypeId?: number // 品种
  employeeId?: number // 员工
  productionDate?: string // 生产日期 yyyy-MM-dd
  inputWeight?: number // 投入重量 kg（去皮原料量，DECIMAL(12,3)，INV-21 只录投入不录产出）
  pieceworkQuantity?: number // 去皮去心计件数量（INV-14 PEEL_CORE）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  remark?: string // 备注
  createTime?: string // 创建时间
}

/** 生产记录新建/修改请求（对齐后端 ProductionRecordSaveReqVO：扁平 7 项，不做混批逐批，计件明细 confirm 时后端生成） */
export interface ProductionRecordSaveReqVO {
  id?: number // 修改时传
  recordNo?: string // 记录号，空则后端按编码规则生成
  productionBatchId: number // 生产批次（必填，须 OPEN）
  fruitTypeId: number // 品种（必填，须与批次品种一致）
  employeeId: number // 员工（必填）
  productionDate: string // 生产日期（必填）
  inputWeight: number // 投入重量 kg（必填，去皮原料量）
  pieceworkQuantity: number // 去皮去心计件数量（必填，INV-14 PEEL_CORE）
  remark?: string // 备注
}

/** 生产记录列表查询（对齐后端 ProductionRecordPageReqVO：仅批次/品种/员工/状态） */
export interface ProductionRecordPageReqVO {
  pageNo: number
  pageSize: number
  productionBatchId?: number
  fruitTypeId?: number
  employeeId?: number
  status?: string
}

/** 生产计件明细（confirm 时后端生成，单价快照 INV-3，结算留阶段 4） */
export interface ProductionLaborDetail {
  id?: number
  productionRecordId?: number // 所属生产记录
  employeeId?: number // 员工
  processTypeId?: number // 工序（PEEL_CORE 去皮去心）
  quantity?: number // 计件数量 kg
  unitPrice?: number // 单价快照（元/kg，INV-3）
  settlementStatus?: string // 结算状态 UNSETTLED/SETTLED（阶段 4 结算）
  remark?: string
  createTime?: string
}

/** 计件明细列表查询 */
export interface ProductionLaborDetailPageReqVO {
  pageNo: number
  pageSize: number
  productionRecordId?: number
  employeeId?: number
  processTypeId?: number
  settlementStatus?: string
}

/** 计件明细汇总行（BE-4.3 summary 端点：按员工/日期/批次/工序汇总数量、金额） */
export interface ProductionLaborDetailSummary {
  employeeId?: number
  employeeName?: string
  productionDate?: string
  processTypeId?: number
  processTypeName?: string
  quantity?: string // 汇总数量（DECIMAL 字符串）
  amount?: string // 汇总金额（DECIMAL 字符串）
}

/** 计件明细汇总查询 */
export interface ProductionLaborDetailSummaryReqVO {
  employeeId?: number
  processTypeId?: number
  settlementStatus?: string
  productionDateStart?: string
  productionDateEnd?: string
}

// 生产记录 API（后端路径 /fruit/production-record）
export const ProductionRecordApi = {
  // 查询生产记录分页
  getProductionRecordPage: async (params: ProductionRecordPageReqVO) => {
    return await request.get({ url: `/fruit/production-record/page`, params })
  },

  // 查询生产记录详情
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
  confirmProductionRecord: async (id: number) => {
    return await request.post({ url: `/fruit/production-record/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，冲回投入流水与计件明细）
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

  // 查询计件明细详情（打印用，BE-8.1 新增；权限 fruit:production-labor-detail:query-amount 控制单价）
  getProductionLaborDetail: async (id: number) => {
    return await request.get({ url: `/fruit/production-labor-detail/get?id=` + id })
  },

  // 查询计件明细汇总（按员工/日期/工序，数量+金额；权限 fruit:production-labor-detail:query）
  getProductionLaborDetailSummary: async (params: ProductionLaborDetailSummaryReqVO) => {
    return await request.get({ url: `/fruit/production-labor-detail/summary`, params })
  },
}

import request from '@/config/axios'

/** 成品出库 FIFO 候选批次（后端 CandidateBatchRespVO：按入库时间升序，最久在前） */
export interface CandidateBatch {
  batchId: number // 批次编号
  batchNo: string // 批次号
  inboundTime: string // 该批次最早入库时间（FIFO 排序键）
  quantity: number | string // 当前可用余额（kg）；后端 BigDecimal 无 ToStringSerializer，可能为 number
}

/** 成品出库明细行（fruit_product_outbound_item） */
export interface ProductOutboundItem {
  id?: number // 明细编号
  productId: number // 成品 SKU（category 须为 FINISHED，INV-24/25）
  batchId?: number // 实际出库批次（FIFO 解析或人工选批，D25；不传则 confirm 时按 FIFO 默认）
  quantity: string // 出库数量 kg（DECIMAL(12,3)，字符串传输防精度丢失）
  remark?: string // 备注
}

/** 成品出库单（fruit_product_outbound） */
export interface ProductOutbound {
  id?: number // 编号
  outboundNo?: string // 出库单号（后端按 PRODUCT_OUTBOUND 规则生成，前端不传）
  warehouseId?: number // 出库仓库（须为产品库 PRODUCT，INV-22）
  locationId?: number // 出库库位（须属于所选仓库）
  outboundTime?: string // 出库时间
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 撤销确认原因
  remark?: string // 备注
  items?: ProductOutboundItem[] // 明细（多 SKU，每行选批次）
  createTime?: string // 创建时间
}

// 成品出库 API（后端路径 /fruit/product-outbound，阶段 5 BE-5.3）
export const ProductOutboundApi = {
  // 查询出库单分页
  getProductOutboundPage: async (params: any) => {
    return await request.get({ url: `/fruit/product-outbound/page`, params })
  },

  // 查询出库单详情（含明细）
  getProductOutbound: async (id: number) => {
    return await request.get({ url: `/fruit/product-outbound/get?id=` + id })
  },

  // 新建出库草稿
  createProductOutbound: async (data: ProductOutbound) => {
    return await request.post({ url: `/fruit/product-outbound/create`, data })
  },

  // 修改出库草稿（仅 DRAFT 态可改，确认后走撤销确认）
  updateProductOutbound: async (data: ProductOutbound) => {
    return await request.put({ url: `/fruit/product-outbound/update`, data })
  },

  // 删除出库草稿
  deleteProductOutbound: async (id: number) => {
    return await request.delete({ url: `/fruit/product-outbound/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，FIFO 解析批次，写出库流水+余额+行锁防负库存；id 走 query，只传 id）
  confirmProductOutbound: async (id: number) => {
    return await request.post({ url: `/fruit/product-outbound/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，ADJUST 正数冲回余额；id 走 query，可选传 cancelReason）
  cancelProductOutbound: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/product-outbound/cancel`, params })
  },

  // FIFO 候选批次（按产品入库时间升序，返回可用批次+余额；productId 必填，warehouseId/locationId 可选）
  getCandidateBatches: async (params: {
    productId: number
    warehouseId?: number
    locationId?: number
  }) => {
    return await request.get({ url: `/fruit/product-outbound/candidate-batches`, params })
  },
}

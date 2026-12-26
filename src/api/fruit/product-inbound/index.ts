import request from '@/config/axios'

/** 成品入库明细行（fruit_product_inbound_item） */
export interface ProductInboundItem {
  id?: number // 明细编号
  productId: number // 成品 SKU（category 须为 FINISHED，INV-24/25）
  quantity: string // 入库数量 kg（DECIMAL(12,3)，字符串；前端按产品单位录入后 toKg 换算为 kg）
  remark?: string // 备注
}

/** 成品入库单（fruit_product_inbound） */
export interface ProductInbound {
  id?: number // 编号
  inboundNo?: string // 入库单号（后端按 PRODUCT_INBOUND 规则生成，前端不传）
  batchId?: number // 生产批次（单批次，INV-21）
  warehouseId?: number // 入库仓库（须为产品库 PRODUCT，INV-22）
  locationId?: number // 入库库位（须属于所选仓库）
  inboundTime?: string // 入库时间（独立记录，FIFO 依据，D18）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 撤销确认原因
  remark?: string // 备注
  items?: ProductInboundItem[] // 明细（多 SKU）
  createTime?: string // 创建时间
}

// 成品入库 API（后端路径 /fruit/product-inbound，阶段 5 BE-5.2）
export const ProductInboundApi = {
  // 查询入库单分页
  getProductInboundPage: async (params: any) => {
    return await request.get({ url: `/fruit/product-inbound/page`, params })
  },

  // 查询入库单详情（含明细）
  getProductInbound: async (id: number) => {
    return await request.get({ url: `/fruit/product-inbound/get?id=` + id })
  },

  // 新建入库草稿
  createProductInbound: async (data: ProductInbound) => {
    return await request.post({ url: `/fruit/product-inbound/create`, data })
  },

  // 修改入库草稿（仅 DRAFT 态可改，确认后走撤销确认）
  updateProductInbound: async (data: ProductInbound) => {
    return await request.put({ url: `/fruit/product-inbound/update`, data })
  },

  // 删除入库草稿
  deleteProductInbound: async (id: number) => {
    return await request.delete({ url: `/fruit/product-inbound/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，写成品入库流水+余额；id 走 query，只传 id）
  confirmProductInbound: async (id: number) => {
    return await request.post({ url: `/fruit/product-inbound/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，冲回流水+余额；id 走 query，可选传 cancelReason）
  cancelProductInbound: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/product-inbound/cancel`, params })
  },
}

import request from '@/config/axios'

/** FIFO 候选批次（复用阶段5逻辑） */
export interface CandidateBatch {
  batchId: number // 批次编号
  batchNo: string // 批次号
  inboundTime: string // 该批次最早入库时间（FIFO 排序键）
  quantity: number | string // 当前可用余额（kg）
}

/** 发货明细行（fruit_delivery_order_item） */
export interface DeliveryOrderItem {
  id?: number // 明细编号
  productId: number // 产品快照
  batchId?: number // 实际出库批次（FIFO 解析或人工选批）
  quantity: string // 发货数量（kg，DECIMAL(12,3)，字符串传输）
  weight: string // 重量（kg，DECIMAL(12,3)）
  unitPrice: string // 单价快照（取订单明细单价，元/kg，DECIMAL(12,4)）
  amount: string // 金额 = quantity × unitPrice
}

/** 发货单（fruit_delivery_order）：warehouse/location 为表头级，整单从单一成品库/库位出库（决策 D33） */
export interface DeliveryOrder {
  id?: number // 编号
  deliveryNo?: string // 发货单号（后端按 SALES_DELIVERY 规则生成，前端不传）
  type?: string // 类型 NORMAL_SALE/SAMPLE/INTERNAL/SCRAP/SUPPLIER_RETURN
  customerId?: number // 客户（NORMAL_SALE 必填）
  supplierId?: number // 供应商（SUPPLIER_RETURN 必填）
  salesOrderId?: number // 关联销售订单
  warehouseId?: number // 出库仓库（产品库）
  locationId?: number // 出库库位
  deliveryTime?: string // 发货时间
  totalAmount?: string // 发货总金额（由明细汇总）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 取消原因
  driverName?: string // 司机姓名
  driverPhone?: string // 司机电话
  vehicleNo?: string // 车牌号
  remark?: string // 备注
  items?: DeliveryOrderItem[] // 明细
  createTime?: string // 创建时间
}

// 发货管理 API（后端路径 /fruit/delivery-order，阶段 6 BE-6.3）
export const DeliveryOrderApi = {
  // 查询发货单分页
  getDeliveryOrderPage: async (params: any) => {
    return await request.get({ url: `/fruit/delivery-order/page`, params })
  },

  // 查询发货单详情（含明细）
  getDeliveryOrder: async (id: number) => {
    return await request.get({ url: `/fruit/delivery-order/get?id=` + id })
  },

  // 新建发货草稿
  createDeliveryOrder: async (data: DeliveryOrder) => {
    return await request.post({ url: `/fruit/delivery-order/create`, data })
  },

  // 修改发货草稿（仅 DRAFT 态可改，确认后走取消）
  updateDeliveryOrder: async (data: DeliveryOrder) => {
    return await request.put({ url: `/fruit/delivery-order/update`, data })
  },

  // 删除发货草稿（仅 DRAFT 可删）
  deleteDeliveryOrder: async (id: number) => {
    return await request.delete({ url: `/fruit/delivery-order/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，扣库存+生成应收；id 走 query，只传 id）
  confirmDeliveryOrder: async (id: number) => {
    return await request.post({ url: `/fruit/delivery-order/confirm`, params: { id } })
  },

  // 取消（CONFIRMED→CANCELLED，冲回库存+应收调整；id 走 query，传 id + cancelReason）
  cancelDeliveryOrder: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/delivery-order/cancel`, params })
  },

  // FIFO 候选批次（按产品入库时间升序，最久在前；productId 必填，warehouseId/locationId 可选）
  getCandidateBatches: async (params: {
    productId: number
    warehouseId?: number
    locationId?: number
    salesOrderId?: number
  }) => {
    return await request.get({ url: `/fruit/delivery-order/candidate-batches`, params })
  },
}

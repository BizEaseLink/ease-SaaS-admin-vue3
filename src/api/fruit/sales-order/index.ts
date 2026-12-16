import request from '@/config/axios'

/** 销售订单明细行（fruit_sales_order_item） */
export interface SalesOrderItem {
  id?: number // 明细编号
  productId: number // 产品快照（FINISHED，INV-24）
  quantity: string // 数量 kg（DECIMAL(12,3)，字符串传输防精度丢失）
  unitPrice: string // 单价 元/kg（DECIMAL(12,4)，手工录入）
  amount: string // 金额 = quantity × unitPrice（后端重算）
  deliveredQuantity: string // 已发货数量（累计，只读回显）
  remark?: string // 备注
}

/** 销售订单（fruit_sales_order） */
export interface SalesOrder {
  id?: number // 编号
  orderNo?: string // 订单号（后端按 SALES_ORDER 规则生成，前端不传）
  customerId?: number // 客户（fruit_customer）
  orderTime?: string // 下单时间
  orderAmount?: string // 订单总金额（由明细汇总，后端重算）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 取消原因
  remark?: string // 备注
  items?: SalesOrderItem[] // 明细（多 SKU）
  createTime?: string // 创建时间
}

// 销售订单 API（后端路径 /fruit/sales-order，阶段 6 BE-6.2）
export const SalesOrderApi = {
  // 查询销售订单分页
  getSalesOrderPage: async (params: any) => {
    return await request.get({ url: `/fruit/sales-order/page`, params })
  },

  // 查询销售订单详情（含明细）
  getSalesOrder: async (id: number) => {
    return await request.get({ url: `/fruit/sales-order/get?id=` + id })
  },

  // 新建销售订单草稿
  createSalesOrder: async (data: SalesOrder) => {
    return await request.post({ url: `/fruit/sales-order/create`, data })
  },

  // 修改销售订单草稿（仅 DRAFT 态可改，确认后走取消）
  updateSalesOrder: async (data: SalesOrder) => {
    return await request.put({ url: `/fruit/sales-order/update`, data })
  },

  // 删除销售订单草稿（仅 DRAFT 可删）
  deleteSalesOrder: async (id: number) => {
    return await request.delete({ url: `/fruit/sales-order/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，汇总明细金额，校验客户/产品/数量/单价；id 走 query，只传 id）
  confirmSalesOrder: async (id: number) => {
    return await request.post({ url: `/fruit/sales-order/confirm`, params: { id } })
  },

  // 取消（DRAFT→CANCELLED，需填取消原因；id 走 query，传 id + cancelReason）
  cancelSalesOrder: async (id: number, cancelReason: string) => {
    return await request.post({ url: `/fruit/sales-order/cancel`, params: { id, cancelReason } })
  },
}

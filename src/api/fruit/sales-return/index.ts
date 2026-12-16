import request from '@/config/axios'

/** 退货明细行（fruit_sales_return_item） */
export interface SalesReturnItem {
  id?: number // 明细编号
  productId: number // 产品快照
  batchId?: number // 退货回库批次（沿用原发货批次，追溯）
  quantity: string // 退货数量（kg，DECIMAL(12,3)，字符串传输）
  unitPrice: string // 单价快照（取原发货明细单价，元/kg，DECIMAL(12,4)）
  amount: string // 金额 = quantity × unitPrice
}

/** 退货单（fruit_sales_return） */
export interface SalesReturn {
  id?: number // 编号
  returnNo?: string // 退货单号（后端按 SALES_RETURN 规则生成，前端不传）
  customerId?: number // 客户
  deliveryId?: number // 关联原发货单
  warehouseId?: number // 退货入库仓库（产品库）
  locationId?: number // 退货入库库位
  returnAmount?: string // 退货金额（应收调整金额，元，DECIMAL(14,2)）
  returnTime?: string // 退货时间
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 取消原因
  remark?: string // 备注
  items?: SalesReturnItem[] // 明细
  createTime?: string // 创建时间
}

// 退货管理 API（后端路径 /fruit/sales-return，阶段 6 BE-6.6）
export const SalesReturnApi = {
  // 查询退货单分页
  getSalesReturnPage: async (params: any) => {
    return await request.get({ url: `/fruit/sales-return/page`, params })
  },

  // 查询退货单详情（含明细）
  getSalesReturn: async (id: number) => {
    return await request.get({ url: `/fruit/sales-return/get?id=` + id })
  },

  // 新建退货单（草稿）
  createSalesReturn: async (data: SalesReturn) => {
    return await request.post({ url: `/fruit/sales-return/create`, data })
  },

  // 修改退货单（仅 DRAFT 态可改）
  updateSalesReturn: async (data: SalesReturn) => {
    return await request.put({ url: `/fruit/sales-return/update`, data })
  },

  // 删除退货单（仅 DRAFT 可删）
  deleteSalesReturn: async (id: number) => {
    return await request.delete({ url: `/fruit/sales-return/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，库存回流+应收调整；id 走 query，只传 id）
  confirmSalesReturn: async (id: number) => {
    return await request.post({ url: `/fruit/sales-return/confirm`, params: { id } })
  },

  // 取消（CONFIRMED→CANCELLED，冲回库存+应收调整；id 走 query，传 id + cancelReason）
  cancelSalesReturn: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/sales-return/cancel`, params })
  },
}

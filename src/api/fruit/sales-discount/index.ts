import request from '@/config/axios'

/** 销售折让单（fruit_sales_discount） */
export interface SalesDiscount {
  id?: number // 编号
  discountNo?: string // 折让单号（后端按 SALES_DISCOUNT 规则生成，前端不传）
  customerId?: number // 客户
  deliveryId?: number // 关联发货单（→ 应收）
  discountAmount?: string // 折让金额（元，DECIMAL(14,2)，字符串传输）
  reason?: string // 折让原因
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  remark?: string // 备注
  createTime?: string // 创建时间
}

// 销售折让 API（后端路径 /fruit/sales-discount，阶段 6 BE-6.5）
export const SalesDiscountApi = {
  // 查询折让分页
  getSalesDiscountPage: async (params: any) => {
    return await request.get({ url: `/fruit/sales-discount/page`, params })
  },

  // 查询折让详情
  getSalesDiscount: async (id: number) => {
    return await request.get({ url: `/fruit/sales-discount/get?id=` + id })
  },

  // 新建折让单（草稿）
  createSalesDiscount: async (data: SalesDiscount) => {
    return await request.post({ url: `/fruit/sales-discount/create`, data })
  },

  // 修改折让单（仅 DRAFT 态可改）
  updateSalesDiscount: async (data: SalesDiscount) => {
    return await request.put({ url: `/fruit/sales-discount/update`, data })
  },

  // 删除折让单（仅 DRAFT 可删）
  deleteSalesDiscount: async (id: number) => {
    return await request.delete({ url: `/fruit/sales-discount/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，更新应收 discounted_amount；id 走 query，只传 id）
  confirmSalesDiscount: async (id: number) => {
    return await request.post({ url: `/fruit/sales-discount/confirm`, params: { id } })
  },

  // 取消（DRAFT→CANCELLED；id 走 query，传 id + cancelReason）
  cancelSalesDiscount: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/sales-discount/cancel`, params })
  },
}

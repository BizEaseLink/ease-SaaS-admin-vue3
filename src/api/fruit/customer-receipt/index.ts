import request from '@/config/axios'

/** 收款核销分配行（fruit_receipt_allocation） */
export interface ReceiptAllocation {
  id?: number // 分配编号
  receivableId: number // 应收单编号
  allocatedAmount: string // 本次核销金额（元，DECIMAL(14,2)，字符串传输）
}

/** 客户收款单（fruit_customer_receipt） */
export interface CustomerReceipt {
  id?: number // 编号
  receiptNo?: string // 收款单号（后端按 CUSTOMER_RECEIPT 规则生成，前端不传）
  customerId?: number // 客户
  receiptAmount: string // 实收金额（元，DECIMAL(14,2)，字符串传输）
  receiptTime?: string // 收款时间
  allocatedAmount?: string // 已核销分配合计（元）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 取消原因
  remark?: string // 备注
  allocations?: ReceiptAllocation[] // 核销分配明细
  createTime?: string // 创建时间
}

// 收款核销 API（后端路径 /fruit/customer-receipt，阶段 6 BE-6.4）
export const CustomerReceiptApi = {
  // 查询收款单分页
  getCustomerReceiptPage: async (params: any) => {
    return await request.get({ url: `/fruit/customer-receipt/page`, params })
  },

  // 查询收款单详情（含核销分配）
  getCustomerReceipt: async (id: number) => {
    return await request.get({ url: `/fruit/customer-receipt/get?id=` + id })
  },

  // 新建收款单（草稿）
  createCustomerReceipt: async (data: CustomerReceipt) => {
    return await request.post({ url: `/fruit/customer-receipt/create`, data })
  },

  // 修改收款单（仅 DRAFT 态可改）
  updateCustomerReceipt: async (data: CustomerReceipt) => {
    return await request.put({ url: `/fruit/customer-receipt/update`, data })
  },

  // 删除收款单（仅 DRAFT 可删）
  deleteCustomerReceipt: async (id: number) => {
    return await request.delete({ url: `/fruit/customer-receipt/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，核销分配写入应收；id 走 query，只传 id）
  confirmCustomerReceipt: async (id: number) => {
    return await request.post({ url: `/fruit/customer-receipt/confirm`, params: { id } })
  },

  // 取消（CONFIRMED→CANCELLED，冲回核销；id 走 query，传 id + cancelReason）
  cancelCustomerReceipt: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/customer-receipt/cancel`, params })
  },

  // 手工核销（校验核销合计 ≤ 实收、单条 ≤ 应收可核销余额；确认时调用）
  allocateCustomerReceipt: async (data: {
    receiptId: number
    allocations: ReceiptAllocation[]
  }) => {
    return await request.post({ url: `/fruit/customer-receipt/allocate`, data })
  },

  // 自动分配（按最早应收优先，返回建议分配方案，前端确认后保存）
  autoAllocateCustomerReceipt: async (params: {
    receiptId: number
    amount: string
  }) => {
    return await request.post({ url: `/fruit/customer-receipt/auto-allocate`, params })
  },
}

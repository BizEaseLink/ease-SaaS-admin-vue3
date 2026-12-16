import request from '@/config/axios'

/** 应收记录（fruit_accounts_receivable） */
export interface AccountsReceivable {
  id?: number // 编号
  arNo?: string // 应收单号
  deliveryId?: number // 来源发货单
  customerId?: number // 客户快照
  originalAmount?: string // 原始应收金额（= 发货金额）
  discountedAmount?: string // 已确认折让合计
  adjustedAmount?: string // 已确认应收调整（退货等冲减）合计
  allocatedAmount?: string // 已核销收款合计
  balanceAmount?: string // 应收余额 = 原始 − 折让 − 调整 − 核销
  status?: string // 状态 OPEN/PARTIAL/FULLY_SETTLED
  createTime?: string // 创建时间
}

// 应收 API（后端路径 /fruit/accounts-receivable，阶段 6 BE-6.7）
export const AccountsReceivableApi = {
  // 查询应收分页（不含金额，权限 fruit:accounts-receivable:query）
  getAccountsReceivablePage: async (params: any) => {
    return await request.get({ url: `/fruit/accounts-receivable/page`, params })
  },

  // 查询应收分页（含金额，权限 fruit:accounts-receivable:query-amount）
  getAccountsReceivablePageAmount: async (params: any) => {
    return await request.get({ url: `/fruit/accounts-receivable/page-amount`, params })
  },
}

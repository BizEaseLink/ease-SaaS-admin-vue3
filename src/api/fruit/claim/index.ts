import request from '@/config/axios'

/** 客户质量索赔单（fruit_claim） */
export interface Claim {
  id?: number // 编号
  claimNo?: string // 索赔单号（后端按 CLAIM 规则生成，前端不传）
  customerId?: number // 客户
  orderId?: number // 关联订单（可空）
  deliveryId?: number // 关联发货单（可空）
  productId?: number // 产品（可空）
  batchId?: number // 批次（可空）
  reason?: string // 问题原因
  claimAmount?: string // 索赔金额（元，DECIMAL(14,2)，字符串传输）
  handleType?: string // 处理方式（字典：单独赔偿/冲减应收等）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  evidenceUrl?: string // 证据附件
  remark?: string // 备注
  createTime?: string // 创建时间
}

// 索赔 API（后端路径 /fruit/claim，阶段 6 BE-6.5）
export const ClaimApi = {
  // 查询索赔分页
  getClaimPage: async (params: any) => {
    return await request.get({ url: `/fruit/claim/page`, params })
  },

  // 查询索赔详情
  getClaim: async (id: number) => {
    return await request.get({ url: `/fruit/claim/get?id=` + id })
  },

  // 新建索赔单（草稿）
  createClaim: async (data: Claim) => {
    return await request.post({ url: `/fruit/claim/create`, data })
  },

  // 修改索赔单（仅 DRAFT 态可改）
  updateClaim: async (data: Claim) => {
    return await request.put({ url: `/fruit/claim/update`, data })
  },

  // 删除索赔单（仅 DRAFT 可删）
  deleteClaim: async (id: number) => {
    return await request.delete({ url: `/fruit/claim/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED；id 走 query，只传 id）
  confirmClaim: async (id: number) => {
    return await request.post({ url: `/fruit/claim/confirm`, params: { id } })
  },

  // 取消（DRAFT→CANCELLED；id 走 query，传 id + cancelReason）
  cancelClaim: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/claim/cancel`, params })
  },
}

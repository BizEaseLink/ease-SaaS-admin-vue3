import request from '@/config/axios'

/** 索赔赔偿付款（fruit_claim_payment） */
export interface ClaimPayment {
  id?: number // 编号
  paymentNo?: string // 付款单号（后端按 CLAIM_PAYMENT 规则生成，前端不传）
  claimId?: number // 关联索赔单
  paymentAmount?: string // 实际付款金额（元，DECIMAL(14,2)，字符串传输）
  paymentTime?: string // 付款时间
  payMethod?: string // 付款方式（字典）
  remark?: string // 备注
}

// 索赔赔偿付款 API（后端端点挂在 ClaimController 下，阶段 6 BE-6.5）
export const ClaimPaymentApi = {
  // 登记赔偿付款（后端实际端点 POST /fruit/claim/payment，无独立 claim-payment 控制器）
  createClaimPayment: async (data: ClaimPayment) => {
    return await request.post({ url: `/fruit/claim/payment`, data })
  },

  // 查询索赔下的付款列表（后端无独立 list 端点，付款随索赔详情 payments 返回，复用索赔详情）
  getClaimPaymentList: async (claimId: number) => {
    return await request.get({ url: `/fruit/claim/get?id=` + claimId })
  },
}

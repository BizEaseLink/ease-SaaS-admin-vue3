import request from '@/config/axios'

/** 收付款结算账户信息 */
export interface SettlementAccount {
          id: number; // 编号
          code?: string; // 账户编码
          name?: string; // 账户名称（如 现金/微信/工行尾号1234）
          accountNo: string; // 账号/卡号（可空）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 收付款结算账户 API
export const SettlementAccountApi = {
  // 查询收付款结算账户分页
  getSettlementAccountPage: async (params: any) => {
    return await request.get({ url: `/fruit/settlement-account/page`, params })
  },

  // 查询收付款结算账户详情
  getSettlementAccount: async (id: number) => {
    return await request.get({ url: `/fruit/settlement-account/get?id=` + id })
  },

  // 新增收付款结算账户
  createSettlementAccount: async (data: SettlementAccount) => {
    return await request.post({ url: `/fruit/settlement-account/create`, data })
  },

  // 修改收付款结算账户
  updateSettlementAccount: async (data: SettlementAccount) => {
    return await request.put({ url: `/fruit/settlement-account/update`, data })
  },

  // 删除收付款结算账户
  deleteSettlementAccount: async (id: number) => {
    return await request.delete({ url: `/fruit/settlement-account/delete?id=` + id })
  },

  /** 批量删除收付款结算账户 */
  deleteSettlementAccountList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/settlement-account/delete-list?ids=${ids.join(',')}` })
  },

  // 导出收付款结算账户 Excel
  exportSettlementAccount: async (params) => {
    return await request.download({ url: `/fruit/settlement-account/export-excel`, params })
  }
}
import request from '@/config/axios'

/** 客户信息 */
export interface Customer {
          id: number; // 编号
          code?: string; // 客户编码
          name?: string; // 客户名称
          contactName: string; // 联系人
          contactMobile: string; // 联系电话
          address: string; // 地址
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 客户 API
export const CustomerApi = {
  // 查询客户分页
  getCustomerPage: async (params: any) => {
    return await request.get({ url: `/fruit/customer/page`, params })
  },

  // 查询客户详情
  getCustomer: async (id: number) => {
    return await request.get({ url: `/fruit/customer/get?id=` + id })
  },

  // 新增客户
  createCustomer: async (data: Customer) => {
    return await request.post({ url: `/fruit/customer/create`, data })
  },

  // 修改客户
  updateCustomer: async (data: Customer) => {
    return await request.put({ url: `/fruit/customer/update`, data })
  },

  // 删除客户
  deleteCustomer: async (id: number) => {
    return await request.delete({ url: `/fruit/customer/delete?id=` + id })
  },

  // 查询客户简单列表（下拉选项用）
  getCustomerSimpleList: async () => {
    return await request.get({ url: `/fruit/customer/simple-list` })
  },

  /** 批量删除客户 */
  deleteCustomerList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/customer/delete-list?ids=${ids.join(',')}` })
  },

  // 导出客户 Excel
  exportCustomer: async (params) => {
    return await request.download({ url: `/fruit/customer/export-excel`, params })
  }
}
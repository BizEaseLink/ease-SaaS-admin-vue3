import request from '@/config/axios'

/** 供应商信息 */
export interface Supplier {
          id: number; // 编号
          code?: string; // 供应商编码
          name?: string; // 供应商名称
          contactName: string; // 联系人
          contactMobile: string; // 联系电话
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 供应商 API
export const SupplierApi = {
  // 查询供应商分页
  getSupplierPage: async (params: any) => {
    return await request.get({ url: `/fruit/supplier/page`, params })
  },

  // 查询供应商详情
  getSupplier: async (id: number) => {
    return await request.get({ url: `/fruit/supplier/get?id=` + id })
  },

  // 新增供应商
  createSupplier: async (data: Supplier) => {
    return await request.post({ url: `/fruit/supplier/create`, data })
  },

  // 修改供应商
  updateSupplier: async (data: Supplier) => {
    return await request.put({ url: `/fruit/supplier/update`, data })
  },

  // 删除供应商
  deleteSupplier: async (id: number) => {
    return await request.delete({ url: `/fruit/supplier/delete?id=` + id })
  },

  /** 批量删除供应商 */
  deleteSupplierList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/supplier/delete-list?ids=${ids.join(',')}` })
  },

  // 导出供应商 Excel
  exportSupplier: async (params) => {
    return await request.download({ url: `/fruit/supplier/export-excel`, params })
  },

  // 下拉选项（验收单选供应商）
  getSupplierSimpleList: async () => {
    return await request.get({ url: `/fruit/supplier/simple-list` })
  }
}
import request from '@/config/axios'

/** 计件默认单价信息 */
export interface PieceworkPrice {
          id: number; // 编号
          fruitTypeId?: number; // 水果品种编号（fruit_type.id）
          processTypeId?: number; // 工序编号（fruit_process_type.id）
          unitPrice?: number | string; // 默认单价（元/kg，DECIMAL(12,4)）；响应为字符串（INV-1），提交时前端转回字符串
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 计件默认单价 API
export const PieceworkPriceApi = {
  // 查询计件默认单价分页
  getPieceworkPricePage: async (params: any) => {
    return await request.get({ url: `/fruit/piecework-price/page`, params })
  },

  // 查询计件默认单价详情
  getPieceworkPrice: async (id: number) => {
    return await request.get({ url: `/fruit/piecework-price/get?id=` + id })
  },

  // 新增计件默认单价
  createPieceworkPrice: async (data: PieceworkPrice) => {
    return await request.post({ url: `/fruit/piecework-price/create`, data })
  },

  // 修改计件默认单价
  updatePieceworkPrice: async (data: PieceworkPrice) => {
    return await request.put({ url: `/fruit/piecework-price/update`, data })
  },

  // 删除计件默认单价
  deletePieceworkPrice: async (id: number) => {
    return await request.delete({ url: `/fruit/piecework-price/delete?id=` + id })
  },

  /** 批量删除计件默认单价 */
  deletePieceworkPriceList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/piecework-price/delete-list?ids=${ids.join(',')}` })
  },

  // 导出计件默认单价 Excel
  exportPieceworkPrice: async (params) => {
    return await request.download({ url: `/fruit/piecework-price/export-excel`, params })
  }
}
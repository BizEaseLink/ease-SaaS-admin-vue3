import request from '@/config/axios'

/** 仓库信息 */
export interface Warehouse {
          id: number; // 编号
          code?: string; // 仓库编码
          name?: string; // 仓库名称（如 成品仓/原料仓）
          type?: string; // 仓库类型 RAW 原料库 / PRODUCT 产品库（字典 FRUIT_WAREHOUSE_TYPE）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 仓库 API
export const WarehouseApi = {
  // 查询仓库分页
  getWarehousePage: async (params: any) => {
    return await request.get({ url: `/fruit/warehouse/page`, params })
  },

  // 查询仓库详情
  getWarehouse: async (id: number) => {
    return await request.get({ url: `/fruit/warehouse/get?id=` + id })
  },

  // 新增仓库
  createWarehouse: async (data: Warehouse) => {
    return await request.post({ url: `/fruit/warehouse/create`, data })
  },

  // 修改仓库
  updateWarehouse: async (data: Warehouse) => {
    return await request.put({ url: `/fruit/warehouse/update`, data })
  },

  // 删除仓库
  deleteWarehouse: async (id: number) => {
    return await request.delete({ url: `/fruit/warehouse/delete?id=` + id })
  },

  /** 批量删除仓库 */
  deleteWarehouseList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/warehouse/delete-list?ids=${ids.join(',')}` })
  },

  // 导出仓库 Excel
  exportWarehouse: async (params) => {
    return await request.download({ url: `/fruit/warehouse/export-excel`, params })
  },
  // 下拉选项（联动下拉/名称列映射用；后端返回 { id, code, name, ... }；type 传 RAW 只返回原料库）
  getWarehouseSimpleList: async (type?: string) => {
    return await request.get({ url: `/fruit/warehouse/simple-list`, params: type ? { type } : {} })
  },
}

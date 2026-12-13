import request from '@/config/axios'

/** 库位/冰库分区信息 */
export interface WarehouseLocation {
          id: number; // 编号
          warehouseId?: number; // 仓库编号（fruit_warehouse.id）
          code?: string; // 库位编码（仓库内唯一）
          name?: string; // 库位名称（如 一号冰库 A 区）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 库位/冰库分区 API
export const WarehouseLocationApi = {
  // 查询库位/冰库分区分页
  getWarehouseLocationPage: async (params: any) => {
    return await request.get({ url: `/fruit/warehouse-location/page`, params })
  },

  // 查询库位/冰库分区详情
  getWarehouseLocation: async (id: number) => {
    return await request.get({ url: `/fruit/warehouse-location/get?id=` + id })
  },

  // 新增库位/冰库分区
  createWarehouseLocation: async (data: WarehouseLocation) => {
    return await request.post({ url: `/fruit/warehouse-location/create`, data })
  },

  // 修改库位/冰库分区
  updateWarehouseLocation: async (data: WarehouseLocation) => {
    return await request.put({ url: `/fruit/warehouse-location/update`, data })
  },

  // 删除库位/冰库分区
  deleteWarehouseLocation: async (id: number) => {
    return await request.delete({ url: `/fruit/warehouse-location/delete?id=` + id })
  },

  /** 批量删除库位/冰库分区 */
  deleteWarehouseLocationList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/warehouse-location/delete-list?ids=${ids.join(',')}` })
  },

  // 导出库位/冰库分区 Excel
  exportWarehouseLocation: async (params) => {
    return await request.download({ url: `/fruit/warehouse-location/export-excel`, params })
  },

  // 下拉选项（库存查询四维筛选；warehouseType 传 RAW 只返回原料库的库位）
  getWarehouseLocationSimpleList: async (warehouseType?: string) => {
    return await request.get({ url: `/fruit/warehouse-location/simple-list`, params: warehouseType ? { warehouseType } : {} })
  }
}
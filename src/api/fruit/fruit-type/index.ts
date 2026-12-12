import request from '@/config/axios'

/** 水果品种信息 */
export interface Type {
          id: number; // 编号
          code?: string; // 品种编码
          name?: string; // 品种名称（如 菠萝/芒果）
          batchIntervalDays?: number; // 批次推荐间隔天数（自然日，INV-12 可配置）
          status?: number; // 状态（0开启 1停用）
          remark?: string; // 备注
  }

// 水果品种 API
export const TypeApi = {
  // 查询水果品种分页
  getTypePage: async (params: any) => {
    return await request.get({ url: `/fruit/fruit-type/page`, params })
  },

  // 查询水果品种详情
  getType: async (id: number) => {
    return await request.get({ url: `/fruit/fruit-type/get?id=` + id })
  },

  // 新增水果品种
  createType: async (data: Type) => {
    return await request.post({ url: `/fruit/fruit-type/create`, data })
  },

  // 修改水果品种
  updateType: async (data: Type) => {
    return await request.put({ url: `/fruit/fruit-type/update`, data })
  },

  // 删除水果品种
  deleteType: async (id: number) => {
    return await request.delete({ url: `/fruit/fruit-type/delete?id=` + id })
  },

  /** 批量删除水果品种 */
  deleteTypeList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/fruit-type/delete-list?ids=${ids.join(',')}` })
  },

  // 导出水果品种 Excel
  exportType: async (params) => {
    return await request.download({ url: `/fruit/fruit-type/export-excel`, params })
  },
  // 下拉选项（联动下拉/名称列映射用；后端返回 { id, code, name, ... }）
  getTypeSimpleList: async () => {
    return await request.get({ url: `/fruit/fruit-type/simple-list` })
  },
}

import request from '@/config/axios'

/** 工序字典信息 */
export interface ProcessType {
          id: number; // 编号
          code?: string; // 工序编码（如 PEEL_CORE）
          name?: string; // 工序名称（如 去皮去心）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
  }

// 工序字典 API
export const ProcessTypeApi = {
  // 查询工序字典分页
  getProcessTypePage: async (params: any) => {
    return await request.get({ url: `/fruit/process-type/page`, params })
  },

  // 查询工序字典详情
  getProcessType: async (id: number) => {
    return await request.get({ url: `/fruit/process-type/get?id=` + id })
  },

  // 新增工序字典
  createProcessType: async (data: ProcessType) => {
    return await request.post({ url: `/fruit/process-type/create`, data })
  },

  // 修改工序字典
  updateProcessType: async (data: ProcessType) => {
    return await request.put({ url: `/fruit/process-type/update`, data })
  },

  // 删除工序字典
  deleteProcessType: async (id: number) => {
    return await request.delete({ url: `/fruit/process-type/delete?id=` + id })
  },

  /** 批量删除工序字典 */
  deleteProcessTypeList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/process-type/delete-list?ids=${ids.join(',')}` })
  },

  // 导出工序字典 Excel
  exportProcessType: async (params) => {
    return await request.download({ url: `/fruit/process-type/export-excel`, params })
  },
  // 下拉选项（联动下拉/名称列映射用；后端返回 { id, code, name, ... }）
  getProcessTypeSimpleList: async () => {
    return await request.get({ url: `/fruit/process-type/simple-list` })
  },
}

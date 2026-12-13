import request from '@/config/axios'

/** 员工档案（不登录）信息 */
export interface Employee {
          id: number; // 编号
          code?: string; // 员工编码
          name?: string; // 员工姓名
          mobile: string; // 手机号
          status?: number; // 状态（0开启 1停用；停用不影响历史工资）
          remark: string; // 备注
  }

// 员工档案（不登录） API
export const EmployeeApi = {
  // 查询员工档案（不登录）分页
  getEmployeePage: async (params: any) => {
    return await request.get({ url: `/fruit/employee/page`, params })
  },

  // 查询员工档案（不登录）详情
  getEmployee: async (id: number) => {
    return await request.get({ url: `/fruit/employee/get?id=` + id })
  },

  // 查询员工档案（不登录）下拉
  getEmployeeSimpleList: async () => {
    return await request.get({ url: `/fruit/employee/simple-list` })
  },

  // 新增员工档案（不登录）
  createEmployee: async (data: Employee) => {
    return await request.post({ url: `/fruit/employee/create`, data })
  },

  // 修改员工档案（不登录）
  updateEmployee: async (data: Employee) => {
    return await request.put({ url: `/fruit/employee/update`, data })
  },

  // 删除员工档案（不登录）
  deleteEmployee: async (id: number) => {
    return await request.delete({ url: `/fruit/employee/delete?id=` + id })
  },

  /** 批量删除员工档案（不登录） */
  deleteEmployeeList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/employee/delete-list?ids=${ids.join(',')}` })
  },

  // 导出员工档案（不登录） Excel
  exportEmployee: async (params) => {
    return await request.download({ url: `/fruit/employee/export-excel`, params })
  }
}
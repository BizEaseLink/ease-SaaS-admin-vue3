import request from '@/config/axios'

/** Excel 导入类型（6 类基础资料 + 8 类单据/报表，与 ExcelImportTypeEnum 一致） */
export type ExcelImportTypeName =
  | 'SUPPLIER'
  | 'CUSTOMER'
  | 'EMPLOYEE'
  | 'PRODUCT'
  | 'WAREHOUSE'
  | 'WAREHOUSE_LOCATION'
  | 'RAW_RECEIPT'
  | 'PRODUCTION_RECORD'
  | 'LABOR_DETAIL'
  | 'PRODUCT_INBOUND'
  | 'PRODUCT_OUTBOUND'
  | 'SALES_DELIVERY'
  | 'ACCOUNTS_RECEIVABLE'
  | 'INVENTORY_TRANSACTION'

/** 单据/报表导出类型（BE-8.6） */
export type ExcelExportTypeName =
  | 'RAW_RECEIPT'
  | 'PRODUCTION_RECORD'
  | 'LABOR_DETAIL'
  | 'PRODUCT_INBOUND'
  | 'PRODUCT_OUTBOUND'
  | 'SALES_DELIVERY'
  | 'ACCOUNTS_RECEIVABLE'
  | 'INVENTORY_TRANSACTION'

/** 导入行级错误 */
export interface ExcelImportError {
  row: number // 物理行号（表头为第 1 行）
  field?: string // 出错字段中文名
  message: string // 错误原因
}

/** 导入结果 */
export interface ExcelImportResp {
  total: number
  successCount: number
  failCount: number
  errors: ExcelImportError[]
  notice?: string // 系统派生数据仅校验不写库等处理说明
}

/** Excel 导入导出 API */
export const ExcelApi = {
  /** 下载导入模板（xlsx blob） */
  downloadTemplate: async (type: ExcelImportTypeName) => {
    return await request.download({ url: '/fruit/excel/template', params: { type } })
  },

  /** 上传基础资料 Excel（返回 CommonResult 包装，页面取 .data） */
  importExcel: async (type: ExcelImportTypeName, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return await request.upload({ url: '/fruit/excel/import', params: { type }, data: formData })
  },

  /** 导出单据/报表 Excel（xlsx blob） */
  exportExcel: async (params: {
    type: ExcelExportTypeName
    startTime?: string
    endTime?: string
    status?: string
  }) => {
    return await request.download({ url: '/fruit/excel/export', params })
  }
}

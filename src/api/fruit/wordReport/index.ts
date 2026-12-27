import request from '@/config/axios'

/** Word 单据报告 API（客户对账表 / 出货单 / 检验报告 / 报价单） */
export interface CustomerStatementReq {
  customerId: number
  startDate: string
  endDate: string
  /** 要输出的明细章节：delivery / adjustment / payment，为空或 undefined 时全部输出 */
  sections?: string[]
  /** 要输出的汇总项：opening / delivery / adjustment / paid / closing，为空或 undefined 时全部输出 */
  summaryItems?: string[]
}

export interface CustomerStatementData {
  customerName?: string
  customerCode?: string
  contactName?: string
  contactMobile?: string
  address?: string
  startDate?: string
  endDate?: string
  openingBalance?: string | number
  deliveryAmount?: string | number
  returnAmount?: string | number
  discountAmount?: string | number
  paidAmount?: string | number
  closingBalance?: string | number
  totalWeight?: string | number
  totalPaidAmount?: string | number
  totalUnpaidAmount?: string | number
  deliveryLines?: Array<{
    deliveryDate?: string
    deliveryNo?: string
    orderNo?: string
    productName?: string
    productCode?: string
    spec?: string
    unit?: string
    quantity?: string | number
    unitPrice?: string | number
    amount?: string | number
    paidAmount?: string | number
    unpaidAmount?: string | number
    remark?: string
  }>
  adjustmentLines?: Array<{
    bizDate?: string
    bizNo?: string
    type?: string
    reason?: string
    amount?: string | number
  }>
  paymentLines?: Array<{
    receiptDate?: string
    receiptNo?: string
    receiptAmount?: string | number
    allocatedAmount?: string | number
    remark?: string
  }>
}

export interface DeliveryNoteData {
  deliveryNo?: string
  deliveryTime?: string
  orderNo?: string
  customerName?: string
  contactName?: string
  contactMobile?: string
  address?: string
  warehouseName?: string
  remark?: string
  totalAmount?: string | number
  totalWeight?: string | number
  /** 合计数量（按包装单位折算的件数） */
  totalQuantity?: string | number
  lines?: Array<{
    productCode?: string
    productName?: string
    spec?: string
    unit?: string
    /** 数量短单位名（箱/袋/件/筐/kg 等） */
    unitName?: string
    batchNo?: string
    /** 重量(kg)（系统基准） */
    quantity?: string | number
    /** 数量（包装件数） */
    packCount?: string | number
    unitPrice?: string | number
    amount?: string | number
  }>
}

export interface QuotationItem {
  /** 前端选择产品用，提交时剔除 */
  productId?: number
  /** 前端记录产品计量单位编码（kg/box_12_5...），提交时剔除 */
  unitCode?: string
  productName?: string
  spec?: string
  unit?: string
  /** 数量（包装件数） */
  quantity?: string | number
  /** 重量(kg) */
  weight?: string | number
  unitPrice?: string | number
  amount?: string | number
  remark?: string
}

export interface QuotationReq {
  quotationNo?: string
  quotationDate?: string
  validUntil?: string
  customerId?: number
  customerName?: string
  contactName?: string
  contactMobile?: string
  address?: string
  quoter?: string
  items: QuotationItem[]
  terms?: string
}

/** 报价单可选成品产品（含规格/单位） */
export interface QuotationProductOption {
  id: number
  code?: string
  name?: string
  spec?: string
  unit?: string
}

export const WordReportApi = {
  getTemplateFields: async () => {
    return await request.get<string[]>({ url: '/fruit/word-report/template-fields' })
  },
  /** 检验报告（内置或后端配置模板） */
  generateReport: async (data: Record<string, any>) => {
    return await request.download({ url: '/fruit/word-report/generate', data, method: 'POST' })
  },
  /** 检验报告（用户上传自有 .docx 模板，{{field}} 占位符） */
  generateInspectionReportWithTemplate: async (file: File, fields: Record<string, any>) => {
    return await request.upload({
      url: '/fruit/word-report/generate/inspection-upload',
      data: { file, fields: JSON.stringify(fields) },
      responseType: 'blob'
    })
  },
  getCustomerStatementData: async (params: CustomerStatementReq) => {
    return await request.get<CustomerStatementData>({ url: '/fruit/word-report/customer-statement/data', params })
  },
  generateCustomerStatement: async (data: CustomerStatementReq) => {
    return await request.download({ url: '/fruit/word-report/customer-statement/generate', data, method: 'POST' })
  },
  getDeliveryNoteData: async (params: { deliveryId: number }) => {
    return await request.get<DeliveryNoteData>({ url: '/fruit/word-report/delivery-note/data', params })
  },
  generateDeliveryNote: async (data: { deliveryId: number }) => {
    return await request.download({ url: '/fruit/word-report/delivery-note/generate', data, method: 'POST' })
  },
  getQuotationProductOptions: async () => {
    return await request.get<QuotationProductOption[]>({ url: '/fruit/word-report/product-options' })
  },
  generateQuotation: async (data: QuotationReq) => {
    return await request.download({ url: '/fruit/word-report/quotation/generate', data, method: 'POST' })
  },
  getRecordPage: async (params: WordReportRecordPageReq) => {
    return await request.get<{ list: WordReportRecord[]; total: number }>({
      url: '/fruit/word-report/record/page',
      params
    })
  },
  getRecord: async (id: number) => {
    return await request.get<WordReportRecord>({ url: '/fruit/word-report/record/get', params: { id } })
  },
  submitRecord: async (data: WordReportRecordSubmitReq) => {
    return await request.post<boolean>({ url: '/fruit/word-report/record/submit', data })
  },
  deleteRecord: async (id: number) => {
    return await request.delete({ url: '/fruit/word-report/record/delete', params: { id } })
  },
  downloadFromRecord: async (id: number) => {
    return await request.download({ url: '/fruit/word-report/record/download', params: { id }, method: 'POST' })
  }
}

export interface WordReportRecord {
  id: number
  reportType: string
  bizNo?: string
  title?: string
  customerId?: number
  customerName?: string
  paramsJson?: string
  dataJson?: string
  creator?: string
  createTime?: string
}

export interface WordReportRecordSubmitReq {
  reportType: string
  bizNo: string
  title?: string
  customerId?: number
  customerName?: string
  paramsJson?: string
  dataJson?: string
}

export interface WordReportRecordPageReq {
  pageNo: number
  pageSize: number
  reportType?: string
  bizNo?: string
  keyword?: string
  createTimeStart?: string
  createTimeEnd?: string
}

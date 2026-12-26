import request from '@/config/axios'

/** 打印任务创建参数（BE-8.3） */
export interface FruitPrintJobCreateReq {
  bizType?: string
  bizId?: number
  templateId: number
  templateVersion?: number
  printCount?: number
  data?: Record<string, any>
}

/** 批量打印任务创建参数 */
export interface FruitPrintJobBatchCreateReq {
  bizType?: string
  bizIds: number[]
  templateId: number
  templateVersion?: number
  printCount?: number
  data?: Record<string, any>
}

export interface FruitPrintJobResp {
  id: number
  bizType: string
  bizId?: number
  templateId: number
  templateVersion: number
  printCount: number
  status: string
  adapterType: string
  printTime?: string
  operator?: string
  createTime?: string
}

export interface FruitPrintRecordResp {
  id: number
  printJobId: number
  templateSnapshot: string
  dataSnapshot: string
  printCount: number
  printTime: string
  operator?: string
  createTime?: string
}

/** 标签打印 API（BE-8.3） */
export const LabelPrintApi = {
  pageJob: async (params: Record<string, any>) => {
    return await request.get({ url: '/fruit/print/job/page', params })
  },
  getJob: async (id: number) => {
    return await request.get({ url: '/fruit/print/job/get', params: { id } })
  },
  createJob: async (data: FruitPrintJobCreateReq) => {
    return await request.post({ url: '/fruit/print/job/create', data })
  },
  batchCreateJob: async (data: FruitPrintJobBatchCreateReq) => {
    return await request.post({ url: '/fruit/print/job/batch-create', data })
  },
  pageRecord: async (params: Record<string, any>) => {
    return await request.get({ url: '/fruit/print/record/page', params })
  },
  getRecord: async (id: number) => {
    return await request.get({ url: '/fruit/print/record/get', params: { id } })
  }
}

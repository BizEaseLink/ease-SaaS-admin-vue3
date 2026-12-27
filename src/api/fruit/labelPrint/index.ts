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

/** 待打印任务创建参数（一条 = 一张标签） */
export interface FruitPrintJobDraftCreateReq {
  bizType?: string
  bizId?: number
  labelTitle?: string
  templateId: number
  templateVersion?: number
  printCount?: number
  data?: Record<string, any>
}

/** 修改待打印任务参数 */
export interface FruitPrintJobUpdateReq {
  id: number
  labelTitle?: string
  printCount?: number
  data?: Record<string, any>
}

/** 执行待打印任务参数 */
export interface FruitPrintJobExecuteReq {
  id: number
  printCount?: number
  data?: Record<string, any>
  adapterType?: string
  dpi?: string
  command?: string
  deviceName?: string
}

export interface FruitPrintJobResp {
  id: number
  bizType: string
  bizId?: number
  labelTitle?: string
  templateId: number
  templateVersion: number
  printCount: number
  dataJson?: string
  status: string
  adapterType: string
  printDpi?: string
  printCommand?: string
  deviceName?: string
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
  adapterType?: string
  printDpi?: string
  printCommand?: string
  deviceName?: string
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
  draftCreateJob: async (items: FruitPrintJobDraftCreateReq[]) => {
    return await request.post({ url: '/fruit/print/job/draft-create', data: { items } })
  },
  updateJob: async (data: FruitPrintJobUpdateReq) => {
    return await request.put({ url: '/fruit/print/job/update', data })
  },
  executeJob: async (data: FruitPrintJobExecuteReq) => {
    return await request.post({ url: '/fruit/print/job/execute', data })
  },
  deleteJob: async (id: number) => {
    return await request.delete({ url: '/fruit/print/job/delete', params: { id } })
  },
  pageRecord: async (params: Record<string, any>) => {
    return await request.get({ url: '/fruit/print/record/page', params })
  },
  getRecord: async (id: number) => {
    return await request.get({ url: '/fruit/print/record/get', params: { id } })
  }
}

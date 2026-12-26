import request from '@/config/axios'

/** 标签画布尺寸（mm，一期固定 80×90 热敏标签） */
export const LABEL_WIDTH_MM = 80
export const LABEL_HEIGHT_MM = 90

/** 标签元素类型 */
export type LabelElementType = 'TEXT' | 'IMAGE' | 'BARCODE' | 'QRCODE'

/** 标签元素（与后端 BE-8.2 JSON 约定一致） */
export interface LabelElement {
  id: string
  type: LabelElementType
  x: number
  y: number
  w: number
  h: number
  text?: string
  field?: string
  src?: string
  fontSize?: number
  align?: 'left' | 'center' | 'right'
  fontWeight?: 'normal' | 'bold'
}

/** 标签模板 JSON */
export interface LabelTemplateJson {
  width: number
  height: number
  elements: LabelElement[]
}

/** 标签模板 VO */
export interface LabelTemplateResp {
  id: number
  templateName: string
  templateCode: string
  sizeWidth: number
  sizeHeight: number
  printerType: string
  currentVersion: number
  status: string
  remark?: string
  templateJson?: string
  createTime?: string
  updateTime?: string
}

/** 标签模板版本 VO */
export interface LabelTemplateVersionResp {
  id: number
  templateId: number
  version: number
  templateJson: string
  changeLog?: string
  creatorId?: number
  createTime?: string
}

/** 标签模板保存参数 */
export interface LabelTemplateSaveReq {
  id?: number
  templateName: string
  templateCode: string
  sizeWidth?: number
  sizeHeight?: number
  printerType?: string
  status?: string
  remark?: string
  templateJson: string
  changeLog?: string
  createVersion?: boolean
}

/** 标签模板 API（BE-8.2） */
export const LabelTemplateApi = {
  getPage: async (params: { templateName?: string; templateCode?: string; status?: string } & Record<string, any>) => {
    return await request.get({ url: '/fruit/label-template/page', params })
  },
  getTemplate: async (id: number) => {
    return await request.get({ url: '/fruit/label-template/get', params: { id } })
  },
  getVersionList: async (templateId: number) => {
    return await request.get({ url: '/fruit/label-template/version/list', params: { templateId } })
  },
  getVersion: async (id: number) => {
    return await request.get({ url: '/fruit/label-template/version/get', params: { id } })
  },
  createTemplate: async (data: LabelTemplateSaveReq) => {
    return await request.post({ url: '/fruit/label-template/create', data })
  },
  updateTemplate: async (data: LabelTemplateSaveReq) => {
    return await request.put({ url: '/fruit/label-template/update', data })
  },
  copyTemplate: async (params: { sourceId: number; templateName: string; templateCode: string }) => {
    return await request.post({ url: '/fruit/label-template/copy', params })
  },
  updateStatus: async (params: { id: number; status: string }) => {
    return await request.put({ url: '/fruit/label-template/update-status', params })
  },
  deleteTemplate: async (id: number) => {
    return await request.delete({ url: '/fruit/label-template/delete', params: { id } })
  },
  validateJson: async (templateJson: string) => {
    return await request.post({ url: '/fruit/label-template/validate', data: { templateJson } })
  }
}

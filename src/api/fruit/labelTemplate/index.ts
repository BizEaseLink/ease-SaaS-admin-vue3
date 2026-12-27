import request from '@/config/axios'

/** 标签画布默认尺寸（mm，默认 80×90 热敏，可选其它尺寸） */
export const LABEL_WIDTH_MM = 80
export const LABEL_HEIGHT_MM = 90
export const MAX_LABEL_WIDTH_MM = 300
export const MAX_LABEL_HEIGHT_MM = 300

/** 常用标签尺寸预设（mm） */
export const LABEL_SIZE_PRESETS = [
  { label: '80×90mm（默认热敏）', width: 80, height: 90 },
  { label: '50×70mm', width: 50, height: 70 },
  { label: '60×80mm', width: 60, height: 80 },
  { label: '70×100mm', width: 70, height: 100 },
  { label: '100×150mm', width: 100, height: 150 },
  { label: '自定义尺寸…', width: 0, height: 0 }
]

/** 标签元素类型（含线段、几何形状与打印表单） */
export type LabelElementType = 'TEXT' | 'IMAGE' | 'BARCODE' | 'QRCODE' | 'LINE' | 'RECT' | 'ELLIPSE' | 'FORM'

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
  /** 条码/二维码的固定内容（未绑定字段时使用） */
  value?: string
  src?: string
  /** 字号：FORM 元素表示「填写内容」字号 */
  fontSize?: number
  /** FORM 元素「标签」字号（与内容字号分开编辑） */
  labelFontSize?: number
  align?: 'left' | 'center' | 'right'
  fontWeight?: 'normal' | 'bold'
  /** 旋转角度（0~360） */
  rotation?: number
  /** 水平翻转 */
  flipH?: boolean
  /** 垂直翻转 */
  flipV?: boolean
  /** 线宽（mm，LINE/RECT/ELLIPSE） */
  strokeWidth?: number
  /** 描边/线条颜色（#RRGGBB） */
  color?: string
}

/** 打印弹窗表单控件类型（Element Plus 表单控件） */
export type ManualControlType =
  | 'input'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'time'
  | 'daterange'
  | 'datetimerange'
  | 'timerange'
  | 'select'

/** 自定义表单字段（标签打印时弹窗填写，绑定 key 为 form:<id>） */
export interface ManualFormField {
  id: string
  label: string
  control: ManualControlType
  /** select 控件选项 */
  options?: string[]
  placeholder?: string
}

/** 自定义表单字段绑定前缀 */
export const MANUAL_FIELD_PREFIX = 'form:'

/** 标签模板 JSON */
export interface LabelTemplateJson {
  width: number
  height: number
  elements: LabelElement[]
  /** 自定义表单字段定义（打印弹窗渲染） */
  manualFields?: ManualFormField[]
}

/** 标签模板 VO */
export interface LabelTemplateResp {
  id: number
  templateName: string
  templateCode: string
  bizType?: string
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
  bizType?: string
  sizeWidth?: number
  sizeHeight?: number
  printerType?: string
  status?: string
  remark?: string
  templateJson: string
  changeLog?: string
  createVersion?: boolean
}

/** 标签模板基础信息更新参数（列表内联编辑，不生成新版本） */
export interface LabelTemplateMetaUpdateReq {
  id: number
  templateName: string
  templateCode?: string
  bizType?: string
  printerType?: string
  status?: string
  remark?: string
}

/** 标签模板 API（BE-8.2） */
export const LabelTemplateApi = {
  getPage: async (params: { templateName?: string; templateCode?: string; bizType?: string; status?: string } & Record<string, any>) => {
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
  updateMeta: async (data: LabelTemplateMetaUpdateReq) => {
    return await request.put({ url: '/fruit/label-template/update-meta', data })
  },
  copyTemplate: async (params: { sourceId: number; templateName: string; templateCode?: string }) => {
    return await request.post({ url: '/fruit/label-template/copy', params })
  },
  updateStatus: async (params: { id: number; status: string }) => {
    return await request.put({ url: '/fruit/label-template/update-status', params })
  },
  deleteTemplate: async (id: number) => {
    return await request.delete({ url: '/fruit/label-template/delete', params: { id } })
  },
  validateJson: async (templateJson: string, bizType?: string) => {
    return await request.post({ url: '/fruit/label-template/validate', data: { templateJson, bizType } })
  }
}

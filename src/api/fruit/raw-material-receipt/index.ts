import request from '@/config/axios'

/** 原料验收单明细行 */
export interface ReceiptItem {
  fruitTypeId: number // 水果品种
  supplierWeight: string // 到货重量 kg（DECIMAL(12,3)，字符串）
  deductionRate?: string // 扣减比例 DECIMAL(8,5)，与 deductionWeight 二选一
  deductionWeight?: string // 扣减重量 kg，与 deductionRate 二选一
  acceptedWeight?: string // 净重（后端重算 = 到货−扣减）
  deductionReason?: string // 扣减原因（字典：腐烂/损坏/杂质/不达标）
  unitPrice: string // 单价 元/kg（DECIMAL(12,4)，字符串）
  settlementAmount?: string // 结算金额（后端重算 = 净重×单价）
}

/** 原料验收单 */
export interface RawMaterialReceipt {
  id?: number // 编号
  receiptNo?: string // 验收单号（后端生成，前端不传）
  supplierId?: number // 供应商
  productionBatchId?: number // 生产批次（必须已建，D-07）
  receiptDate?: string // 到货日期 yyyy-MM-dd
  status?: number // 状态（0草稿 1已确认 2已反确认）
  items?: ReceiptItem[] // 明细（每行同品种，多品种拆单）
  remark?: string // 备注
  createTime?: string // 创建时间
}

// 原料验收单 API
export const RawMaterialReceiptApi = {
  // 查询验收单分页
  getRawMaterialReceiptPage: async (params: any) => {
    return await request.get({ url: `/fruit/raw-material-receipt/page`, params })
  },

  // 查询验收单详情
  getRawMaterialReceipt: async (id: number) => {
    return await request.get({ url: `/fruit/raw-material-receipt/get?id=` + id })
  },

  // 新建验收草稿
  createRawMaterialReceipt: async (data: RawMaterialReceipt) => {
    return await request.post({ url: `/fruit/raw-material-receipt/create`, data })
  },

  // 修改验收草稿（仅草稿态可改，确认后走反确认）
  updateRawMaterialReceipt: async (data: RawMaterialReceipt) => {
    return await request.put({ url: `/fruit/raw-material-receipt/update`, data })
  },

  // 确认（生成原料入库流水，后端重算净重/金额）
  confirmRawMaterialReceipt: async (id: number) => {
    return await request.post({ url: `/fruit/raw-material-receipt/confirm`, data: { id } })
  },

  // 反确认（校验批次余额 ≥ 该验收单入库量）
  cancelRawMaterialReceipt: async (id: number) => {
    return await request.post({ url: `/fruit/raw-material-receipt/cancel`, data: { id } })
  },
}

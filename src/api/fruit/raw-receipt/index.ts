import request from '@/config/axios'

/** 原料验收单明细行 */
export interface ReceiptItem {
  id?: number // 明细编号
  fruitTypeId: number // 水果品种
  productId: number // 原料 SKU（必填）
  supplierWeight: string // 到货重量 kg（DECIMAL(12,3)，字符串）
  deductionRate?: string // 扣减比例 DECIMAL(8,5) ≥0，与 deductionWeight 二选一
  deductionWeight?: string // 扣减重量 kg ≥0，与 deductionRate 二选一
  acceptedWeight?: string // 净重（后端重算 = 到货−扣减）
  deductionReason?: string // 扣减原因（字典：腐烂/损坏/杂质/不达标）
  unitPrice: string // 单价 元/kg（DECIMAL(12,4)，字符串）
  settlementAmount?: string // 结算金额（后端重算 = 净重×单价）
  remark?: string // 备注
}

/** 原料验收单 */
export interface RawMaterialReceipt {
  id?: number // 编号
  receiptNo?: string // 验收单号（后端生成，前端不传）
  supplierId?: number // 供应商
  productionBatchId?: number // 生产批次（必须已建，D-07）
  warehouseId?: number // 入库仓库（必填，库存四维之一）
  locationId?: number // 入库库位（原料库库位，库存四维之一）
  receiptDate?: string // 验收日期 yyyy-MM-dd
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  totalSupplierWeight?: string // 到货总重（后端汇总）
  totalDeductionWeight?: string // 扣减总重（后端汇总）
  totalAcceptedWeight?: string // 净重总和（后端汇总）
  totalAmount?: string // 结算总金额（后端汇总）
  items?: ReceiptItem[] // 明细（每行同品种，多品种拆单）
  remark?: string // 备注
  createTime?: string // 创建时间
}

// 原料验收单 API（后端路径 /fruit/raw-receipt）
export const RawMaterialReceiptApi = {
  // 查询验收单分页
  getRawMaterialReceiptPage: async (params: any) => {
    return await request.get({ url: `/fruit/raw-receipt/page`, params })
  },

  // 查询验收单详情
  getRawMaterialReceipt: async (id: number) => {
    return await request.get({ url: `/fruit/raw-receipt/get?id=` + id })
  },

  // 新建验收草稿
  createRawMaterialReceipt: async (data: RawMaterialReceipt) => {
    return await request.post({ url: `/fruit/raw-receipt/create`, data })
  },

  // 修改验收草稿（仅 DRAFT 态可改，确认后走撤销确认）
  updateRawMaterialReceipt: async (data: RawMaterialReceipt) => {
    return await request.put({ url: `/fruit/raw-receipt/update`, data })
  },

  // 确认（DRAFT→CONFIRMED，生成原料入库流水，后端重算净重/金额）；id 走 query
  confirmRawMaterialReceipt: async (id: number) => {
    return await request.post({ url: `/fruit/raw-receipt/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，校验批次余额 ≥ 入库量）；id 走 query
  cancelRawMaterialReceipt: async (id: number) => {
    return await request.post({ url: `/fruit/raw-receipt/cancel`, params: { id } })
  },
}

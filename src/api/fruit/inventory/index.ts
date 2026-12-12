import request from '@/config/axios'

/** 原料库存余额（四维：product×batch×warehouse×location） */
export interface InventoryBalance {
  id?: number // 编号
  productId?: number // 产品/原料
  productName?: string // 产品名称
  batchId?: number // 批次
  batchNo?: string // 批次号
  warehouseId?: number // 仓库
  locationId?: number // 库位
  quantity?: string // 余额（DECIMAL，字符串）
  unit?: string // 单位
}

/** 库存流水（每次变动一条，同事务写） */
export interface InventoryTransaction {
  id?: number // 编号
  productId?: number // 产品/原料
  productName?: string // 产品名称
  batchId?: number // 批次
  batchNo?: string // 批次号
  warehouseId?: number // 仓库
  locationId?: number // 库位
  transactionType?: string // 变动类型（IN/OUT/ADJUST 等）
  changeQuantity?: string // 变动数量（带正负）
  balanceAfter?: string // 变动后余额
  sourceBillNo?: string // 来源单据号
  remark?: string // 备注
  createTime?: string // 创建时间
}

// 原料库存 API
export const InventoryApi = {
  // 查询余额分页（四维可选过滤）
  getInventoryBalancePage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory-balance/page`, params })
  },

  // 查询流水分页（按业务类型/来源单据过滤）
  getInventoryTransactionPage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory-transaction/page`, params })
  },
}

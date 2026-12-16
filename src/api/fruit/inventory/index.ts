import request from '@/config/axios'

/** 原料库存余额（四维：product×batch×warehouse×location，后端 RespVO 含仓库/库位名称） */
export interface InventoryBalance {
  id?: number // 编号
  productId?: number // 产品/原料
  batchId?: number // 批次
  warehouseId?: number // 仓库
  locationId?: number // 库位
  warehouseName?: string // 仓库名称（后端装配）
  locationName?: string // 库位名称（后端装配）
  quantity?: string // 余额（DECIMAL，字符串）
  // 以下为查询过滤字段（BE-5.6 新增），非响应字段
  warehouseType?: string // 仓库类型（RAW=原料库 / PRODUCT=产品库）
  productCategory?: string // 产品分类（RAW/SEMI_FINISHED/FINISHED/OTHER）
}

/** 库存流水（每次变动一条，同事务写；后端 RespVO 事实来源字段） */
export interface InventoryTransaction {
  id?: number // 编号
  transactionNo?: string // 流水号
  transactionType?: string // 变动类型（IN/OUT/TRANSFER_IN/TRANSFER_OUT/ADJUST）
  bizType?: string // 业务类型
  sourceType?: string // 来源单据类型
  sourceId?: number // 来源单据 id
  productId?: number // 产品/原料
  batchId?: number // 批次
  warehouseId?: number // 仓库
  locationId?: number // 库位
  warehouseName?: string // 仓库名称（后端装配）
  locationName?: string // 库位名称（后端装配）
  quantity?: string // 变动数量（带正负）
  balanceAfter?: string // 变动后余额
  occurredAt?: string // 发生时间
}

// 原料库存 API（后端路径 /fruit/inventory）
export const InventoryApi = {
  // 查询余额分页（四维可选过滤）
  getInventoryBalancePage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory/balance/page`, params })
  },

  // 查询流水分页（按业务类型/来源/时间范围过滤）
  getInventoryTransactionPage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory/transaction/page`, params })
  },
}

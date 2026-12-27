import request from '@/config/axios'

/** 库存调拨明细（fruit_inventory_transfer_item；batchId 必填，参与去重） */
export interface InventoryTransferItem {
  id?: number // 明细编号
  productId: number // 成品 SKU（category 须为 FINISHED，INV-24）
  batchId: number // 批次编号（必填，与 productId 共同去重）
  quantity: string // 调拨数量 kg（DECIMAL(12,3)，字符串传输防精度丢失）
}

/** 库存调拨单（fruit_inventory_transfer） */
export interface InventoryTransfer {
  id?: number // 编号
  transferNo?: string // 调拨单号（后端按 INVENTORY_TRANSFER 规则生成，前端不传）
  fromWarehouseId?: number // 调出仓库（须为产品库 PRODUCT）
  fromLocationId?: number // 调出库位（属于调出仓库，0=无库位哨兵）
  toWarehouseId?: number // 调入仓库（须为产品库 PRODUCT，且 ≠ 调出仓库）
  toLocationId?: number // 调入库位（属于调入仓库，0=无库位哨兵）
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 撤销确认原因
  remark?: string // 备注
  items?: InventoryTransferItem[] // 明细（多 SKU，每行选产品+批次+数量）
  createTime?: string // 创建时间（列表"调拨时间"展示字段）
}

// 库存调拨 API（后端路径 /fruit/inventory-transfer，阶段 5 BE-5.4）
export const InventoryTransferApi = {
  // 查询调拨单分页
  getInventoryTransferPage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory-transfer/page`, params })
  },

  // 查询调拨单详情（含明细）
  getInventoryTransfer: async (id: number) => {
    return await request.get({ url: `/fruit/inventory-transfer/get?id=` + id })
  },

  // 新建调拨草稿
  createInventoryTransfer: async (data: InventoryTransfer) => {
    return await request.post({ url: `/fruit/inventory-transfer/create`, data })
  },

  // 修改调拨草稿（仅 DRAFT 态可改，确认后走撤销确认）
  updateInventoryTransfer: async (data: InventoryTransfer) => {
    return await request.put({ url: `/fruit/inventory-transfer/update`, data })
  },

  // 删除调拨草稿
  deleteInventoryTransfer: async (id: number) => {
    return await request.delete({ url: `/fruit/inventory-transfer/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，同事务调出 TRANSFER_OUT 扣减 + 调入 TRANSFER_IN 增加，INV-7；id 走 query）
  confirmInventoryTransfer: async (id: number) => {
    return await request.post({ url: `/fruit/inventory-transfer/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，同事务 ADJUST 冲回；id 走 query，可选传 cancelReason）
  cancelInventoryTransfer: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/inventory-transfer/cancel`, params })
  },
}

import request from '@/config/axios'

/** 库存盘点明细（fruit_inventory_check_item；四维 product×batch×location）
 *  system_quantity/diff_quantity 为后端快照（create 时=0，confirm 时快照真实值），前端提交不传 */
export interface InventoryCheckItem {
  id?: number // 明细编号
  productId: number // 成品 SKU（category 须为 FINISHED，INV-24）
  batchId: number // 批次编号（必填）
  locationId: number // 库位编号（必填，0=无库位哨兵）
  actualQuantity?: string // 实盘数量 kg（>=0，字符串传输防精度丢失；前端提交必传）
  remark?: string // 差异原因
  // —— 以下为后端快照字段，detail 回显用，前端提交不传 ——
  systemQuantity?: string // 系统账面数量（盘点时快照）
  diffQuantity?: string // 差异 = 实盘 − 账面
}

/** 库存盘点单（fruit_inventory_check） */
export interface InventoryCheck {
  id?: number // 编号
  checkNo?: string // 盘点单号（后端按 INVENTORY_CHECK 规则生成，前端不传）
  warehouseId?: number // 盘点仓库（须为产品库 PRODUCT，INV-22）
  checkTime?: string // 盘点时间
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 撤销确认原因
  remark?: string // 备注
  items?: InventoryCheckItem[] // 明细（多 SKU，每行选产品+批次+库位+实盘数）
  createTime?: string // 创建时间
}

// 库存盘点 API（后端路径 /fruit/inventory-check，阶段 5 BE-5.5）
export const InventoryCheckApi = {
  // 查询盘点单分页
  getInventoryCheckPage: async (params: any) => {
    return await request.get({ url: `/fruit/inventory-check/page`, params })
  },

  // 查询盘点单详情（含明细）
  getInventoryCheck: async (id: number) => {
    return await request.get({ url: `/fruit/inventory-check/get?id=` + id })
  },

  // 新建盘点草稿
  createInventoryCheck: async (data: InventoryCheck) => {
    return await request.post({ url: `/fruit/inventory-check/create`, data })
  },

  // 修改盘点草稿（仅 DRAFT 态可改，确认后走撤销确认）
  updateInventoryCheck: async (data: InventoryCheck) => {
    return await request.put({ url: `/fruit/inventory-check/update`, data })
  },

  // 删除盘点草稿
  deleteInventoryCheck: async (id: number) => {
    return await request.delete({ url: `/fruit/inventory-check/delete?id=` + id })
  },

  // 确认（DRAFT→CONFIRMED，后端快照系统账面 + 差异 ADJUST 调余额，INV-9；id 走 query）
  confirmInventoryCheck: async (id: number) => {
    return await request.post({ url: `/fruit/inventory-check/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，同事务 ADJUST -diff 冲回；id 走 query，可选传 cancelReason）
  cancelInventoryCheck: async (id: number, cancelReason?: string) => {
    const params: any = { id }
    if (cancelReason) params.cancelReason = cancelReason
    return await request.post({ url: `/fruit/inventory-check/cancel`, params })
  },
}

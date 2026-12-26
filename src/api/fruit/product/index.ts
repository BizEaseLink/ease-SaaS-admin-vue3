import request from '@/config/axios'

/** 产品 SKU信息 */
export interface Product {
          id: number; // 编号
          code?: string; // 产品编码
          name?: string; // 产品名称（实际经营组合）
          fruitTypeId?: number; // 水果品种编号（fruit_type.id）
          attrValueIds: string; // 属性值组合（逗号分隔属性值 id，管理员手工组合）
          unit: string; // 计量单位（FRUIT_UNIT 字典：kg/jin/ton/box_12_5/box_10/bag_20/piece/basket）
          category?: string; // 产品分类（FRUIT_PRODUCT_CATEGORY 字典：RAW=原料、SEMI_FINISHED=半成品、FINISHED=成品、OTHER=其他）
          status?: number; // 状态（0开启 1停用）
          safeStock?: string | number | null; // 安全库存阈值（kg，低于此值触发低库存预警；留空不预警）
          remark: string; // 备注
  }

// 产品 SKU API
export const ProductApi = {
  // 查询产品 SKU分页
  getProductPage: async (params: any) => {
    return await request.get({ url: `/fruit/product/page`, params })
  },

  // 查询产品 SKU详情
  getProduct: async (id: number) => {
    return await request.get({ url: `/fruit/product/get?id=` + id })
  },

  // 新增产品 SKU
  createProduct: async (data: Product) => {
    return await request.post({ url: `/fruit/product/create`, data })
  },

  // 修改产品 SKU
  updateProduct: async (data: Product) => {
    return await request.put({ url: `/fruit/product/update`, data })
  },

  // 删除产品 SKU
  deleteProduct: async (id: number) => {
    return await request.delete({ url: `/fruit/product/delete?id=` + id })
  },

  /** 批量删除产品 SKU */
  deleteProductList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/product/delete-list?ids=${ids.join(',')}` })
  },

  // 导出产品 SKU Excel
  exportProduct: async (params) => {
    return await request.download({ url: `/fruit/product/export-excel`, params })
  },

  // 下拉选项（验收单选原料 SKU）
  getProductSimpleList: async () => {
    return await request.get({ url: `/fruit/product/simple-list` })
  }
}
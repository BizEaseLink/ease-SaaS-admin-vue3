import request from '@/config/axios'

/** 产品属性值信息 */
export interface ProductAttributeValue {
          id: number; // 编号
          attributeId?: number; // 属性编号（fruit_product_attribute.id）
          value?: string; // 属性值（如果丁/8mm/AAA/10kg）
          attributeName?: string; // 所属属性名称（simple-list 返回，分组多选用）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
}

/** 产品属性定义信息 */
export interface ProductAttribute {
          id: number; // 编号
          code?: string; // 属性编码
          name?: string; // 属性名称（如 形态/规格/等级/包装）
          sort?: number; // 显示顺序
          status?: number; // 状态（0开启 1停用）
          remark: string; // 备注
            productAttributeValues?: ProductAttributeValue[]
}

// 产品属性定义 API
export const ProductAttributeApi = {
  // 查询产品属性定义分页
  getProductAttributePage: async (params: any) => {
    return await request.get({ url: `/fruit/product-attribute/page`, params })
  },

  // 查询产品属性定义详情
  getProductAttribute: async (id: number) => {
    return await request.get({ url: `/fruit/product-attribute/get?id=` + id })
  },

  // 新增产品属性定义
  createProductAttribute: async (data: ProductAttribute) => {
    return await request.post({ url: `/fruit/product-attribute/create`, data })
  },

  // 修改产品属性定义
  updateProductAttribute: async (data: ProductAttribute) => {
    return await request.put({ url: `/fruit/product-attribute/update`, data })
  },

  // 删除产品属性定义
  deleteProductAttribute: async (id: number) => {
    return await request.delete({ url: `/fruit/product-attribute/delete?id=` + id })
  },

  /** 批量删除产品属性定义 */
  deleteProductAttributeList: async (ids: number[]) => {
    return await request.delete({ url: `/fruit/product-attribute/delete-list?ids=${ids.join(',')}` })
  },

  // 导出产品属性定义 Excel
  exportProductAttribute: async (params) => {
    return await request.download({ url: `/fruit/product-attribute/export-excel`, params })
  },

// ==================== 子表（产品属性值） ====================

  // 获得产品属性值列表
  getProductAttributeValueListByAttributeId: async (attributeId) => {
    return await request.get({ url: `/fruit/product-attribute/product-attribute-value/list-by-attribute-id?attributeId=` + attributeId })
  },

  // 属性值下拉选项（全量、仅开启项；含 attributeId/attributeName，分组多选用）
  getProductAttributeValueSimpleList: async () => {
    return await request.get({ url: `/fruit/product-attribute-value/simple-list` })
  }
}
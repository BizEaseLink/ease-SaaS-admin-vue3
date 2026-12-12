import request from '@/config/axios'

/** 编码规则信息 */
export interface CodeRule {
  id: number // 编号
  bizType?: string // 业务类型编码（如 SUPPLIER）
  prefix?: string // 编码前缀
  template?: string // 模板（yyyy/yy/mm/dd/hh 参数 + 字面量）
  snType?: number // 重置策略：1按日 2按月 3按年 4不更新
  snLength?: number // 流水号位数（1-10）
  currentSn?: number // 当前序号
  lastResetKey?: string // 上次重置周期键
  isSystem?: boolean // 是否内置（内置不可删）
  status?: number // 状态（0开启 1停用）
  remark?: string // 备注（说明编码用途与使用场景）
  createTime?: number // 创建时间
}

// 编码规则 API
export const CodeRuleApi = {
  // 查询编码规则分页
  getCodeRulePage: async (params: any) => {
    return await request.get({ url: `/fruit/code-rule/page`, params })
  },

  // 查询编码规则详情
  getCodeRule: async (id: number) => {
    return await request.get({ url: `/fruit/code-rule/get?id=` + id })
  },

  // 新增编码规则
  createCodeRule: async (data: CodeRule) => {
    return await request.post({ url: `/fruit/code-rule/create`, data })
  },

  // 修改编码规则
  updateCodeRule: async (data: CodeRule) => {
    return await request.put({ url: `/fruit/code-rule/update`, data })
  },

  // 删除编码规则
  deleteCodeRule: async (id: number) => {
    return await request.delete({ url: `/fruit/code-rule/delete?id=` + id })
  }
}

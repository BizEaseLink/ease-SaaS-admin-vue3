import request from '@/config/axios'

/** 工资结算单（阶段 4，BE-4 工资结算闭环） */
export interface Payroll {
  id?: number // 编号
  payrollNo?: string // 结算单号（编码规则 PAYROLL，后端生成）
  periodStart?: string // 结算区间开始 yyyy-MM-dd
  periodEnd?: string // 结算区间结束 yyyy-MM-dd
  status?: string // 状态 DRAFT/CONFIRMED/CANCELLED
  totalAmount?: string // 计件总额（后端重算，DECIMAL 字符串，INV-1）
  deductionAmount?: string // 扣款合计（DECIMAL 字符串）
  subsidyAmount?: string // 补助合计（DECIMAL 字符串）
  netAmount?: string // 实发 = 计件总额 − 扣款 + 补助（DECIMAL 字符串）
  employeeScope?: string // 员工范围描述（全部/指定）
  confirmUser?: string // 确认人
  confirmTime?: string // 确认时间
  cancelReason?: string // 撤销确认原因
  remark?: string // 备注
  createTime?: string // 创建时间
}

/** 工资明细快照（结算单确认时锁定，D22 明细级唯一约束防重复结算） */
export interface PayrollDetail {
  id?: number
  payrollId?: number // 结算单
  productionLaborDetailId?: number // 唯一，防重复结算
  employeeId?: number // 员工快照
  fruitTypeId?: number // 品种快照
  processTypeId?: number // 工序快照（PEEL_CORE）
  productionDate?: string // 生产日期快照
  quantity?: string // 计件数量快照（DECIMAL 字符串）
  unitPrice?: string // 实际单价快照（DECIMAL 字符串，元/kg）
  amount?: string // 金额快照 = quantity × unitPrice（DECIMAL 字符串）
  remark?: string
}

/** 扣款/补助行（按员工按项逐行落库） */
export interface PayrollDeduction {
  id?: number
  payrollId?: number // 结算单
  type?: string // DEDUCTION 扣款 / SUBSIDY 补助
  employeeId?: number // 员工编号
  itemName?: string // 扣款/补助项名称
  amount?: string // 金额（DECIMAL 字符串，正数）
  reason?: string // 原因
}

/** 调整单（D21：已结算工资补差/冲销，不改写已结数据 INV-9） */
export interface PayrollAdjustment {
  id?: number
  payrollId?: number // 原结算单
  payrollNo?: string // 原结算单号（后端回填，列表展示用）
  type?: string // SUPPLEMENT 补差 / REVERSE 冲销
  adjustAmount?: string // 调整额（DECIMAL 字符串，补差为正/负，冲销为负）
  reason?: string // 原因
  creator?: string // 创建人
  createTime?: string // 创建时间
}

/** 补差明细行（SUPPLEMENT 用，可挂员工或不挂个人=整单） */
export interface PayrollAdjustmentItem {
  id?: number
  adjustmentId?: number // 调整单编号
  payrollId?: number // 原结算单编号
  employeeId?: number | null // 员工编号（空=不挂个人/整单）
  type?: string // DEDUCTION 扣款 / SUBSIDY 补助
  itemName?: string // 项名称
  amount?: string // 金额（正数，DECIMAL 字符串）
  reason?: string // 原因
}

/** 结算预览请求（POST /fruit/payroll/preview，不锁定） */
export interface PayrollPreviewReqVO {
  periodStart: string // 结算区间开始
  periodEnd: string // 结算区间结束
  employeeIds?: number[] // 员工范围（空/不传=全部）
}

/** 结算预览响应 */
export interface PayrollPreviewRespVO {
  details: PayrollDetail[] // UNSETTLED 计件明细，默认单价自动填充
  totalAmount?: string // 计件总额预览
}

/** 新建/编辑结算请求（对齐后端 PayrollSaveReqVO） */
export interface PayrollSaveReqVO {
  id?: number // 修改时传
  periodStart: string // 结算区间开始
  periodEnd: string // 结算区间结束
  details: Array<{
    productionLaborDetailId: number // 唯一，防重复结算
    overrideUnitPrice?: string // 逐条覆盖实际单价（可选）
    overrideQuantity?: string // 逐条覆盖实际数量（可选，详情弹窗改数量）
  }>
  deductions?: PayrollDeduction[] // 扣款行
  subsidies?: PayrollDeduction[] // 补助行
  remark?: string // 备注
}

/** 结算单列表查询（对齐后端 PayrollPageReqVO） */
export interface PayrollPageReqVO {
  pageNo: number
  pageSize: number
  payrollNo?: string
  periodStart?: string
  periodEnd?: string
  status?: string
}

/** 调整单列表查询 */
export interface PayrollAdjustmentPageReqVO {
  pageNo: number
  pageSize: number
  payrollId?: number
  type?: string
}

// 工资结算单 API（后端路径 /fruit/payroll）
export const PayrollApi = {
  // 结算预览：按区间+员工范围带出 UNSETTLED 计件明细，默认单价自动填充（不锁定）
  previewPayroll: async (data: PayrollPreviewReqVO) => {
    return await request.post({ url: `/fruit/payroll/preview`, data })
  },

  // 查询结算单分页（无金额，权限 fruit:payroll:query）
  getPayrollPage: async (params: PayrollPageReqVO) => {
    return await request.get({ url: `/fruit/payroll/page`, params })
  },

  // 查询结算单分页（含金额，权限 fruit:payroll:query-amount，INV-17）
  getPayrollPageAmount: async (params: PayrollPageReqVO) => {
    return await request.get({ url: `/fruit/payroll/page-amount`, params })
  },

  // 查询结算单详情（无金额）
  getPayroll: async (id: number) => {
    return await request.get({ url: `/fruit/payroll/get?id=` + id })
  },

  // 查询结算单详情（含金额，权限 fruit:payroll:query-amount）
  getPayrollAmount: async (id: number) => {
    return await request.get({ url: `/fruit/payroll/detail-amount?id=` + id })
  },

  // 查询结算单计件明细快照（后端 /fruit/payroll/details?payrollId=）
  getPayrollDetails: async (payrollId: number) => {
    return await request.get({ url: `/fruit/payroll/details`, params: { payrollId } })
  },

  // 查询结算单扣款/补助行（后端 /fruit/payroll/deductions?payrollId=）
  getPayrollDeductions: async (payrollId: number) => {
    return await request.get({ url: `/fruit/payroll/deductions`, params: { payrollId } })
  },

  // 新建结算草稿（存草稿，后端重算金额）
  createPayroll: async (data: PayrollSaveReqVO) => {
    return await request.post({ url: `/fruit/payroll/create`, data })
  },

  // 确认（DRAFT→CONFIRMED，锁定明细快照，标记计件 UNSETTLED→SETTLED；只传 id）
  confirmPayroll: async (id: number) => {
    return await request.post({ url: `/fruit/payroll/confirm`, params: { id } })
  },

  // 撤销确认（CONFIRMED→CANCELLED，计件明细回退 UNSETTLED；只传 id）
  cancelPayroll: async (id: number) => {
    return await request.post({ url: `/fruit/payroll/cancel`, params: { id } })
  },
}

// 工资调整单 API（后端路径 /fruit/payroll-adjustment）
export const PayrollAdjustmentApi = {
  // 新建调整单（对已结算 payroll 补差/冲销，记录原因，不改写已结明细 INV-9）
  // 补差：传 items 明细（扣款项/补助项，可挂员工或不挂个人），adjustAmount 后端由明细合计计算，可不传
  // 冲销：adjustAmount 必填负数，忽略 items
  createPayrollAdjustment: async (data: {
    payrollId: number
    type: string // SUPPLEMENT / REVERSE
    adjustAmount?: string
    reason: string
    items?: PayrollAdjustmentItem[] // 补差明细（SUPPLEMENT 必填）
  }) => {
    return await request.post({ url: `/fruit/payroll-adjustment/create`, data })
  },

  // 查询调整单分页
  getPayrollAdjustmentPage: async (params: PayrollAdjustmentPageReqVO) => {
    return await request.get({ url: `/fruit/payroll-adjustment/page`, params })
  },

  // 查询某结算单下的全部补差明细（工资条展示用，后端 /fruit/payroll-adjustment/list-by-payroll）
  getPayrollAdjustmentItems: async (payrollId: number) => {
    return await request.get({ url: `/fruit/payroll-adjustment/list-by-payroll`, params: { payrollId } })
  },
}

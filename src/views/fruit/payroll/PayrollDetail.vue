<template>
  <Dialog v-model="dialogVisible" title="结算单详情" :width="1100" append-to-body>
    <el-descriptions :column="3" border v-loading="loading">
      <el-descriptions-item label="结算单号">{{ detail.payrollNo }}</el-descriptions-item>
      <el-descriptions-item label="结算区间">{{ detail.periodStart }} ~ {{ detail.periodEnd }}</el-descriptions-item>
      <el-descriptions-item label="状态">
        <el-tag :type="STATUS_TAG[detail.status]">{{ statusLabel(detail.status) }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="员工范围">{{ detail.employeeScope || '全部' }}</el-descriptions-item>
      <el-descriptions-item label="确认人">{{ detail.confirmUser || '-' }}</el-descriptions-item>
      <el-descriptions-item label="确认时间">{{ detail.confirmTime || '-' }}</el-descriptions-item>
      <el-descriptions-item label="备注" :span="3">{{ detail.remark || '-' }}</el-descriptions-item>
      <template v-if="canQueryAmount">
        <el-descriptions-item label="计件总额">{{ detail.totalAmount }}</el-descriptions-item>
        <el-descriptions-item label="扣款合计">{{ detail.deductionAmount }}</el-descriptions-item>
        <el-descriptions-item label="补助合计">{{ detail.subsidyAmount }}</el-descriptions-item>
        <el-descriptions-item label="实发金额">
          <span class="font-bold">{{ detail.netAmount }}</span>
        </el-descriptions-item>
      </template>
    </el-descriptions>

    <el-divider content-position="left">计件明细</el-divider>
    <el-table :data="detail.details" border size="small" :show-overflow-tooltip="true" max-height="300">
      <el-table-column label="员工" align="center">
        <template #default="scope">{{ employeeName(scope.row.employeeId) }}</template>
      </el-table-column>
      <el-table-column label="品种" align="center">
        <template #default="scope">{{ fruitTypeName(scope.row.fruitTypeId) }}</template>
      </el-table-column>
      <el-table-column label="工序" align="center">
        <template #default="scope">{{ processTypeName(scope.row.processTypeId) }}</template>
      </el-table-column>
      <el-table-column label="生产日期" align="center" prop="productionDate" />
      <el-table-column label="数量" align="center" prop="quantity" />
      <el-table-column label="单价" align="center" prop="unitPrice" />
      <el-table-column label="金额" align="center" prop="amount" v-if="canQueryAmount" />
      <el-table-column label="备注" align="center" prop="remark" />
    </el-table>

    <el-divider content-position="left">扣款 / 补助</el-divider>
    <el-table :data="deductions" border size="small" :show-overflow-tooltip="true" max-height="220">
      <el-table-column label="类型" align="center">
        <template #default="scope">
          <el-tag :type="scope.row.type === 'SUBSIDY' ? 'success' : 'danger'">
            {{ scope.row.type === 'SUBSIDY' ? '补助' : '扣款' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="范围" align="center">
        <template #default="scope">{{ scope.row.scopeType === 'MONTHLY' ? '按月固定' : '单笔临时' }}</template>
      </el-table-column>
      <el-table-column label="目标日期" align="center" prop="targetDate" />
      <el-table-column label="金额" align="center" prop="amount" v-if="canQueryAmount" />
      <el-table-column label="原因" align="center" prop="reason" />
    </el-table>

    <el-divider content-position="left">补差明细</el-divider>
    <el-table :data="adjustmentItems" border size="small" :show-overflow-tooltip="true" max-height="220">
      <el-table-column label="员工" align="center">
        <template #default="scope">{{ scope.row.employeeId ? employeeName(scope.row.employeeId) : '不挂个人（整单）' }}</template>
      </el-table-column>
      <el-table-column label="类型" align="center">
        <template #default="scope">
          <el-tag :type="scope.row.type === 'SUBSIDY' ? 'success' : 'danger'">
            {{ scope.row.type === 'SUBSIDY' ? '补助' : '扣款' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="项名称" align="center" prop="itemName" />
      <el-table-column label="金额" align="center" prop="amount" v-if="canQueryAmount" />
      <el-table-column label="原因" align="center" prop="reason" />
    </el-table>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { Dialog } from '@/components/Dialog'
import { PayrollApi, PayrollAdjustmentApi } from '@/api/fruit/payroll'
import { EmployeeApi } from '@/api/fruit/employee'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProcessTypeApi } from '@/api/fruit/process-type'

/** 结算单详情查看（FE-4.1，金额按 query-amount 权限调 detail-amount） */
defineOptions({ name: 'PayrollDetail' })

const message = useMessage()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已作废' },
]
const STATUS_TAG: Record<string, string> = { DRAFT: 'info', CONFIRMED: 'success', CANCELLED: 'danger' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

// 名称映射（后端 RespVO 只返回编号，前端用下拉 options 做 id→name 映射，HIGH-2）
const employeeOptions = ref<any[]>([])
const fruitTypeOptions = ref<any[]>([])
const processTypeOptions = ref<any[]>([])
const employeeName = (id?: number) => employeeOptions.value.find((e) => e.id === id)?.name ?? ''
const fruitTypeName = (id?: number) => fruitTypeOptions.value.find((f) => f.id === id)?.name ?? ''
const processTypeName = (id?: number) => processTypeOptions.value.find((p) => p.id === id)?.name ?? ''

const dialogVisible = ref(false)
const loading = ref(false)
const canQueryAmount = ref(false)
const detail = ref<any>({})
const deductions = ref<any[]>([])
const adjustmentItems = ref<any[]>([])

const open = async (id: number, canAmount: boolean) => {
  dialogVisible.value = true
  loading.value = true
  canQueryAmount.value = canAmount
  detail.value = {}
  deductions.value = []
  adjustmentItems.value = []
  try {
    const data = canAmount ? await PayrollApi.getPayrollAmount(id) : await PayrollApi.getPayroll(id)
    detail.value = data ?? {}
    // 明细快照、扣款/补助行、补差明细（后端独立端点）
    const [details, ded, adj] = await Promise.all([
      PayrollApi.getPayrollDetails(id).catch(() => []),
      PayrollApi.getPayrollDeductions(id).catch(() => []),
      PayrollAdjustmentApi.getPayrollAdjustmentItems(id).catch(() => []),
    ])
    detail.value.details = details ?? []
    deductions.value = ded ?? []
    adjustmentItems.value = adj ?? []
  } catch {
    message.error('获取结算单详情失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  EmployeeApi.getEmployeeSimpleList().then((data) => (employeeOptions.value = data ?? []))
  TypeApi.getTypeSimpleList().then((data) => (fruitTypeOptions.value = data ?? []))
  ProcessTypeApi.getProcessTypeSimpleList().then((data) => (processTypeOptions.value = data ?? []))
})

defineExpose({ open })
</script>

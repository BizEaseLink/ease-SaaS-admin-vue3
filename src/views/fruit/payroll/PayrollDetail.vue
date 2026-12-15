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
    <el-table :data="detail.details" border size="small" :show-overflow-tooltip="true" max-height="360">
      <el-table-column label="员工" align="center" prop="employeeName" />
      <el-table-column label="品种" align="center" prop="fruitTypeName" />
      <el-table-column label="工序" align="center" prop="processTypeName" />
      <el-table-column label="生产日期" align="center" prop="productionDate" />
      <el-table-column label="数量" align="center" prop="quantity" />
      <el-table-column label="单价" align="center" prop="unitPrice" />
      <el-table-column label="金额" align="center" prop="amount" v-if="canQueryAmount" />
      <el-table-column label="备注" align="center" prop="remark" />
    </el-table>
  </Dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Dialog } from '@/components/Dialog'
import { PayrollApi } from '@/api/fruit/payroll'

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

const dialogVisible = ref(false)
const loading = ref(false)
const canQueryAmount = ref(false)
const detail = ref<any>({})

const open = async (id: number, canAmount: boolean) => {
  dialogVisible.value = true
  loading.value = true
  canQueryAmount.value = canAmount
  detail.value = {}
  try {
    const data = canAmount ? await PayrollApi.getPayrollAmount(id) : await PayrollApi.getPayroll(id)
    detail.value = data ?? {}
  } catch {
    message.error('获取结算单详情失败')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

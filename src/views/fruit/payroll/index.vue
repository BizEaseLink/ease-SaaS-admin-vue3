<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="结算单号" prop="payrollNo" class="!w-240px">
        <el-input v-model="queryParams.payrollNo" placeholder="请输入结算单号" clearable class="!w-240px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="结算区间" prop="periodRange" class="!w-240px">
        <el-date-picker
          v-model="queryParams.periodRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="handleCreate" v-hasPermi="['fruit:payroll:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建结算
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="结算单号" align="center" prop="payrollNo" />
      <el-table-column label="结算区间" align="center" min-width="200px">
        <template #default="scope">{{ scope.row.periodStart }} ~ {{ scope.row.periodEnd }}</template>
      </el-table-column>
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="计件总额" align="center" prop="totalAmount" v-if="canQueryAmount">
        <template #default="scope">{{ scope.row.totalAmount }}</template>
      </el-table-column>
      <el-table-column label="扣款合计" align="center" prop="deductionAmount" v-if="canQueryAmount" />
      <el-table-column label="补助合计" align="center" prop="subsidyAmount" v-if="canQueryAmount" />
      <el-table-column label="实发金额" align="center" prop="netAmount" v-if="canQueryAmount">
        <template #default="scope">
          <span class="font-bold">{{ scope.row.netAmount }}</span>
        </template>
      </el-table-column>
      <el-table-column label="确认人" align="center" prop="confirmUser" />
      <el-table-column label="确认时间" align="center" prop="confirmTime" />
      <el-table-column label="操作" align="center" min-width="240px" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="handleView(scope.row)">查看</el-button>
          <el-button link type="success" v-if="scope.row.status === 'DRAFT'" @click="handleConfirm(scope.row)" v-hasPermi="['fruit:payroll:confirm']">
            确认
          </el-button>
          <el-button link type="warning" v-if="scope.row.status === 'CONFIRMED'" @click="handleCancel(scope.row)" v-hasPermi="['fruit:payroll:cancel']">
            撤销确认
          </el-button>
          <el-button link type="danger" v-if="scope.row.status === 'CONFIRMED'" @click="handleAdjust(scope.row)" v-hasPermi="['fruit:payroll-adjustment:create']">
            调整
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 查看结算单详情 -->
  <PayrollDetail ref="detailRef" />
  <!-- 调整单弹窗（FE-4.5） -->
  <AdjustmentForm ref="adjustRef" @success="getList" />
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { PayrollApi } from '@/api/fruit/payroll'
import { checkPermi } from '@/utils/permission'
import PayrollDetail from './PayrollDetail.vue'
import AdjustmentForm from './AdjustmentForm.vue'

/** 工资结算单管理（FE-4.1，金额端点 -amount 权限分离 INV-17） */
defineOptions({ name: 'FruitPayroll' })

const message = useMessage()
const { t } = useI18n()
const router = useRouter()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已作废' },
]
const STATUS_TAG: Record<string, string> = { DRAFT: 'info', CONFIRMED: 'success', CANCELLED: 'danger' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

// 金额查询权限（INV-17）：无 fruit:payroll:query-amount 不显示金额列、不调金额端点
const canQueryAmount = computed(() => checkPermi(['fruit:payroll:query-amount']))

const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  payrollNo: undefined as string | undefined,
  periodRange: undefined as [string, string] | undefined,
  status: undefined as string | undefined,
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    // 金额端点分离：有权调用 page-amount（含金额），无权走 page（无金额）
    const params: any = { ...queryParams }
    if (queryParams.periodRange) {
      params.periodStart = queryParams.periodRange[0]
      params.periodEnd = queryParams.periodRange[1]
      delete params.periodRange
    }
    const data = canQueryAmount.value
      ? await PayrollApi.getPayrollPageAmount(params)
      : await PayrollApi.getPayrollPage(params)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

const detailRef = ref()
const handleView = (row: any) => {
  detailRef.value.open(row.id, canQueryAmount.value)
}

// 新建结算：跳转 FE-4.2 新建/编辑结算页
const handleCreate = () => {
  router.push({ path: '/fruit/payroll/create' })
}

// 确认（DRAFT→CONFIRMED，锁定明细快照，标记计件 UNSETTLED→SETTLED）
const handleConfirm = async (row: any) => {
  try {
    await message.confirm(`确认结算单 ${row.payrollNo}？确认后将锁定计件明细并标记为已结算。`)
  } catch {
    return
  }
  try {
    await PayrollApi.confirmPayroll(row.id)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error((e as any)?.message || '确认失败')
  }
}

// 撤销确认（CONFIRMED→CANCELLED，计件明细回退 UNSETTLED）
const handleCancel = async (row: any) => {
  try {
    await message.confirm(`撤销确认结算单 ${row.payrollNo}？将回退计件明细的结算状态。`)
  } catch {
    return
  }
  try {
    await PayrollApi.cancelPayroll(row.id)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error((e as any)?.message || '撤销确认失败')
  }
}

const adjustRef = ref()
const handleAdjust = (row: any) => {
  adjustRef.value.open(row.id, row.payrollNo)
}

onMounted(() => {
  getList()
})
</script>

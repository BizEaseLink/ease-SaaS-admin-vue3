<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="结算单号" prop="payrollNo" class="!w-200px">
        <el-input v-model="queryParams.payrollNo" placeholder="请输入结算单号" clearable class="!w-200px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="调整类型" prop="type" class="!w-200px">
        <el-select v-model="queryParams.type" placeholder="请选择类型" clearable class="!w-200px">
          <el-option v-for="s in TYPE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="调整单号" align="center" prop="id" />
      <el-table-column label="原结算单号" align="center" prop="payrollNo" />
      <el-table-column label="调整类型" align="center" prop="type">
        <template #default="scope">
          <el-tag :type="TYPE_TAG[scope.row.type]">{{ typeLabel(scope.row.type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="调整额(元)" align="center" prop="adjustAmount">
        <template #default="scope">
          <span class="font-bold">{{ scope.row.adjustAmount }}</span>
        </template>
      </el-table-column>
      <el-table-column label="调整原因" align="center" prop="reason" min-width="160" />
      <el-table-column label="创建人" align="center" prop="creator" />
      <el-table-column label="创建时间" align="center" prop="createTime" :formatter="dateFormatter" width="170" />
      <el-table-column label="操作" align="center" width="90" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="openDetail(scope.row)">详情</el-button>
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

  <!-- 调整单详情：主信息 + 补差明细 -->
  <Dialog v-model="detailVisible" title="调整单详情" :width="760" append-to-body>
    <el-descriptions :column="2" border v-loading="detailLoading">
      <el-descriptions-item label="调整单号">{{ detail.id }}</el-descriptions-item>
      <el-descriptions-item label="原结算单号">{{ detail.payrollNo }}</el-descriptions-item>
      <el-descriptions-item label="调整类型">
        <el-tag :type="TYPE_TAG[detail.type]">{{ typeLabel(detail.type) }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="调整额(元)">
        <span class="font-bold">{{ detail.adjustAmount }}</span>
      </el-descriptions-item>
      <el-descriptions-item label="创建人">{{ detail.creator || '-' }}</el-descriptions-item>
      <el-descriptions-item label="创建时间">{{ detail.createTime || '-' }}</el-descriptions-item>
      <el-descriptions-item label="调整原因" :span="2">{{ detail.reason || '-' }}</el-descriptions-item>
    </el-descriptions>

    <el-divider content-position="left">补差明细</el-divider>
    <el-table :data="detailItems" border size="small" :show-overflow-tooltip="true" max-height="300">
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
      <el-table-column label="金额(元)" align="center" prop="amount" />
      <el-table-column label="原因" align="center" prop="reason" />
    </el-table>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Dialog } from '@/components/Dialog'
import { PayrollAdjustmentApi, type PayrollAdjustment, type PayrollAdjustmentItem } from '@/api/fruit/payroll'
import { EmployeeApi } from '@/api/fruit/employee'
import { dateFormatter } from '@/utils/formatTime'

/** 工资调整单列表（FE-4.5，D21 已结算工资补差/冲销留痕，INV-9） */
defineOptions({ name: 'PayrollAdjustment' })

const TYPE_OPTIONS = [
  { value: 'SUPPLEMENT', label: '补差' },
  { value: 'REVERSE', label: '冲销' },
]
const TYPE_TAG: Record<string, string> = { SUPPLEMENT: 'warning', REVERSE: 'danger' }
const typeLabel = (type?: string) => TYPE_OPTIONS.find((s) => s.value === type)?.label ?? type ?? ''

const employeeOptions = ref<any[]>([])
const employeeName = (id?: number) => employeeOptions.value.find((e) => e.id === id)?.name ?? ''

const loading = ref(false)
const list = ref<PayrollAdjustment[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  payrollNo: undefined as string | undefined,
  type: undefined as string | undefined,
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await PayrollAdjustmentApi.getPayrollAdjustmentPage(queryParams)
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

// 详情
const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<PayrollAdjustment>({})
const detailItems = ref<PayrollAdjustmentItem[]>([])

const openDetail = async (row: PayrollAdjustment) => {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = { ...row }
  detailItems.value = []
  try {
    detailItems.value = (await PayrollAdjustmentApi.getPayrollAdjustmentItems(row.payrollId as number)) ?? []
  } catch {
    detailItems.value = []
  } finally {
    detailLoading.value = false
  }
}

onMounted(() => {
  EmployeeApi.getEmployeeSimpleList().then((data) => (employeeOptions.value = data ?? []))
  getList()
})
</script>

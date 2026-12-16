<template>
  <ContentWrap>
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px">
      <el-form-item label="应收单号" prop="arNo" class="!w-240px">
        <el-input v-model="queryParams.arNo" placeholder="请输入应收单号" clearable @keyup.enter="handleQuery" class="!w-240px" />
      </el-form-item>
      <el-form-item label="客户" prop="customerId" class="!w-240px">
        <el-select v-model="queryParams.customerId" placeholder="请选择客户" clearable filterable class="!w-240px">
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间" prop="createTime" class="!w-240px">
        <el-date-picker v-model="queryParams.createTime" value-format="YYYY-MM-DD" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" class="!w-220px" />
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="handleQuery">未收款查询</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="应收单号" align="center" prop="arNo" />
      <el-table-column label="客户" align="center">
        <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
      </el-table-column>
      <el-table-column label="原始金额" align="center" prop="originalAmount" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission && scope.row.originalAmount">{{ formatAmount(scope.row.originalAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="折让金额" align="center" prop="discountedAmount" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission && scope.row.discountedAmount">{{ formatAmount(scope.row.discountedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="调整金额" align="center" prop="adjustedAmount" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission && scope.row.adjustedAmount">{{ formatAmount(scope.row.adjustedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="核销金额" align="center" prop="allocatedAmount" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission && scope.row.allocatedAmount">{{ formatAmount(scope.row.allocatedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="余额" align="center" prop="balanceAmount" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission && scope.row.balanceAmount" :class="{ 'balance-warn': parseFloat(scope.row.balanceAmount) > 0 }">
            {{ formatAmount(scope.row.balanceAmount) }}
          </span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" prop="status" width="100px">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>
</template>

<script setup lang="ts">
import { AccountsReceivableApi, AccountsReceivable } from '@/api/fruit/accounts-receivable'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { formatAmount } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'

defineOptions({ name: 'AccountsReceivable' })

// 金额权限
const hasAmountPermission = computed(() => checkPermi(['fruit:accounts-receivable:query-amount']))

const STATUS_OPTIONS = [
  { label: '未收款', value: 'OPEN' },
  { label: '部分收款', value: 'PARTIAL' },
  { label: '已结清', value: 'FULLY_SETTLED' }
]

const STATUS_TAG: Record<string, string> = {
  OPEN: 'danger',
  PARTIAL: 'warning',
  FULLY_SETTLED: 'success'
}

const statusLabel = (status: string) => STATUS_OPTIONS.find(s => s.value === status)?.label || status

const loading = ref(true)
const list = ref<AccountsReceivable[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  arNo: undefined,
  customerId: undefined,
  status: undefined,
  createTime: undefined
})

const customerOptions = ref<Customer[]>([])
const getCustomerOptions = async () => { customerOptions.value = await CustomerApi.getCustomerSimpleList() }
const customerName = (customerId: number) => customerOptions.value.find(c => c.id === customerId)?.name || '-'

const getList = async () => {
  loading.value = true
  try {
    // 根据权限选择端点
    const apiMethod = hasAmountPermission.value
      ? AccountsReceivableApi.getAccountsReceivablePageAmount
      : AccountsReceivableApi.getAccountsReceivablePage
    const data = await apiMethod(queryParams)
    list.value = data.list
    total.value = data.total
  } finally { loading.value = false }
}

const handleQuery = () => { queryParams.pageNo = 1; getList() }
const resetQuery = () => { queryFormRef.value?.resetFields(); handleQuery() }

onMounted(() => { getCustomerOptions(); getList() })
</script>

<style scoped>
.balance-warn {
  color: #f56c6c;
  font-weight: bold;
}
</style>

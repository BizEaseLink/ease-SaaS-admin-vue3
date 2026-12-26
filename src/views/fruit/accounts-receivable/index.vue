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
        <ExcelTableActions mode="both" type="ACCOUNTS_RECEIVABLE" :filters="{ startTime: queryParams.createTime && queryParams.createTime[0], endTime: queryParams.createTime && queryParams.createTime[1], status: queryParams.status }" @success="getList" />
        <el-button type="primary" plain @click="handleUncollected">未收款查询</el-button>
        <el-radio-group v-model="viewMode" @change="handleQuery">
          <el-radio-button label="detail">按单据</el-radio-button>
          <el-radio-button label="customer">按客户汇总</el-radio-button>
        </el-radio-group>
        <el-button type="success" plain @click="handleDownload"><Icon icon="ep:download" class="mr-5px" /> 下载</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap v-if="viewMode === 'detail'">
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

  <ContentWrap v-else>
    <el-table row-key="customerId" v-loading="loading" :data="customerSummary" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="客户" align="center" prop="customerName" />
      <el-table-column label="原始金额" align="center" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission">{{ formatAmount(scope.row.originalAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="折让金额" align="center" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission">{{ formatAmount(scope.row.discountedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="调整金额" align="center" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission">{{ formatAmount(scope.row.adjustedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="核销金额" align="center" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission">{{ formatAmount(scope.row.allocatedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="未收余额" align="center" width="120">
        <template #default="scope">
          <span v-if="hasAmountPermission" :class="{ 'balance-warn': parseFloat(scope.row.balanceAmount) > 0 }">
            {{ formatAmount(scope.row.balanceAmount) }}
          </span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" width="100px">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
  </ContentWrap>
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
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
// 视图模式：按单据 / 按客户汇总
const viewMode = ref<'detail' | 'customer'>('detail')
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

// 按客户汇总：聚合当前加载的应收明细
const customerSummary = computed(() => {
  const map = new Map<number, any>()
  for (const row of list.value) {
    const cid = row.customerId
    if (!map.has(cid)) {
      map.set(cid, {
        customerId: cid,
        customerName: customerName(cid),
        originalAmount: '0',
        discountedAmount: '0',
        adjustedAmount: '0',
        allocatedAmount: '0',
        balanceAmount: '0',
        status: 'OPEN'
      })
    }
    const agg = map.get(cid)
    agg.originalAmount = (parseFloat(agg.originalAmount) + parseFloat(row.originalAmount || 0)).toFixed(2)
    agg.discountedAmount = (parseFloat(agg.discountedAmount) + parseFloat(row.discountedAmount || 0)).toFixed(2)
    agg.adjustedAmount = (parseFloat(agg.adjustedAmount) + parseFloat(row.adjustedAmount || 0)).toFixed(2)
    agg.allocatedAmount = (parseFloat(agg.allocatedAmount) + parseFloat(row.allocatedAmount || 0)).toFixed(2)
    agg.balanceAmount = (parseFloat(agg.balanceAmount) + parseFloat(row.balanceAmount || 0)).toFixed(2)
  }
  const result = Array.from(map.values())
  result.forEach(r => {
    const bal = parseFloat(r.balanceAmount)
    const alloc = parseFloat(r.allocatedAmount)
    if (bal <= 0) {
      r.status = 'FULLY_SETTLED'
    } else if (alloc > 0) {
      r.status = 'PARTIAL'
    } else {
      r.status = 'OPEN'
    }
  })
  return result
})

const handleDownload = () => {
  const rows = viewMode.value === 'customer' ? customerSummary.value : list.value
  const showAmount = hasAmountPermission.value
  const headers = ['应收单号', '客户', '原始金额', '折让金额', '调整金额', '核销金额', '余额', '状态']
  const lines = [headers.join(',')]
  for (const r of rows) {
    const no = viewMode.value === 'customer' ? '' : (r.arNo || '')
    const cust = viewMode.value === 'customer' ? (r.customerName || '') : customerName(r.customerId)
    const amt = (v: any) => showAmount ? (v || '0') : ''
    lines.push([
      no, cust,
      amt(r.originalAmount), amt(r.discountedAmount), amt(r.adjustedAmount), amt(r.allocatedAmount),
      amt(r.balanceAmount), statusLabel(r.status)
    ].join(','))
  }
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `应收查询_${Date.now()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const getList = async () => {
  loading.value = true
  try {
    // 传参前构建普通对象，解包响应式 Proxy，避免 customerId 被序列化成 {isTrusted,_vts} 污染 URL
    const params: any = { pageNo: queryParams.pageNo, pageSize: queryParams.pageSize }
    if (queryParams.arNo) params.arNo = queryParams.arNo
    if (queryParams.customerId) params.customerId = Number(queryParams.customerId)
    if (queryParams.status) params.status = queryParams.status
    if (queryParams.createTime) params.createTime = queryParams.createTime
    // 根据权限选择端点
    const apiMethod = hasAmountPermission.value
      ? AccountsReceivableApi.getAccountsReceivablePageAmount
      : AccountsReceivableApi.getAccountsReceivablePage
    const data = await apiMethod(params)
    list.value = data.list
    total.value = data.total
  } finally { loading.value = false }
}

const handleUncollected = () => { queryParams.status = ['OPEN', 'PARTIAL'] as any; handleQuery() }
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

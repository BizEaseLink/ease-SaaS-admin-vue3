<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px">
      <el-form-item label="收款单号" prop="receiptNo" class="!w-240px">
        <el-input
          v-model="queryParams.receiptNo"
          placeholder="请输入收款单号"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="客户" prop="customerId" class="!w-240px">
        <el-select
          v-model="queryParams.customerId"
          placeholder="请选择客户"
          clearable
          filterable
          class="!w-240px"
        >
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="收款时间" prop="receiptTime" class="!w-240px">
        <el-date-picker
          v-model="queryParams.receiptTime"
          value-format="YYYY-MM-DD"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:customer-receipt:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="收款单号" align="center" prop="receiptNo" />
      <el-table-column label="客户" align="center">
        <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
      </el-table-column>
      <el-table-column label="收款时间" align="center" prop="receiptTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="实收金额" align="center" prop="receiptAmount" width="120px">
        <template #default="scope">
          <span v-if="scope.row.receiptAmount">{{ formatAmount(scope.row.receiptAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="已核销金额" align="center" prop="allocatedAmount" width="120px">
        <template #default="scope">
          <span v-if="scope.row.allocatedAmount">{{ formatAmount(scope.row.allocatedAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" prop="status" width="100px">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="240px" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:customer-receipt:query']">查看</el-button>
          <el-button
            link
            type="danger"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleDelete(scope.row)"
            v-hasPermi="['fruit:customer-receipt:delete']"
          >
            删除
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:customer-receipt:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:customer-receipt:cancel']"
          >
            撤销确认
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

  <CustomerReceiptForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { CustomerReceiptApi, CustomerReceipt } from '@/api/fruit/customer-receipt'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { dateFormatter, formatAmount } from '@/utils/formatTime'
import CustomerReceiptForm from './CustomerReceiptForm.vue'

defineOptions({ name: 'CustomerReceipt' })

const message = useMessage()

const STATUS_OPTIONS = [
  { label: '草稿', value: 'DRAFT' },
  { label: '已确认', value: 'CONFIRMED' },
  { label: '已取消', value: 'CANCELLED' }
]

const STATUS_TAG: Record<string, string> = {
  DRAFT: 'info',
  CONFIRMED: 'success',
  CANCELLED: 'danger'
}

const statusLabel = (status: string) => {
  return STATUS_OPTIONS.find(s => s.value === status)?.label || status
}

const loading = ref(true)
const list = ref<CustomerReceipt[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  receiptNo: undefined,
  customerId: undefined,
  status: undefined,
  receiptTime: undefined
})

// 客户下拉选项
const customerOptions = ref<Customer[]>([])

const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}

const customerName = (customerId: number) => {
  return customerOptions.value.find(c => c.id === customerId)?.name || '-'
}

const getList = async () => {
  loading.value = true
  try {
    const data = await CustomerReceiptApi.getCustomerReceiptPage(queryParams)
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
  queryFormRef.value?.resetFields()
  handleQuery()
}

const formRef = ref()
const openForm = (type: 'create' | 'update' | 'detail', id?: number) => {
  formRef.value.open(type, id)
}

// 删除
const handleDelete = async (row: CustomerReceipt) => {
  try {
    await message.delConfirm()
    await CustomerReceiptApi.deleteCustomerReceipt(row.id!)
    message.success('删除成功')
    await getList()
  } catch {}
}

// 确认
const handleConfirm = async (row: CustomerReceipt) => {
  try {
    await message.confirm('确认该收款单？确认后将核销分配写入应收。')
    await CustomerReceiptApi.confirmCustomerReceipt(row.id!)
    message.success('确认成功')
    await getList()
  } catch {}
}

// 取消
const handleCancel = async (row: CustomerReceipt) => {
  try {
    const { value } = await message.prompt('请输入取消原因', '取消收款单', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: (val: string) => (val && val.trim() ? true : '取消原因不能为空')
    })
    await CustomerReceiptApi.cancelCustomerReceipt(row.id!, value)
    message.success('取消成功')
    await getList()
  } catch {}
}

onMounted(() => {
  getCustomerOptions()
  getList()
})
</script>

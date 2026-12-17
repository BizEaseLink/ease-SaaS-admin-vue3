<template>
  <ContentWrap>
    <div class="page-tip">
      <strong>折让管理</strong>：商业让利/折扣，确认后直接冲减对应客户的应收金额，不涉及赔偿性质。
    </div>
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px">
      <el-form-item label="折让单号" prop="discountNo" class="!w-240px">
        <el-input v-model="queryParams.discountNo" placeholder="请输入折让单号" clearable @keyup.enter="getList" class="!w-240px" />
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
      <el-form-item class="!w-full">
        <el-button @click="getList"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:sales-discount:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>

    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="折让单号" align="center" prop="discountNo" />
      <el-table-column label="客户" align="center">
        <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
      </el-table-column>
      <el-table-column label="折让金额" align="center" prop="discountAmount" width="120px">
        <template #default="scope">
          <span v-if="scope.row.discountAmount">{{ formatAmount(scope.row.discountAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" prop="status" width="100px">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="220px" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:sales-discount:query']">查看</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="primary" @click="openForm('update', scope.row.id)" v-hasPermi="['fruit:sales-discount:update']">编辑</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="success" @click="handleConfirm(scope.row)" v-hasPermi="['fruit:sales-discount:confirm']">确认</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="danger" @click="handleDelete(scope.row)" v-hasPermi="['fruit:sales-discount:delete']">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <DiscountForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { SalesDiscountApi, SalesDiscount } from '@/api/fruit/sales-discount'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { formatAmount } from '@/utils/formatTime'
import DiscountForm from './DiscountForm.vue'

defineOptions({ name: 'SalesDiscount' })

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

const customerOptions = ref<Customer[]>([])
const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}
const customerName = (customerId: number) => {
  return customerOptions.value.find(c => c.id === customerId)?.name || '-'
}

const loading = ref(true)
const list = ref<SalesDiscount[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  discountNo: undefined,
  customerId: undefined,
  status: undefined
})

const getList = async () => {
  loading.value = true
  try {
    const data = await SalesDiscountApi.getSalesDiscountPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const resetQuery = () => {
  queryFormRef.value?.resetFields()
  getList()
}

const formRef = ref()
const openForm = (type: 'create' | 'update' | 'detail', id?: number) => {
  formRef.value.open(type, id)
}

const handleConfirm = async (row: SalesDiscount) => {
  try {
    await message.confirm('确认该折让单？确认后将调减应收。')
    await SalesDiscountApi.confirmSalesDiscount(row.id!)
    message.success('确认成功')
    await getList()
  } catch {}
}

const handleDelete = async (row: SalesDiscount) => {
  try {
    await message.delConfirm()
    await SalesDiscountApi.deleteSalesDiscount(row.id!)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(() => {
  getCustomerOptions()
  getList()
})
</script>

<style scoped>
.page-tip {
  margin-bottom: 12px;
  padding: 10px 14px;
  background-color: #f5f7fa;
  border-left: 4px solid #409eff;
  font-size: 13px;
  color: #606266;
  line-height: 1.7;
}
.page-tip strong {
  color: #303133;
}
</style>

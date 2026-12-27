<template>
  <ContentWrap>
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px">
      <el-form-item label="退货单号" prop="returnNo" class="!w-240px">
        <el-input v-model="queryParams.returnNo" placeholder="请输入退货单号" clearable @keyup.enter="handleQuery" class="!w-240px" />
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
      <el-form-item label="退货时间" prop="returnTime" class="!w-240px">
        <el-date-picker v-model="queryParams.returnTime" value-format="YYYY-MM-DD" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" class="!w-220px" />
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:sales-return:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="退货单号" align="center" prop="returnNo" />
      <el-table-column label="客户" align="center">
        <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
      </el-table-column>
      <el-table-column label="退货时间" align="center" prop="returnTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="退货金额" align="center" prop="returnAmount" width="120px">
        <template #default="scope">
          <span v-if="scope.row.returnAmount">{{ formatAmount(scope.row.returnAmount) }}</span>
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
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:sales-return:query']">查看</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="danger" @click="handleDelete(scope.row)" v-hasPermi="['fruit:sales-return:delete']">删除</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="primary" @click="openForm('update', scope.row.id)" v-hasPermi="['fruit:sales-return:update']">编辑</el-button>
          <el-button v-if="scope.row.status === 'DRAFT'" link type="success" @click="handleConfirm(scope.row)" v-hasPermi="['fruit:sales-return:confirm']">确认</el-button>
          <el-button v-if="scope.row.status === 'CONFIRMED'" link type="warning" @click="handleCancel(scope.row)" v-hasPermi="['fruit:sales-return:cancel']">撤销确认</el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <SalesReturnForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { SalesReturnApi, SalesReturn } from '@/api/fruit/sales-return'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { dateFormatter, formatAmount } from '@/utils/formatTime'
import SalesReturnForm from './SalesReturnForm.vue'

defineOptions({ name: 'SalesReturn' })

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

const statusLabel = (status: string) => STATUS_OPTIONS.find(s => s.value === status)?.label || status

const loading = ref(true)
const list = ref<SalesReturn[]>([])
const total = ref(0)
const queryParams = reactive({ pageNo: 1, pageSize: 10, returnNo: undefined, customerId: undefined, status: undefined, returnTime: undefined })

const customerOptions = ref<Customer[]>([])
const getCustomerOptions = async () => { customerOptions.value = await CustomerApi.getCustomerSimpleList() }
const customerName = (customerId: number) => customerOptions.value.find(c => c.id === customerId)?.name || '-'

const getList = async () => {
  loading.value = true
  try {
    const data = await SalesReturnApi.getSalesReturnPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally { loading.value = false }
}

const handleQuery = () => { queryParams.pageNo = 1; getList() }
const resetQuery = () => { queryFormRef.value?.resetFields(); handleQuery() }

const formRef = ref()
const openForm = (type: 'create' | 'update' | 'detail', id?: number) => formRef.value.open(type, id)

const handleDelete = async (row: SalesReturn) => {
  try {
    await message.delConfirm()
    await SalesReturnApi.deleteSalesReturn(row.id!)
    message.success('删除成功')
    await getList()
  } catch {}
}

const handleConfirm = async (row: SalesReturn) => {
  try {
    await message.confirm('确认该退货单？确认后将库存回流并调整应收。')
    await SalesReturnApi.confirmSalesReturn(row.id!)
    message.success('确认成功')
    await getList()
  } catch {}
}

const handleCancel = async (row: SalesReturn) => {
  try {
    const { value } = await message.prompt('请输入取消原因', '取消退货单', {
      confirmButtonText: '确定', cancelButtonText: '取消',
      inputValidator: (val: string) => (val && val.trim() ? true : '取消原因不能为空')
    })
    await SalesReturnApi.cancelSalesReturn(row.id!, value)
    message.success('取消成功')
    await getList()
  } catch {}
}

onMounted(() => { getCustomerOptions(); getList() })
</script>

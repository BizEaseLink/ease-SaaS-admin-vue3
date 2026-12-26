<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px">
      <el-form-item label="发货单号" prop="deliveryNo" class="!w-240px">
        <el-input
          v-model="queryParams.deliveryNo"
          placeholder="请输入发货单号"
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
      <el-form-item label="发货时间" prop="deliveryTime" class="!w-240px">
        <el-date-picker
          v-model="queryParams.deliveryTime"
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
        <ExcelTableActions mode="both" type="SALES_DELIVERY" :filters="{ startTime: queryParams.deliveryTime && queryParams.deliveryTime[0], endTime: queryParams.deliveryTime && queryParams.deliveryTime[1], status: queryParams.status }" @success="getList" />
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:sales-delivery:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="发货单号" align="center" prop="deliveryNo" />
      <el-table-column label="客户" align="center">
        <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
      </el-table-column>
      <el-table-column label="发货时间" align="center" prop="deliveryTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="发货金额" align="center" prop="totalAmount" width="120px">
        <template #default="scope">
          <span v-if="scope.row.totalAmount">{{ formatAmount(scope.row.totalAmount) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" prop="status" width="100px">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="280px" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click="handlePrint(scope.row)" v-hasPermi="['fruit:print:query']">
            打印
          </el-button>
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:sales-delivery:query']">查看</el-button>
          <el-button
            link
            type="danger"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleDelete(scope.row)"
            v-hasPermi="['fruit:sales-delivery:delete']"
          >
            删除
          </el-button>
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 'DRAFT'"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:sales-delivery:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:sales-delivery:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:sales-delivery:cancel']"
          >
            反确认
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

  <DeliveryOrderForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { useRouter } from 'vue-router'
import { DeliveryOrderApi, DeliveryOrder } from '@/api/fruit/delivery-order'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { dateFormatter, formatAmount } from '@/utils/formatTime'
import DeliveryOrderForm from './DeliveryOrderForm.vue'

defineOptions({ name: 'DeliveryOrder' })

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

const router = useRouter()

/** 跳转打印预览页 */
function handlePrint(row: DeliveryOrder) {
  router.push({
    path: '/fruit/print-center/preview',
    query: { type: 'delivery-order', id: row.id }
  })
}

const loading = ref(true)
const list = ref<DeliveryOrder[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  deliveryNo: undefined,
  customerId: undefined,
  status: undefined,
  deliveryTime: undefined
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
    const data = await DeliveryOrderApi.getDeliveryOrderPage(queryParams)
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
const handleDelete = async (row: DeliveryOrder) => {
  try {
    await message.delConfirm()
    await DeliveryOrderApi.deleteDeliveryOrder(row.id!)
    message.success('删除成功')
    await getList()
  } catch {}
}

// 确认
const handleConfirm = async (row: DeliveryOrder) => {
  try {
    await message.confirm('确认该发货单？确认后将扣减库存并生成应收。')
    await DeliveryOrderApi.confirmDeliveryOrder(row.id!)
    message.success('确认成功')
    await getList()
  } catch {}
}

// 取消
const handleCancel = async (row: DeliveryOrder) => {
  try {
    const { value } = await message.prompt('请输入取消原因', '取消发货单', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: (val: string) => (val && val.trim() ? true : '取消原因不能为空')
    })
    await DeliveryOrderApi.cancelDeliveryOrder(row.id!, value)
    message.success('取消成功')
    await getList()
  } catch {}
}

onMounted(() => {
  getCustomerOptions()
  getList()
})
</script>

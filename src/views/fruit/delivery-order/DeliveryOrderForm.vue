<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1200"
    :init-height="650"
    class="delivery-order-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="类型" prop="type">
        <el-select v-model="form.type" placeholder="请选择类型" class="!w-240px" :disabled="isDetail">
          <el-option label="正常销售" value="NORMAL_SALE" />
          <el-option label="样品" value="SAMPLE" />
          <el-option label="内部领用" value="INTERNAL" />
          <el-option label="报废" value="SCRAP" />
          <el-option label="供应商退货" value="SUPPLIER_RETURN" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联订单" prop="salesOrderId" v-if="form.type === 'NORMAL_SALE'">
        <el-select
          v-model="form.salesOrderId"
          placeholder="选择已确认的销售订单"
          filterable
          class="!w-240px"
          :disabled="isDetail"
          @change="onSalesOrderChange"
        >
          <el-option
            v-for="o in confirmedOrderOptions"
            :key="o.id"
            :label="o.orderNo"
            :value="o.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="客户" prop="customerId">
        <el-select
          v-model="form.customerId"
          placeholder="选择客户"
          filterable
          class="!w-240px"
          :disabled="isDetail || form.type === 'NORMAL_SALE'"
          @change="onCustomerChange"
        >
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="出库仓库" prop="warehouseId">
        <el-select
          v-model="form.warehouseId"
          placeholder="请选择出库仓库（产品库）"
          filterable
          class="!w-240px"
          :disabled="isDetail"
          @change="onWarehouseChange"
        >
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="出库库位" prop="locationId">
        <el-select
          v-model="form.locationId"
          placeholder="请选择库位"
          filterable
          class="!w-240px"
          :disabled="isDetail || !form.warehouseId"
          @change="onLocationChange"
        >
          <el-option v-for="l in filteredLocationOptions" :key="l.id" :label="l.name" :value="l.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="发货时间" prop="deliveryTime">
        <el-date-picker
          v-model="form.deliveryTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择发货时间"
          :disabled="isDetail"
        />
      </el-form-item>

      <!-- 明细：多 SKU，每行选产品+批次+数量 -->
      <div class="delivery-items-tip">
        选择关联订单后，系统自动带出订单明细（产品、单价快照）；选择产品后自动加载 FIFO 候选批次（默认选最久批次），发货数量不得超过订单未发数量和批次可用余额。
      </div>
      <div class="delivery-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="360"
          class="delivery-items-table"
          :fit="false"
          show-summary
          :summary-method="getSummaries"
        >
          <el-table-column label="产品" width="200" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.productId"
                placeholder="选择产品"
                filterable
                size="small"
                :disabled="isDetail"
                @change="onProductChange(row)"
              >
                <el-option
                  v-for="p in filteredProductOptions"
                  :key="p.id"
                  :label="p.name"
                  :value="p.id"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="出库批次" width="240" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.batchId"
                placeholder="请先选产品"
                filterable
                size="small"
                :disabled="isDetail || !row.productId"
              >
                <el-option
                  v-for="b in batchChoicesOf(row)"
                  :key="b.batchId"
                  :label="batchLabelOf(b)"
                  :value="b.batchId"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量(kg)" width="180" fixed="left">
            <template #default="{ row }">
              <el-input-number
                v-model="row.quantity"
                :precision="3"
                :min="0.001"
                :step="1"
                placeholder="数量"
                size="small"
                :disabled="isDetail"
                class="!w-150px"
                @change="calcAmount(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="单价(元/kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="price-cell">{{ formatAmount(row.unitPrice) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="金额(元)" width="120" align="right">
            <template #default="{ row }">
              <span class="amount-cell">{{ formatAmount(row.amount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="批次可用(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="available-cell">{{ fmtQty(availableOf(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="订单未发(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="remain-cell">{{ fmtQty(remainToDeliver(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="120">
            <template #default="{ row }">
              <el-input v-model="row.remark" placeholder="备注" size="small" :disabled="isDetail" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ $index }">
              <el-button v-if="!isDetail" link type="danger" size="small" @click="removeItem($index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-form-item v-if="!isDetail">
        <el-button link type="primary" @click="addItem">+ 添加明细</el-button>
      </el-form-item>

      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" :disabled="isDetail" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button
        v-if="!isDetail"
        type="primary"
        :loading="submitting"
        v-hasPermi="[
          formType === 'update' ? 'fruit:sales-delivery:update' : 'fruit:sales-delivery:create'
        ]"
        @click="handleSubmit"
      >
        确 定
      </el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { DeliveryOrderApi, DeliveryOrder, DeliveryOrderItem, CandidateBatch } from '@/api/fruit/delivery-order'
import { SalesOrderApi, SalesOrder } from '@/api/fruit/sales-order'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { ProductApi, Product } from '@/api/fruit/product'
import { WarehouseApi, Warehouse } from '@/api/fruit/warehouse'
import { WarehouseLocationApi, WarehouseLocation } from '@/api/fruit/warehouse-location'
import { formatAmount } from '@/utils/formatTime'

defineOptions({ name: 'DeliveryOrderForm' })

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增发货单'
  if (formType.value === 'update') return '编辑发货单'
  return '发货单详情'
})

const formRef = ref()
const form = reactive<DeliveryOrder>({
  id: undefined,
  type: 'NORMAL_SALE',
  customerId: undefined,
  salesOrderId: undefined,
  warehouseId: undefined,
  locationId: undefined,
  deliveryTime: '',
  status: 'DRAFT',
  items: []
})

const rules = {
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择出库仓库', trigger: 'change' }],
  locationId: [{ required: true, message: '请选择出库库位', trigger: 'change' }],
  deliveryTime: [{ required: true, message: '请选择发货时间', trigger: 'change' }],
}

// 下拉选项
const customerOptions = ref<Customer[]>([])
const productOptions = ref<Product[]>([])
const warehouseOptions = ref<Warehouse[]>([])
const locationOptions = ref<WarehouseLocation[]>([])
const confirmedOrderOptions = ref<SalesOrder[]>([])
// 选中订单的详情（含 items），分页接口不返回明细，需单独缓存
const selectedOrderDetail = ref<SalesOrder | undefined>(undefined)

const filteredProductOptions = computed(() => {
  return productOptions.value.filter(p => p.category === 'FINISHED')
})

const filteredLocationOptions = computed(() => {
  if (!form.warehouseId) return locationOptions.value
  return locationOptions.value.filter(l => l.warehouseId === form.warehouseId)
})

// FIFO 候选批次缓存：productId -> CandidateBatch[]
const batchCache = ref<Record<number, CandidateBatch[]>>({})

const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}

const getProductOptions = async () => {
  productOptions.value = await ProductApi.getProductSimpleList()
}

const getWarehouseOptions = async () => {
  // 产品库
  warehouseOptions.value = await WarehouseApi.getWarehouseSimpleList({ type: 'PRODUCT' })
}

const getLocationOptions = async () => {
  locationOptions.value = await WarehouseLocationApi.getWarehouseLocationSimpleList({ warehouseType: 'PRODUCT' })
}

const getConfirmedOrderOptions = async () => {
  const data = await SalesOrderApi.getSalesOrderPage({ status: 'CONFIRMED', pageNo: 1, pageSize: 200 })
  confirmedOrderOptions.value = data.list
}

const onWarehouseChange = () => {
  form.locationId = undefined
}

const onLocationChange = () => {
  // 切换库位后，清空已有明细的批次选择（批次余额可能变化）
  form.items.forEach(item => {
    item.batchId = undefined
  })
}

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  resetForm()

  if (type === 'create') {
    // 默认发货时间为当前时间
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, '0')
    form.deliveryTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    form.items = []
  } else if (id) {
    // 查询详情
    const data = await DeliveryOrderApi.getDeliveryOrder(id)
    Object.assign(form, data)
    if (!form.items) form.items = []
    // 加载已有明细的候选批次
    for (const item of form.items) {
      if (item.productId) {
        await loadCandidateBatches(item.productId)
      }
    }
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const resetForm = () => {
  formRef.value?.resetFields()
  form.id = undefined
  form.type = 'NORMAL_SALE'
  form.customerId = undefined
  form.salesOrderId = undefined
  form.warehouseId = undefined
  form.locationId = undefined
  form.deliveryTime = ''
  form.status = 'DRAFT'
  form.remark = ''
  form.items = []
  batchCache.value = {}
  selectedOrderDetail.value = undefined
}

// 添加明细行
const addItem = () => {
  form.items.push({
    productId: undefined,
    batchId: undefined,
    quantity: '',
    weight: '',
    unitPrice: '',
    amount: '',
    remark: ''
  })
}

// 删除明细行
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

// 关联订单变更：带出客户 + 明细（产品、单价快照）
const onSalesOrderChange = async (orderId: number) => {
  // 分页接口不返回明细，需调详情接口拿 items
  let order: SalesOrder | undefined
  try {
    order = await SalesOrderApi.getSalesOrder(orderId)
  } catch {
    order = confirmedOrderOptions.value.find(o => o.id === orderId)
  }
  if (!order) return

  selectedOrderDetail.value = order
  form.customerId = order.customerId

  // 用订单明细初始化发货明细
  if (order.items && order.items.length > 0) {
    form.items = order.items.map(item => ({
      productId: item.productId,
      batchId: undefined,
      quantity: '',
      weight: '',
      unitPrice: item.unitPrice, // 单价快照自动带出
      amount: '',
      remark: ''
    }))

    // 加载每个产品的候选批次
    for (const item of form.items) {
      if (item.productId) {
        await loadCandidateBatches(item.productId)
      }
    }
  }
}

const onCustomerChange = () => {
  // 客户变更时不影响明细
}

// 产品变更：清空批次、数量，单价从订单明细带出，加载候选批次
const onProductChange = async (row: DeliveryOrderItem) => {
  row.batchId = undefined
  row.quantity = ''
  row.weight = ''
  row.amount = ''

  // 从订单明细带出单价
  if (form.salesOrderId && selectedOrderDetail.value?.items) {
    const orderItem = selectedOrderDetail.value.items.find(item => item.productId === row.productId)
    if (orderItem) {
      row.unitPrice = orderItem.unitPrice
    }
  }

  // 加载候选批次
  await loadCandidateBatches(row.productId)
  calcAmount(row)
}

// 加载 FIFO 候选批次
const loadCandidateBatches = async (productId: number) => {
  // 候选批次按关联销售订单聚合查询（后端 orderId 必填），
  // 无 salesOrderId（如 SAMPLE/INTERNAL/SCRAP 等不关联订单的发货单）时跳过，
  // 避免传空 orderId 触发后端 @NotNull 400
  if (!form.warehouseId || !form.salesOrderId) {
    batchCache.value[productId] = []
    return
  }
  try {
    const batches = await DeliveryOrderApi.getCandidateBatches({
      orderId: form.salesOrderId
    })
    batchCache.value[productId] = batches
    // 默认选最久批次（第一个）
    const row = form.items.find(item => item.productId === productId)
    if (row && !row.batchId && batches.length > 0) {
      row.batchId = batches[0].batchId
    }
  } catch {
    batchCache.value[productId] = []
  }
}

const batchChoicesOf = (row: DeliveryOrderItem) => {
  if (!row.productId) return []
  return batchCache.value[row.productId] || []
}

const batchLabelOf = (b: CandidateBatch) => {
  return `${b.batchNo}（可用 ${fmtQty(b.quantity)} kg）`
}

const availableOf = (row: DeliveryOrderItem) => {
  const batches = batchChoicesOf(row)
  const batch = batches.find(b => b.batchId === row.batchId)
  return batch ? batch.quantity : 0
}

// 订单未发数量 = 订单数量 - 已发数量
const remainToDeliver = (row: DeliveryOrderItem) => {
  if (!selectedOrderDetail.value?.items) return '-'
  const orderItem = selectedOrderDetail.value.items.find(item => item.productId === row.productId)
  if (!orderItem) return '-'
  const orderQty = parseFloat(orderItem.quantity) || 0
  const deliveredQty = parseFloat(orderItem.deliveredQuantity) || 0
  return (orderQty - deliveredQty).toFixed(3)
}

const fmtQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '-'
  const num = Number(val)
  if (isNaN(num)) return String(val)
  return num.toFixed(3)
}

// 计算金额 = quantity × unitPrice
const calcAmount = (row: DeliveryOrderItem) => {
  if (row.quantity && row.unitPrice) {
    const qty = parseFloat(row.quantity)
    const price = parseFloat(row.unitPrice)
    if (!isNaN(qty) && !isNaN(price)) {
      row.amount = (qty * price).toFixed(2)
      row.weight = row.quantity // 重量默认等于数量（kg）
    } else {
      row.amount = ''
    }
  } else {
    row.amount = ''
  }
}

// 表格合计
const getSummaries = (param: any) => {
  const { columns, data } = param
  const sums: string[] = []
  columns.forEach((column: any, index: number) => {
    if (index === 0) {
      sums[index] = '合计'
      return
    }
    if (column.property === 'quantity') {
      const totalQty = data.reduce((sum: number, row: any) => {
        const val = parseFloat(row.quantity) || 0
        return sum + val
      }, 0)
      sums[index] = fmtQty(totalQty)
    } else if (column.property === 'amount') {
      const totalAmount = data.reduce((sum: number, row: any) => {
        const val = parseFloat(row.amount) || 0
        return sum + val
      }, 0)
      sums[index] = formatAmount(totalAmount.toFixed(2))
    } else {
      sums[index] = ''
    }
  })
  return sums
}

// 提交
const handleSubmit = async () => {
  await formRef.value.validate()

  // 校验明细
  if (!form.items || form.items.length === 0) {
    message.error('请至少添加一条明细')
    return
  }
  for (const item of form.items) {
    if (!item.productId) {
      message.error('请选择产品')
      return
    }
    if (!item.batchId) {
      message.error('请选择出库批次')
      return
    }
    if (!item.quantity || parseFloat(item.quantity) <= 0) {
      message.error('数量必须大于0')
      return
    }
  }

  // 校验发货数量不超过批次可用余额
  for (const item of form.items) {
    const available = availableOf(item)
    if (parseFloat(item.quantity) > parseFloat(available)) {
      message.error(`产品发货数量超过批次可用余额（${fmtQty(available)} kg）`)
      return
    }
  }

  submitting.value = true
  try {
    const submitData = {
      ...form,
      items: form.items.map(item => ({
        productId: item.productId,
        batchId: item.batchId,
        quantity: item.quantity.toString(),
        weight: item.weight.toString(),
        unitPrice: item.unitPrice.toString()
      }))
    }

    if (formType.value === 'update') {
      await DeliveryOrderApi.updateDeliveryOrder(submitData)
      message.success('修改成功')
    } else {
      await DeliveryOrderApi.createDeliveryOrder(submitData)
      message.success('新增成功')
    }
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  getCustomerOptions()
  getProductOptions()
  getWarehouseOptions()
  getLocationOptions()
  getConfirmedOrderOptions()
})
</script>

<style scoped>
.delivery-items-tip {
  margin: 10px 0;
  padding: 8px 12px;
  background-color: #f5f7fa;
  border-left: 4px solid #409eff;
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
}

.delivery-items-table-wrap {
  margin-bottom: 10px;
}

.price-cell {
  color: #909399;
}

.amount-cell {
  font-weight: bold;
  color: #409eff;
}

.available-cell {
  color: #67c23a;
}

.remain-cell {
  color: #e6a23c;
}
</style>

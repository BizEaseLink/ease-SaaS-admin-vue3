<template>
  <ResizeDialog :title="dialogTitle" v-model="visible" :init-width="1000" :init-height="600" class="sales-return-form-root">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="原发货单" prop="deliveryId">
        <el-select v-model="form.deliveryId" placeholder="选择已确认的发货单" filterable class="!w-240px" :disabled="isDetail" @change="onDeliveryChange">
          <el-option v-for="d in deliveryOptions" :key="d.id" :label="d.deliveryNo" :value="d.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="退货入库仓库" prop="warehouseId">
        <el-select v-model="form.warehouseId" placeholder="选择产品库" filterable class="!w-240px" :disabled="isDetail" @change="onWarehouseChange">
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="退货入库库位" prop="locationId">
        <el-select v-model="form.locationId" placeholder="选择库位" filterable class="!w-240px" :disabled="isDetail || !form.warehouseId">
          <el-option v-for="l in filteredLocationOptions" :key="l.id" :label="l.name" :value="l.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="退货时间" prop="returnTime">
        <el-date-picker v-model="form.returnTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择退货时间" :disabled="isDetail" />
      </el-form-item>

      <div class="return-items-tip">选择发货单后自动带出明细（产品、单价快照、批次）；退货数量不得超过原发货数量。</div>
      <div class="return-items-table-wrap">
        <el-table :data="form.items" border size="small" max-height="320" class="return-items-table" :fit="false" show-summary :summary-method="getSummaries">
          <el-table-column label="产品" align="center">
            <template #default="{ row }">{{ productName(row.productId) }}</template>
          </el-table-column>
          <el-table-column label="退货批次" align="center" prop="batchId" />
          <el-table-column label="单价(元/kg)" align="center" width="120">
            <template #default="{ row }">
              <span class="price-cell">{{ formatAmount(row.unitPrice) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="退货数量(kg)" width="200">
            <template #default="{ row }">
              <el-input-number v-model="row.quantity" :precision="3" :min="0.001" :step="1" placeholder="数量" size="small" :disabled="isDetail" class="!w-150px" @change="calcAmount(row)" />
            </template>
          </el-table-column>
          <el-table-column label="可退数量(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="available-cell">{{ fmtQty(availableToReturn(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="金额(元)" width="120" align="right">
            <template #default="{ row }">
              <span class="amount-cell">{{ formatAmount(row.amount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="120">
            <template #default="{ row }">
              <el-input v-model="row.remark" placeholder="备注" size="small" :disabled="isDetail" />
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" :disabled="isDetail" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button v-if="!isDetail" type="primary" :loading="submitting"
        v-hasPermi="[formType === 'update' ? 'fruit:sales-return:update' : 'fruit:sales-return:create']"
        @click="handleSubmit">确 定</el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { SalesReturnApi, SalesReturn, SalesReturnItem } from '@/api/fruit/sales-return'
import { DeliveryOrderApi, DeliveryOrder } from '@/api/fruit/delivery-order'
import { ProductApi, Product } from '@/api/fruit/product'
import { WarehouseApi, Warehouse } from '@/api/fruit/warehouse'
import { WarehouseLocationApi, WarehouseLocation } from '@/api/fruit/warehouse-location'
import { formatAmount } from '@/utils/formatTime'

defineOptions({ name: 'SalesReturnForm' })

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增退货单'
  if (formType.value === 'update') return '编辑退货单'
  return '退货单详情'
})

const formRef = ref()
const form = reactive<SalesReturn>({
  id: undefined, deliveryId: undefined, warehouseId: undefined, locationId: undefined,
  returnTime: '', status: 'DRAFT', items: []
})

const rules = {
  deliveryId: [{ required: true, message: '请选择原发货单', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择退货入库仓库', trigger: 'change' }],
  locationId: [{ required: true, message: '请选择退货入库库位', trigger: 'change' }],
  returnTime: [{ required: true, message: '请选择退货时间', trigger: 'change' }]
}

const deliveryOptions = ref<DeliveryOrder[]>([])
// 选中发货单的详情（含 items），分页接口不返回明细，需单独缓存
const selectedDeliveryDetail = ref<DeliveryOrder | undefined>(undefined)
const productOptions = ref<Product[]>([])
const warehouseOptions = ref<Warehouse[]>([])
const locationOptions = ref<WarehouseLocation[]>([])

const filteredLocationOptions = computed(() => {
  if (!form.warehouseId) return locationOptions.value
  return locationOptions.value.filter(l => l.warehouseId === form.warehouseId)
})

const productName = (productId: number) => productOptions.value.find(p => p.id === productId)?.name || '-'

const getOptions = async () => {
  const deliveryData = await DeliveryOrderApi.getDeliveryOrderPage({ status: 'CONFIRMED', pageNo: 1, pageSize: 200 })
  deliveryOptions.value = deliveryData.list
  productOptions.value = await ProductApi.getProductSimpleList()
  warehouseOptions.value = await WarehouseApi.getWarehouseSimpleList({ type: 'PRODUCT' })
  locationOptions.value = await WarehouseLocationApi.getWarehouseLocationSimpleList({ warehouseType: 'PRODUCT' })
}

const onWarehouseChange = () => { form.locationId = undefined }

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  formRef.value?.resetFields()
  Object.assign(form, { id: undefined, deliveryId: undefined, warehouseId: undefined, locationId: undefined, returnTime: '', status: 'DRAFT', remark: '', items: [] })
  selectedDeliveryDetail.value = undefined

  if (type === 'create') {
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, '0')
    form.returnTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  } else if (id) {
    const data = await SalesReturnApi.getSalesReturn(id)
    Object.assign(form, data)
    if (!form.items) form.items = []
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const onDeliveryChange = async (deliveryId: number) => {
  // 分页接口不返回明细，需调详情接口拿 items
  let delivery: DeliveryOrder | undefined
  try {
    delivery = await DeliveryOrderApi.getDeliveryOrder(deliveryId)
  } catch {
    delivery = deliveryOptions.value.find(d => d.id === deliveryId)
  }
  if (!delivery) return

  selectedDeliveryDetail.value = delivery
  if ((delivery as any).customerId !== undefined) form.customerId = (delivery as any).customerId
  if (delivery.items && delivery.items.length > 0) {
    form.items = delivery.items.map(item => ({
      productId: item.productId,
      batchId: item.batchId,
      quantity: '',
      unitPrice: item.unitPrice,
      amount: '',
      remark: ''
    }))
  }
}

const fmtQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '-'
  const num = Number(val)
  if (isNaN(num)) return String(val)
  return num.toFixed(3)
}

const availableToReturn = (row: SalesReturnItem) => {
  // 可退数量 = 原发货单该产品的发货数量（扣除已退需后端累计，此处按原发货数量上限展示）
  if (!selectedDeliveryDetail.value?.items) return '-'
  const deliveryItem = selectedDeliveryDetail.value.items.find(item => item.productId === row.productId)
  if (!deliveryItem) return '-'
  return parseFloat(deliveryItem.quantity) || 0
}

const calcAmount = (row: SalesReturnItem) => {
  if (row.quantity && row.unitPrice) {
    const qty = parseFloat(row.quantity)
    const price = parseFloat(row.unitPrice)
    if (!isNaN(qty) && !isNaN(price)) {
      row.amount = (qty * price).toFixed(2)
    } else {
      row.amount = ''
    }
  } else {
    row.amount = ''
  }
}

const getSummaries = (param: any) => {
  const { columns, data } = param
  const sums: string[] = []
  columns.forEach((column: any, index: number) => {
    if (index === 0) { sums[index] = '合计'; return }
    if (column.property === 'quantity') {
      const total = data.reduce((sum: number, row: any) => sum + (parseFloat(row.quantity) || 0), 0)
      sums[index] = fmtQty(total)
    } else if (column.property === 'amount') {
      const total = data.reduce((sum: number, row: any) => sum + (parseFloat(row.amount) || 0), 0)
      sums[index] = formatAmount(total.toFixed(2))
    } else { sums[index] = '' }
  })
  return sums
}

const handleSubmit = async () => {
  await formRef.value.validate()
  if (!form.items || form.items.length === 0) {
    message.error('请至少添加一条明细')
    return
  }
  for (const item of form.items) {
    if (!item.quantity || parseFloat(item.quantity) <= 0) {
      message.error('退货数量必须大于0')
      return
    }
  }
  submitting.value = true
  try {
    const submitData = {
      ...form,
      items: form.items.map(item => ({
        ...item,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString()
      }))
    }
    if (formType.value === 'update') {
      await SalesReturnApi.updateSalesReturn(submitData)
      message.success('修改成功')
    } else {
      await SalesReturnApi.createSalesReturn(submitData)
      message.success('新增成功')
    }
    visible.value = false
    emit('success')
  } finally { submitting.value = false }
}

onMounted(getOptions)
</script>

<style scoped>
.return-items-tip { margin: 10px 0; padding: 8px 12px; background-color: #f5f7fa; border-left: 4px solid #409eff; font-size: 13px; color: #606266; }
.return-items-table-wrap { margin-bottom: 10px; }
.price-cell { color: #909399; }
.amount-cell { font-weight: bold; color: #409eff; }
.available-cell { color: #e6a23c; }
</style>

<template>
  <ResizeDialog :title="dialogTitle" v-model="visible" :init-width="800" :init-height="550" class="claim-form-root">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="客户" prop="customerId">
        <el-select v-model="form.customerId" placeholder="请选择客户" filterable class="!w-240px" :disabled="isDetail">
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联订单">
        <el-select v-model="form.orderId" placeholder="选择销售订单（可选）" filterable clearable class="!w-240px" :disabled="isDetail" @change="onOrderChange">
          <el-option v-for="o in orderOptions" :key="o.id" :label="o.orderNo" :value="o.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联发货单">
        <el-select v-model="form.deliveryId" placeholder="选择发货单（可选）" filterable clearable class="!w-240px" :disabled="isDetail" @change="onDeliveryChange">
          <el-option v-for="d in deliveryOptions" :key="d.id" :label="d.deliveryNo" :value="d.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品">
        <el-select v-model="form.productId" placeholder="选择产品（可选）" filterable clearable class="!w-240px" :disabled="isDetail">
          <el-option v-for="p in filteredProductOptions" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="索赔金额" prop="claimAmount">
        <el-input-number v-model="form.claimAmount" :precision="2" :min="0.01" :step="100" placeholder="请输入索赔金额" class="!w-240px" :disabled="isDetail" />
      </el-form-item>
      <el-form-item label="处理方式" prop="handleType">
        <el-select v-model="form.handleType" placeholder="请选择处理方式" class="!w-240px" :disabled="isDetail">
          <el-option label="单独赔偿" value="SEPARATE_COMPENSATION" />
          <el-option label="冲减应收" value="AR_REDUCTION" />
        </el-select>
      </el-form-item>
      <el-form-item label="问题原因" prop="reason">
        <el-input v-model="form.reason" type="textarea" :rows="3" placeholder="请描述问题原因" :disabled="isDetail" />
      </el-form-item>
      <el-form-item label="证据附件">
        <el-input v-model="form.evidenceUrl" placeholder="证据附件 URL（可选）" :disabled="isDetail" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" :disabled="isDetail" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button v-if="!isDetail" type="primary" :loading="submitting"
        v-hasPermi="[formType === 'update' ? 'fruit:claim:update' : 'fruit:claim:create']"
        @click="handleSubmit">确 定</el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { ClaimApi, Claim } from '@/api/fruit/claim'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { ProductApi, Product } from '@/api/fruit/product'
import { SalesOrderApi, SalesOrder } from '@/api/fruit/sales-order'
import { DeliveryOrderApi, DeliveryOrder } from '@/api/fruit/delivery-order'

defineOptions({ name: 'ClaimForm' })

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增索赔单'
  if (formType.value === 'update') return '编辑索赔单'
  return '索赔单详情'
})

const formRef = ref()
const form = reactive<Claim>({
  customerId: undefined,
  orderId: undefined,
  deliveryId: undefined,
  productId: undefined,
  claimAmount: undefined,
  handleType: undefined,
  reason: '',
  evidenceUrl: '',
  remark: ''
})

const rules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  claimAmount: [{ required: true, message: '请输入索赔金额', trigger: 'blur' }],
  handleType: [{ required: true, message: '请选择处理方式', trigger: 'change' }],
  reason: [{ required: true, message: '请描述问题原因', trigger: 'blur' }]
}

const customerOptions = ref<Customer[]>([])
const productOptions = ref<Product[]>([])
const orderOptions = ref<SalesOrder[]>([])
const deliveryOptions = ref<DeliveryOrder[]>([])
// 选中订单/发货单后，仅允许选择这些单据明细里的产品
const availableProductIds = ref<number[]>([])

const filteredProductOptions = computed(() => {
  if (availableProductIds.value.length === 0) return productOptions.value
  return productOptions.value.filter(p => availableProductIds.value.includes(p.id))
})

const getOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
  productOptions.value = await ProductApi.getProductSimpleList()
  const orderData = await SalesOrderApi.getSalesOrderPage({ pageNo: 1, pageSize: 200 })
  orderOptions.value = orderData.list
  const deliveryData = await DeliveryOrderApi.getDeliveryOrderPage({ pageNo: 1, pageSize: 200 })
  deliveryOptions.value = deliveryData.list
}

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  formRef.value?.resetFields()
  Object.assign(form, {
    customerId: undefined, orderId: undefined, deliveryId: undefined, productId: undefined,
    claimAmount: undefined, handleType: undefined, reason: '', evidenceUrl: '', remark: ''
  })
  availableProductIds.value = []
  if (type !== 'create' && id) {
    const data = await ClaimApi.getClaim(id)
    Object.assign(form, data)
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const collectProductIds = (items: any[] | undefined) => {
  if (!items || !items.length) return []
  return items.map(i => i.productId).filter((id: number) => id != null)
}

const onOrderChange = async (orderId: number | undefined) => {
  form.productId = undefined
  if (!orderId) {
    availableProductIds.value = []
    return
  }
  try {
    const order = await SalesOrderApi.getSalesOrder(orderId)
    availableProductIds.value = collectProductIds(order.items)
  } catch {
    availableProductIds.value = []
  }
}

const onDeliveryChange = async (deliveryId: number | undefined) => {
  form.productId = undefined
  if (!deliveryId) {
    availableProductIds.value = []
    return
  }
  try {
    const delivery = await DeliveryOrderApi.getDeliveryOrder(deliveryId)
    availableProductIds.value = collectProductIds(delivery.items)
  } catch {
    availableProductIds.value = []
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    const submitData = { ...form, claimAmount: form.claimAmount!.toString() }
    if (formType.value === 'update') {
      await ClaimApi.updateClaim(submitData)
      message.success('修改成功')
    } else {
      await ClaimApi.createClaim(submitData)
      message.success('新增成功')
    }
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

onMounted(getOptions)
</script>

<template>
  <ResizeDialog :title="dialogTitle" v-model="visible" :init-width="700" :init-height="500" class="discount-form-root">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="客户" prop="customerId">
        <el-select v-model="form.customerId" placeholder="请选择客户" filterable class="!w-240px" :disabled="isDetail">
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联发货单" prop="deliveryId">
        <el-select v-model="form.deliveryId" placeholder="请选择发货单" filterable class="!w-240px" :disabled="isDetail">
          <el-option v-for="d in deliveryOptions" :key="d.id" :label="d.deliveryNo" :value="d.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="折让金额" prop="discountAmount">
        <el-input-number v-model="form.discountAmount" :precision="2" :min="0.01" :step="100" placeholder="请输入折让金额" class="!w-240px" :disabled="isDetail" />
      </el-form-item>
      <el-form-item label="折让原因" prop="reason">
        <el-input v-model="form.reason" type="textarea" :rows="3" placeholder="请描述折让原因" :disabled="isDetail" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" :disabled="isDetail" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button v-if="!isDetail" type="primary" :loading="submitting"
        v-hasPermi="[formType === 'update' ? 'fruit:sales-discount:update' : 'fruit:sales-discount:create']"
        @click="handleSubmit">确 定</el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { SalesDiscountApi, SalesDiscount } from '@/api/fruit/sales-discount'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { DeliveryOrderApi, DeliveryOrder } from '@/api/fruit/delivery-order'

defineOptions({ name: 'DiscountForm' })

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增折让单'
  if (formType.value === 'update') return '编辑折让单'
  return '折让单详情'
})

const formRef = ref()
const form = reactive<SalesDiscount>({
  customerId: undefined,
  deliveryId: undefined,
  discountAmount: undefined,
  reason: '',
  remark: ''
})

const rules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  deliveryId: [{ required: true, message: '请选择发货单', trigger: 'change' }],
  discountAmount: [{ required: true, message: '请输入折让金额', trigger: 'blur' }],
  reason: [{ required: true, message: '请描述折让原因', trigger: 'blur' }]
}

const customerOptions = ref<Customer[]>([])
const deliveryOptions = ref<DeliveryOrder[]>([])

const getOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
  const data = await DeliveryOrderApi.getDeliveryOrderPage({ pageNo: 1, pageSize: 200 })
  deliveryOptions.value = data.list
}

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  formRef.value?.resetFields()
  Object.assign(form, { customerId: undefined, deliveryId: undefined, discountAmount: undefined, reason: '', remark: '' })
  if (type !== 'create' && id) {
    const data = await SalesDiscountApi.getSalesDiscount(id)
    Object.assign(form, data)
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const handleSubmit = async () => {
  await formRef.value.validate()
  submitting.value = true
  try {
    const submitData = { ...form, discountAmount: form.discountAmount!.toString() }
    if (formType.value === 'update') {
      await SalesDiscountApi.updateSalesDiscount(submitData)
      message.success('修改成功')
    } else {
      await SalesDiscountApi.createSalesDiscount(submitData)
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

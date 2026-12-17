<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1100"
    :init-height="600"
    class="sales-order-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="客户" prop="customerId">
        <el-select
          v-model="form.customerId"
          placeholder="请选择客户"
          filterable
          class="!w-240px"
          :disabled="isDetail"
        >
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="下单时间" prop="orderTime">
        <el-date-picker
          v-model="form.orderTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择下单时间"
          :disabled="isDetail"
        />
      </el-form-item>

      <!-- 明细：多 SKU，选产品 + 数量 + 单价，自动算金额 -->
      <div class="sales-order-items-tip">
        明细可添加多个成品 SKU（仅可选 FINISHED 分类产品）；录入重量(kg)后自动换算为产品单位的件数，非整数件数会提示最近整数重量；录入重量和单价后自动计算金额。
      </div>
      <div class="sales-order-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="360"
          class="sales-order-items-table"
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
          <el-table-column label="重量(kg)" width="160" fixed="left">
            <template #default="{ row }">
              <el-input-number
                v-model="row.quantity"
                :precision="3"
                :min="0.001"
                :step="1"
                placeholder="重量"
                size="small"
                :disabled="isDetail"
                class="!w-130px"
                @change="calcAmount(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="件数" width="140" align="right">
            <template #default="{ row }">
              <span class="count-cell">
                {{ countOf(row) === '' ? '-' : countOf(row) }}
                <span v-if="row.productId && unitOf(row)" class="count-unit">{{ unitLabel(unitOf(row)) }}</span>
              </span>
            </template>
          </el-table-column>
          <el-table-column label="非整数提示" min-width="200" align="left">
            <template #default="{ row }">
              <span v-if="nearestWeightHint(row)" class="hint-cell">{{ nearestWeightHint(row) }}</span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="单价(元/kg)" width="180">
            <template #default="{ row }">
              <el-input-number
                v-model="row.unitPrice"
                :precision="4"
                :min="0"
                :step="0.1"
                placeholder="单价"
                size="small"
                :disabled="isDetail"
                class="!w-150px"
                @change="calcAmount(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="金额(元)" width="120" align="right">
            <template #default="{ row }">
              <span class="amount-cell">{{ formatAmount(row.amount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="已发数量(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="delivered-cell">{{ formatAmount(row.deliveredQuantity) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="140">
            <template #default="{ row }">
              <el-input v-model="row.remark" placeholder="备注" size="small" :disabled="isDetail" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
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
          formType === 'update' ? 'fruit:sales-order:update' : 'fruit:sales-order:create'
        ]"
        @click="handleSubmit"
      >
        确 定
      </el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { SalesOrderApi, SalesOrder, SalesOrderItem } from '@/api/fruit/sales-order'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { ProductApi, Product } from '@/api/fruit/product'
import { formatAmount } from '@/utils/formatTime'

defineOptions({ name: 'SalesOrderForm' })

// 单位换算系数：1 个单位 = factor kg（与后端 UnitConvertUtil 口径一致）
const UNIT_FACTOR_MAP: Record<string, number> = {
  kg: 1,
  jin: 0.5,
  ton: 1000,
  box_12_5: 12.5,
  box_10: 10,
  bag_20: 20
}

// COUNT 类型单位（计数单位），禁止参与重量换算（INV-28）
const COUNT_UNITS = ['piece', 'basket']

const unitLabel = (unit: string) => {
  const map: Record<string, string> = {
    kg: '千克', jin: '斤', ton: '吨', box_12_5: '箱(12.5kg)', box_10: '箱(10kg)',
    bag_20: '袋(20kg)', piece: '件', basket: '筐'
  }
  return map[unit] || unit
}

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增销售订单'
  if (formType.value === 'update') return '编辑销售订单'
  return '销售订单详情'
})

const formRef = ref()
const form = reactive<SalesOrder>({
  id: undefined,
  customerId: undefined,
  orderTime: '',
  orderAmount: '',
  status: 'DRAFT',
  items: []
})

const rules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  orderTime: [{ required: true, message: '请选择下单时间', trigger: 'change' }]
}

// 客户下拉选项
const customerOptions = ref<Customer[]>([])

// 产品下拉选项（过滤 FINISHED 分类）
const productOptions = ref<Product[]>([])
const filteredProductOptions = computed(() => {
  return productOptions.value.filter(p => p.category === 'FINISHED')
})

const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}

const getProductOptions = async () => {
  productOptions.value = await ProductApi.getProductSimpleList()
}

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  resetForm()

  if (type === 'create') {
    // 默认下单时间为当前时间
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, '0')
    form.orderTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    form.items = []
  } else if (id) {
    // 查询详情
    const data = await SalesOrderApi.getSalesOrder(id)
    Object.assign(form, data)
    if (!form.items) form.items = []
    // 详情回显时补齐产品单位，用于件数换算
    form.items.forEach(item => {
      if (item.productId && !(item as any).unit) {
        const p = productOptions.value.find(pp => pp.id === item.productId)
        ;(item as any).unit = p?.unit || 'kg'
      }
    })
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const resetForm = () => {
  formRef.value?.resetFields()
  form.id = undefined
  form.customerId = undefined
  form.orderTime = ''
  form.orderAmount = ''
  form.status = 'DRAFT'
  form.confirmUser = undefined
  form.confirmTime = undefined
  form.cancelReason = undefined
  form.remark = ''
  form.items = []
}

// 添加明细行
const addItem = () => {
  form.items.push({
    productId: undefined,
    quantity: '',
    unitPrice: '',
    amount: '',
    deliveredQuantity: '',
    remark: ''
  })
}

// 删除明细行
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

// 产品变更：清空已选数量/单价/金额，已发数量回显
const onProductChange = (row: SalesOrderItem) => {
  row.quantity = ''
  row.unitPrice = ''
  row.amount = ''
  // 记录产品单位，用于件数换算
  const product = productOptions.value.find(p => p.id === row.productId)
  ;(row as any).unit = product?.unit || 'kg'
  // 已发数量在查询详情时已填充，新建时为空
  if (!row.deliveredQuantity) {
    row.deliveredQuantity = ''
  }
  calcAmount(row)
}

// 取明细行的产品单位
const unitOf = (row: SalesOrderItem): string => (row as any).unit || 'kg'

// 件数 = 重量(kg) ÷ 单位系数（1 单位 = factor kg）；COUNT 单位不可换算（INV-28）
const countOf = (row: SalesOrderItem): number | '' => {
  if (!row.quantity) return ''
  const unit = unitOf(row)
  if (COUNT_UNITS.includes(unit)) return ''
  const weight = parseFloat(row.quantity)
  if (isNaN(weight)) return ''
  const factor = UNIT_FACTOR_MAP[unit]
  if (factor == null) return ''
  return weight / factor
}

// 非整数件数时，最近整数重量提示（kg）；COUNT 单位提示不可换算
const nearestWeightHint = (row: SalesOrderItem): string => {
  const unit = unitOf(row)
  if (COUNT_UNITS.includes(unit)) return '计数单位不可换算，请按件数直接录入'
  const count = countOf(row)
  if (count === '' || Number.isInteger(count)) return ''
  const factor = UNIT_FACTOR_MAP[unit] ?? 1
  const nearestCount = Math.round(count)
  return `非整数件数，最近整数重量为 ${(nearestCount * factor).toFixed(3)} kg（${nearestCount} ${unitLabel(unit)}）`
}

// 计算金额 = quantity × unitPrice
const calcAmount = (row: SalesOrderItem) => {
  if (row.quantity && row.unitPrice) {
    const qty = parseFloat(row.quantity)
    const price = parseFloat(row.unitPrice)
    if (!isNaN(qty) && !isNaN(price)) {
      // 金额保留2位小数，四舍五入
      row.amount = (qty * price).toFixed(2)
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
      // 数量合计
      const totalQty = data.reduce((sum: number, row: any) => {
        const val = parseFloat(row.quantity) || 0
        return sum + val
      }, 0)
      sums[index] = formatAmount(totalQty.toFixed(3))
    } else if (column.property === 'amount') {
      // 金额合计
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
    if (!item.quantity || parseFloat(item.quantity) <= 0) {
      message.error('数量必须大于0')
      return
    }
    if (item.unitPrice === '' || item.unitPrice === null || item.unitPrice === undefined) {
      message.error('请输入单价')
      return
    }
    if (parseFloat(item.unitPrice) < 0) {
      message.error('单价不能为负数')
      return
    }
  }

  submitting.value = true
  try {
    // 将数值类型转为字符串（后端 BigDecimal 期望字符串）
    const submitData = {
      ...form,
      items: form.items.map(item => ({
        ...item,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString()
      }))
    }

    if (formType.value === 'update') {
      await SalesOrderApi.updateSalesOrder(submitData)
      message.success('修改成功')
    } else {
      await SalesOrderApi.createSalesOrder(submitData)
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
})
</script>

<style scoped>
.sales-order-items-tip {
  margin: 10px 0;
  padding: 8px 12px;
  background-color: #f5f7fa;
  border-left: 4px solid #409eff;
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
}

.sales-order-items-table-wrap {
  margin-bottom: 10px;
}

.amount-cell {
  font-weight: bold;
  color: #409eff;
}

.delivered-cell {
  color: #909399;
}

.count-cell {
  color: #606266;
}

.count-unit {
  color: #909399;
  font-size: 12px;
  margin-left: 2px;
}

.hint-cell {
  color: #e6a23c;
  font-size: 12px;
}
</style>

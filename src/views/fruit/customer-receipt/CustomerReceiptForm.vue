<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1000"
    :init-height="650"
    class="customer-receipt-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="客户" prop="customerId">
        <el-select
          v-model="form.customerId"
          placeholder="请选择客户"
          filterable
          class="!w-240px"
          :disabled="isDetail"
          @change="onCustomerChange"
        >
          <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="实收金额" prop="receiptAmount">
        <el-input-number
          v-model="form.receiptAmount"
          :precision="2"
          :min="0.01"
          :step="100"
          placeholder="请输入实收金额"
          class="!w-240px"
          :disabled="isDetail"
        />
      </el-form-item>
      <el-form-item label="收款时间" prop="receiptTime">
        <el-date-picker
          v-model="form.receiptTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择收款时间"
          :disabled="isDetail"
        />
      </el-form-item>

      <!-- 核销分配表 -->
      <div class="allocation-tip">
        核销分配：勾选该客户的应收单，填写本次核销金额；核销合计不能超过实收金额。
      </div>
      <div class="allocation-toolbar" v-if="!isDetail">
        <el-button link type="primary" @click="loadReceivables">刷新应收列表</el-button>
        <el-button link type="success" @click="handleAutoAllocate" v-hasPermi="['fruit:customer-receipt:allocate']">
          自动分配
        </el-button>
        <span class="alloc-total" :class="{ 'alloc-over': isOverReceipt }">
          核销合计：<strong>{{ formatAmount(calcTotalAllocated) }}</strong>
          / 实收：{{ formatAmount(form.receiptAmount) }}
          <span v-if="isOverReceipt" class="alloc-warn-text">（超过实收，请调减核销金额）</span>
        </span>
      </div>
      <div class="allocation-table-wrap">
        <el-table
          :data="form.allocations"
          border
          size="small"
          max-height="360"
          class="allocation-table"
          :fit="false"
        >
          <el-table-column label="选择" width="60" align="center">
            <template #default="{ row }">
              <el-checkbox v-model="row.selected" :disabled="isDetail" />
            </template>
          </el-table-column>
          <el-table-column label="应收单号" align="center" prop="arNo" />
          <el-table-column label="原始金额" align="center" width="120">
            <template #default="{ row }">
              <span>{{ formatAmount(row.originalAmount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="可核销余额" align="center" width="120">
            <template #default="{ row }">
              <span>{{ formatAmount(row.balanceAmount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="核销金额" align="center" width="180">
            <template #default="{ row }">
              <el-input-number
                v-model="row.allocatedAmount"
                :precision="2"
                :min="0.01"
                :max="parseFloat(row.balanceAmount)"
                placeholder="核销金额"
                size="small"
                :disabled="isDetail || !row.selected"
                class="!w-150px"
                @change="onAllocatedChange"
              />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ $index }">
              <el-button v-if="!isDetail" link type="danger" size="small" @click="removeAllocation($index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-form-item v-if="!isDetail">
        <el-button link type="primary" @click="addAllocation">+ 添加应收单</el-button>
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
          formType === 'update' ? 'fruit:customer-receipt:update' : 'fruit:customer-receipt:create'
        ]"
        @click="handleSubmit"
      >
        确 定
      </el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { CustomerReceiptApi, CustomerReceipt, ReceiptAllocation } from '@/api/fruit/customer-receipt'
import { AccountsReceivableApi, AccountsReceivable } from '@/api/fruit/accounts-receivable'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { formatAmount } from '@/utils/formatTime'

defineOptions({ name: 'CustomerReceiptForm' })

const message = useMessage()

const visible = ref(false)
const submitting = ref(false)
const formType = ref<'create' | 'update' | 'detail'>('create')
const isDetail = computed(() => formType.value === 'detail')

const dialogTitle = computed(() => {
  if (formType.value === 'create') return '新增收款单'
  if (formType.value === 'update') return '编辑收款单'
  return '收款单详情'
})

const formRef = ref()
const form = reactive<CustomerReceipt>({
  id: undefined,
  customerId: undefined,
  receiptAmount: undefined,
  receiptTime: '',
  status: 'DRAFT',
  allocations: []
})

const rules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  receiptAmount: [{ required: true, message: '请输入实收金额', trigger: 'blur' }],
  receiptTime: [{ required: true, message: '请选择收款时间', trigger: 'change' }]
}

// 客户下拉选项
const customerOptions = ref<Customer[]>([])

// 可核销应收列表（当前客户的）
const receivableOptions = ref<AccountsReceivable[]>([])

const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}

const open = async (type: 'create' | 'update' | 'detail', id?: number) => {
  visible.value = true
  formType.value = type
  resetForm()

  if (type === 'create') {
    // 默认收款时间为当前时间
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, '0')
    form.receiptTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    form.allocations = []
  } else if (id) {
    // 查询详情
    const data = await CustomerReceiptApi.getCustomerReceipt(id)
    Object.assign(form, data)
    if (!form.allocations) form.allocations = []
    // 合并已有核销分配到 receivableOptions
    if (form.customerId) {
      await loadReceivables(form.customerId)
    }
  }
}

// 暴露 open 方法给父组件（index.vue 通过 ref 调用）
defineExpose({ open })

const emit = defineEmits(['success'])

const resetForm = () => {
  formRef.value?.resetFields()
  form.id = undefined
  form.customerId = undefined
  form.receiptAmount = undefined
  form.receiptTime = ''
  form.status = 'DRAFT'
  form.remark = ''
  form.allocations = []
  receivableOptions.value = []
}

// 客户变更：清空核销分配，加载应收列表
const onCustomerChange = async (customerId: number) => {
  form.allocations = []
  await loadReceivables(customerId)
}

// 加载可核销应收列表（OPEN/PARTIAL 状态）
const loadReceivables = async (customerId?: number) => {
  // 解包响应式 Proxy：无参刷新时 form.customerId 是 reactive 引用，
  // 直接传会被序列化成 {isTrusted,_vts} 污染 URL，后端收不到 customerId → 500
  const cid = customerId ? Number(customerId) : Number(form.customerId)
  if (!cid) return

  try {
    // 核销分配需展示金额并校验核销金额，须走含金额端点 /page-amount（INV-17）
    const data = await AccountsReceivableApi.getAccountsReceivablePageAmount({
      customerId: cid,
      status: ['OPEN', 'PARTIAL'],
      pageNo: 1,
      pageSize: 200
    })
    receivableOptions.value = data.list || []
    // 全量填入核销分配表：刷新后应收单要出现在 table 中，可勾选并填核销金额。
    // 保留已存在行的核销金额与勾选状态，新增行默认未勾选。
    const prev = new Map(form.allocations.map(a => [a.receivableId, a]))
    form.allocations = (data.list || []).map(r => {
      const old = prev.get(r.id)
      return {
        receivableId: r.id!,
        arNo: r.arNo,
        originalAmount: r.originalAmount,
        balanceAmount: r.balanceAmount,
        allocatedAmount: old?.allocatedAmount || undefined,
        selected: old?.selected || false
      }
    })
  } catch {
    receivableOptions.value = []
    form.allocations = []
  }
}

// 添加应收单到核销分配
const addAllocation = () => {
  const available = receivableOptions.value.filter(
    r => !form.allocations.find(a => a.receivableId === r.id)
  )
  if (available.length === 0) {
    message.warning('没有可添加的应收单')
    return
  }
  // 简化：添加第一条可核销应收
  const first = available[0]
  form.allocations.push({
    receivableId: first.id!,
    arNo: first.arNo,
    originalAmount: first.originalAmount,
    balanceAmount: first.balanceAmount,
    allocatedAmount: undefined,
    selected: true
  })
}

// 删除核销分配行
const removeAllocation = (index: number) => {
  form.allocations.splice(index, 1)
}

// 核销金额变更
const onAllocatedChange = () => {
  // 自动计算，无需额外操作
}

// 计算核销合计
const calcTotalAllocated = computed(() => {
  const total = form.allocations
    .filter(a => a.selected && a.allocatedAmount)
    .reduce((sum, a) => sum + parseFloat(a.allocatedAmount), 0)
  return total
})

// 核销合计是否超过实收（实时告警，提交时另有硬校验）
const isOverReceipt = computed(
  () => calcTotalAllocated.value > parseFloat(form.receiptAmount || '0')
)

// 自动分配（按最早应收优先）
const handleAutoAllocate = async () => {
  if (!form.id) {
    message.warning('请先保存收款单（创建草稿）后再使用自动分配')
    return
  }
  if (!form.receiptAmount) {
    message.warning('请输入实收金额')
    return
  }

  try {
    const result = await CustomerReceiptApi.autoAllocateCustomerReceipt({
      receiptId: form.id,
      amount: form.receiptAmount.toString()
    })
    // 后端返回建议分配方案，前端更新核销分配表
    if (result && result.allocations) {
      form.allocations = result.allocations
    }
    message.success('自动分配完成')
  } catch (e: any) {
    message.error('自动分配失败：' + (e.msg || '未知错误'))
  }
}

// 提交
const handleSubmit = async () => {
  await formRef.value.validate()

  // 校验核销分配
  const selected = form.allocations.filter(a => a.selected)
  for (const alloc of selected) {
    if (!alloc.allocatedAmount || parseFloat(alloc.allocatedAmount) <= 0) {
      message.error('请输入核销金额')
      return
    }
    const balance = parseFloat(alloc.balanceAmount) || 0
    if (parseFloat(alloc.allocatedAmount) > balance) {
      message.error(`核销金额超过可核销余额（${formatAmount(alloc.balanceAmount)}）`)
      return
    }
  }

  if (calcTotalAllocated.value > parseFloat(form.receiptAmount || '0')) {
    message.error('核销合计不能超过实收金额')
    return
  }

  submitting.value = true
  try {
    const submitData = {
      ...form,
      receiptAmount: form.receiptAmount!.toString(),
      allocations: form.allocations
        .filter(a => a.selected && a.allocatedAmount)
        .map(a => ({
          receivableId: a.receivableId,
          allocatedAmount: a.allocatedAmount.toString()
        }))
    }

    if (formType.value === 'update') {
      await CustomerReceiptApi.updateCustomerReceipt(submitData)
      message.success('修改成功')
    } else {
      await CustomerReceiptApi.createCustomerReceipt(submitData)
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
})
</script>

<style scoped>
.allocation-tip {
  margin: 10px 0;
  padding: 8px 12px;
  background-color: #f5f7fa;
  border-left: 4px solid #409eff;
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
}

.allocation-toolbar {
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 15px;
}

.alloc-total {
  margin-left: auto;
  font-size: 13px;
  color: #606266;
}

.alloc-total.alloc-over {
  color: #f56c6c;
}

.alloc-warn-text {
  color: #f56c6c;
  font-weight: bold;
}

.allocation-table-wrap {
  margin-bottom: 10px;
}
</style>

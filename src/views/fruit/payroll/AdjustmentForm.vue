<template>
  <Dialog v-model="dialogVisible" title="工资调整单" :width="720" append-to-body>
    <el-form ref="formRef" :model="formData" :rules="formRules" label-width="90px">
      <el-form-item label="原结算单">
        <span>{{ payrollNo }}</span>
      </el-form-item>
      <el-form-item label="调整类型" prop="type">
        <el-select v-model="formData.type" placeholder="请选择调整类型" class="!w-full" @change="handleTypeChange">
          <el-option label="补差（SUPPLEMENT）" value="SUPPLEMENT" />
          <el-option label="冲销（REVERSE）" value="REVERSE" />
        </el-select>
      </el-form-item>

      <!-- 补差：明细式，新增扣款项/补助项，每行可挂员工或不挂个人（整单） -->
      <template v-if="formData.type === 'SUPPLEMENT'">
        <el-form-item label="补差明细">
          <div class="w-full">
            <el-table :data="formData.items" border size="small" class="w-full" align="center">
              <el-table-column label="员工" min-width="170">
                <template #default="{ row }">
                  <el-select
                    v-model="row.employeeIds"
                    placeholder="不挂个人（整单）/ 可多选"
                    multiple
                    collapse-tags
                    collapse-tags-tooltip
                    filterable
                    clearable
                    class="!w-full"
                  >
                    <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="类型" width="110" align="center">
                <template #default="{ row }">
                  <el-select v-model="row.type" class="!w-full">
                    <el-option label="扣款" value="DEDUCTION" />
                    <el-option label="补助" value="SUBSIDY" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="项名称" min-width="140">
                <template #default="{ row }">
                  <el-input v-model="row.itemName" placeholder="请输入项名称" />
                </template>
              </el-table-column>
              <el-table-column label="金额（元）" width="130" align="center">
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.amount"
                    :precision="2"
                    :step="0.01"
                    :controls="false"
                    :min="0"
                    class="!w-full"
                  />
                </template>
              </el-table-column>
              <el-table-column label="操作" width="70" align="center">
                <template #default="{ $index }">
                  <el-button link type="danger" @click="removeItem($index)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
            <div class="flex gap-8px mt-8px">
              <el-button link type="primary" @click="addItem('DEDUCTION')">新增扣款项</el-button>
              <el-button link type="primary" @click="addItem('SUBSIDY')">新增补助项</el-button>
            </div>
            <div class="text-gray-400 text-xs mt-5px">
              补差调整额 = 补助合计 − 扣款合计，由后端按明细计算；员工可多选，留空=不挂个人（整单补差），多选时按员工逐行展开。
            </div>
          </div>
        </el-form-item>
      </template>

      <!-- 冲销：整单回撤，调整额必填负数 -->
      <el-form-item v-else label="调整金额" prop="adjustAmount">
        <el-input-number
          v-model="formData.adjustAmount"
          :precision="2"
          :step="0.01"
          :controls="false"
          placeholder="请输入冲销金额（负数）"
          class="!w-full"
        />
        <div class="text-gray-400 text-xs mt-5px">冲销为整单回撤，调整额必须为负数。</div>
      </el-form-item>

      <el-form-item label="调整原因" prop="reason">
        <el-input
          v-model="formData.reason"
          type="textarea"
          :rows="3"
          placeholder="请输入调整原因（必填，留痕审计 INV-9）"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitLoading" @click="submitForm">确定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { Dialog } from '@/components/Dialog'
import { PayrollAdjustmentApi, type PayrollAdjustmentItem } from '@/api/fruit/payroll'
import { EmployeeApi } from '@/api/fruit/employee'

/** 工资调整单弹窗（FE-4.5，D21 已结算工资补差/冲销，不改写已结数据 INV-9） */
defineOptions({ name: 'PayrollAdjustmentForm' })

const message = useMessage()
const { t } = useI18n()

const dialogVisible = ref(false)
const submitLoading = ref(false)
const formRef = ref()
const payrollNo = ref('')
const payrollId = ref<number>()

const employeeOptions = ref<any[]>([])

interface AdjustmentItemRow {
  employeeIds: number[]
  type: string
  itemName: string
  amount: number | undefined
}

const formData = reactive({
  type: 'SUPPLEMENT' as string,
  adjustAmount: undefined as number | undefined,
  reason: '',
  items: [] as AdjustmentItemRow[],
})

// 补差调整额预览 = 补助合计 − 扣款合计
const supplementPreview = computed(() => {
  let subsidy = 0
  let deduction = 0
  formData.items.forEach((it) => {
    const amt = Number(it.amount ?? 0)
    if (it.type === 'SUBSIDY') subsidy += amt
    else deduction += amt
  })
  return (subsidy - deduction).toFixed(2)
})

const formRules = {
  type: [{ required: true, message: '调整类型不能为空', trigger: 'change' }],
  reason: [{ required: true, message: '调整原因不能为空', trigger: 'blur' }],
}

const handleTypeChange = (val: string) => {
  if (val === 'SUPPLEMENT') {
    formData.adjustAmount = undefined
    if (formData.items.length === 0) addItem('DEDUCTION')
  } else {
    formData.items = []
    formData.adjustAmount = undefined
  }
}

const addItem = (type: string) => {
  formData.items.push({ employeeIds: [], type, itemName: '', amount: undefined })
}

const removeItem = (index: number) => {
  formData.items.splice(index, 1)
}

const open = (id: number, no?: string) => {
  payrollId.value = id
  payrollNo.value = no ?? ''
  formData.type = 'SUPPLEMENT'
  formData.adjustAmount = undefined
  formData.reason = ''
  formData.items = []
  addItem('DEDUCTION')
  dialogVisible.value = true
  if (employeeOptions.value.length === 0) {
    EmployeeApi.getEmployeeSimpleList().then((data) => {
      employeeOptions.value = data ?? []
    })
  }
}

const emit = defineEmits(['success'])

const submitForm = async () => {
  await formRef.value.validate()
  if (!payrollId.value) return
  // 补差校验：至少一条有效明细
  if (formData.type === 'SUPPLEMENT') {
    const validItems = formData.items.filter((it) => it.itemName && it.amount != null)
    if (validItems.length === 0) {
      message.warning('补差至少需要填写一条有效的扣款/补助项')
      return
    }
  } else {
    // 冲销：金额必填且为负
    if (formData.adjustAmount == null || formData.adjustAmount >= 0) {
      message.warning('冲销调整额必须为负数')
      return
    }
  }
  submitLoading.value = true
  try {
    const payload: any = {
      payrollId: payrollId.value,
      type: formData.type,
      reason: formData.reason,
    }
    if (formData.type === 'SUPPLEMENT') {
      // 按员工展开：多选员工时逐行展开，留空=不挂个人（整单）
      payload.items = formData.items
        .filter((it) => it.itemName && it.amount != null)
        .flatMap((it) => {
          const empIds = Array.from(new Set(it.employeeIds ?? []))
          if (empIds.length === 0) {
            return [{ employeeId: null, type: it.type, itemName: it.itemName, amount: String(it.amount) }]
          }
          return empIds.map((empId) => ({
            employeeId: empId,
            type: it.type,
            itemName: it.itemName,
            amount: String(it.amount),
          }))
        })
    } else {
      payload.adjustAmount = String(formData.adjustAmount)
    }
    await PayrollAdjustmentApi.createPayrollAdjustment(payload)
    message.success(t('common.opSuccess'))
    dialogVisible.value = false
    emit('success')
  } finally {
    submitLoading.value = false
  }
}

defineExpose({ open })
</script>

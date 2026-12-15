<template>
  <Dialog v-model="dialogVisible" title="工资调整单" :width="520" append-to-body>
    <el-form ref="formRef" :model="formData" :rules="formRules" label-width="90px">
      <el-form-item label="原结算单">
        <span>{{ payrollNo }}</span>
      </el-form-item>
      <el-form-item label="调整类型" prop="type">
        <el-select v-model="formData.type" placeholder="请选择调整类型" class="!w-full">
          <el-option label="补差（SUPPLEMENT）" value="SUPPLEMENT" />
          <el-option label="冲销（REVERSE）" value="REVERSE" />
        </el-select>
      </el-form-item>
      <el-form-item label="调整金额" prop="adjustAmount">
        <el-input-number
          v-model="formData.adjustAmount"
          :precision="2"
          :step="0.01"
          :controls="false"
          placeholder="请输入调整金额"
          class="!w-full"
        />
        <div class="text-gray-400 text-xs mt-5px">
          补差可正可负；冲销为负数（冲销已结算工资）。
        </div>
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
import { ref, reactive } from 'vue'
import { Dialog } from '@/components/Dialog'
import { PayrollAdjustmentApi } from '@/api/fruit/payroll'

/** 工资调整单弹窗（FE-4.5，D21 已结算工资补差/冲销，不改写已结数据 INV-9） */
defineOptions({ name: 'PayrollAdjustmentForm' })

const message = useMessage()
const { t } = useI18n()

const dialogVisible = ref(false)
const submitLoading = ref(false)
const formRef = ref()
const payrollNo = ref('')
const payrollId = ref<number>()

const formData = reactive({
  type: 'SUPPLEMENT' as string,
  adjustAmount: undefined as number | undefined,
  reason: '',
})

const formRules = {
  type: [{ required: true, message: '调整类型不能为空', trigger: 'change' }],
  adjustAmount: [{ required: true, message: '调整金额不能为空', trigger: 'blur' }],
  reason: [{ required: true, message: '调整原因不能为空', trigger: 'blur' }],
}

const open = (id: number, no?: string) => {
  payrollId.value = id
  payrollNo.value = no ?? ''
  formData.type = 'SUPPLEMENT'
  formData.adjustAmount = undefined
  formData.reason = ''
  dialogVisible.value = true
}

const emit = defineEmits(['success'])

const submitForm = async () => {
  await formRef.value.validate()
  if (!payrollId.value) return
  submitLoading.value = true
  try {
    await PayrollAdjustmentApi.createPayrollAdjustment({
      payrollId: payrollId.value,
      type: formData.type,
      adjustAmount: String(formData.adjustAmount),
      reason: formData.reason,
    })
    message.success(t('common.opSuccess'))
    dialogVisible.value = false
    emit('success')
  } finally {
    submitLoading.value = false
  }
}

defineExpose({ open })
</script>

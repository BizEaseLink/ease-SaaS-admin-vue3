<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="720"
    :init-height="560"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="140px">
      <el-form-item label="生产日期" prop="productionDate">
        <el-date-picker
          v-model="form.productionDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择生产日期"
        />
      </el-form-item>
      <el-form-item label="品种" prop="fruitTypeId">
        <el-select v-model="form.fruitTypeId" placeholder="请选择品种" filterable class="!w-240px">
          <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="生产批次" prop="productionBatchId">
        <el-select v-model="form.productionBatchId" placeholder="请选择生产批次" filterable class="!w-240px">
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="员工" prop="employeeId">
        <el-select v-model="form.employeeId" placeholder="请选择员工" filterable class="!w-240px">
          <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="投入重量(kg)" prop="inputWeight">
        <el-input-number
          v-model="form.inputWeight"
          :precision="3"
          :min="0.001"
          :step="1"
          placeholder="投入重量"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="去皮去心计件数量" prop="pieceworkQuantity">
        <el-input-number
          v-model="form.pieceworkQuantity"
          :precision="3"
          :min="0.001"
          :step="1"
          placeholder="计件数量"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">确 定</el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ResizeDialog } from '@/components/Dialog'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { EmployeeApi } from '@/api/fruit/employee'
import { ProductionRecordApi, type ProductionRecordSaveReqVO } from '@/api/fruit/production-record'

const emit = defineEmits(['success'])

/** 生产记录表单（FE-3.2，接入 BE-3.2 create/update/get） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建生产记录')
const formType = ref<'create' | 'update'>('create')
const submitting = ref(false)

// 下拉选项（基础资料 API 阶段 1/2 已就绪，直接接入）
const fruitTypeOptions = ref<any[]>([])
const batchOptions = ref<any[]>([])
const employeeOptions = ref<any[]>([])

const form = reactive({
  id: undefined as number | undefined,
  recordNo: '',
  productionDate: '',
  fruitTypeId: undefined as number | undefined,
  productionBatchId: undefined as number | undefined,
  employeeId: undefined as number | undefined,
  inputWeight: undefined as number | undefined,
  pieceworkQuantity: undefined as number | undefined,
  remark: '',
})

const positiveValidator = (message: string) => {
  return (_rule: any, value: any, callback: any) => {
    if (value == null || value === '' || Number(value) <= 0) {
      callback(new Error(message))
    } else {
      callback()
    }
  }
}

const rules: FormRules = {
  productionDate: [{ required: true, message: '请选择生产日期', trigger: 'change' }],
  fruitTypeId: [{ required: true, message: '请选择品种', trigger: 'change' }],
  productionBatchId: [{ required: true, message: '请选择生产批次', trigger: 'change' }],
  employeeId: [{ required: true, message: '请选择员工', trigger: 'change' }],
  inputWeight: [
    { required: true, message: '请输入投入重量', trigger: 'blur' },
    { validator: positiveValidator('投入重量需大于 0'), trigger: 'blur' }
  ],
  pieceworkQuantity: [
    { required: true, message: '请输入去皮去心计件数量', trigger: 'blur' },
    { validator: positiveValidator('计件数量需大于 0'), trigger: 'blur' }
  ],
}

const loadOptions = async () => {
  if (fruitTypeOptions.value.length && batchOptions.value.length && employeeOptions.value.length) return
  const [fruitTypes, batches, employees] = await Promise.all([
    TypeApi.getTypeSimpleList(),
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
    EmployeeApi.getEmployeeSimpleList(),
  ])
  fruitTypeOptions.value = fruitTypes ?? []
  batchOptions.value = batches?.list ?? []
  employeeOptions.value = employees ?? []
}

const resetForm = () => {
  form.id = undefined
  form.recordNo = ''
  form.productionDate = ''
  form.fruitTypeId = undefined
  form.productionBatchId = undefined
  form.employeeId = undefined
  form.inputWeight = undefined
  form.pieceworkQuantity = undefined
  form.remark = ''
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update'
  dialogTitle.value = type === 'update' ? '编辑生产记录' : '新建生产记录'
  resetForm()
  if (type === 'update' && id) {
    const detail = await ProductionRecordApi.getProductionRecord(id)
    form.id = detail.id
    form.recordNo = detail.recordNo ?? ''
    form.productionDate = detail.productionDate ?? ''
    form.fruitTypeId = detail.fruitTypeId
    form.productionBatchId = detail.productionBatchId
    form.employeeId = detail.employeeId
    form.inputWeight = detail.inputWeight
    form.pieceworkQuantity = detail.pieceworkQuantity
    form.remark = detail.remark ?? ''
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  const payload: ProductionRecordSaveReqVO = {
    id: form.id,
    recordNo: form.recordNo || undefined,
    productionBatchId: form.productionBatchId!,
    fruitTypeId: form.fruitTypeId!,
    employeeId: form.employeeId!,
    productionDate: form.productionDate,
    inputWeight: form.inputWeight!,
    pieceworkQuantity: form.pieceworkQuantity!,
    remark: form.remark,
  }
  submitting.value = true
  try {
    if (formType.value === 'update') {
      await ProductionRecordApi.updateProductionRecord(payload)
    } else {
      await ProductionRecordApi.createProductionRecord(payload)
    }
    message.success(formType.value === 'update' ? t('common.updateSuccess') : t('common.createSuccess'))
    emit('success')
    visible.value = false
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

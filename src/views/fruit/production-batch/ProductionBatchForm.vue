<template>
  <Dialog :title="dialogTitle" v-model="visible" width="560px">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="批次号" prop="batchNo">
        <el-input v-model="form.batchNo" placeholder="不填则按编码规则自动生成" :disabled="formType === 'update'" />
      </el-form-item>
      <el-form-item label="水果品种" prop="fruitTypeId">
        <el-select v-model="form.fruitTypeId" placeholder="请选择品种" filterable class="!w-240px">
          <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="开始日期" prop="startDate">
        <el-date-picker
          v-model="form.startDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择开始日期"
        />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        v-hasPermi="[formType === 'update' ? 'fruit:production-batch:update' : 'fruit:production-batch:create']"
        @click="handleSubmit"
      >
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { Dialog } from '@/components/Dialog'
import { ProductionBatchApi, type ProductionBatch } from '@/api/fruit/production-batch'
import { TypeApi } from '@/api/fruit/fruit-type'

const emit = defineEmits(['success'])

/** 生产批次新建/编辑表单（FE-2.1） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建批次')
const formType = ref<'create' | 'update'>('create')
const submitting = ref(false)

const fruitTypeOptions = ref<any[]>([])

const form = reactive({
  id: undefined as number | undefined,
  batchNo: '',
  fruitTypeId: undefined as number | undefined,
  startDate: '',
  remark: '',
})

const rules: FormRules = {
  fruitTypeId: [{ required: true, message: '请选择品种', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
}

const open = async (type: string, id?: number) => {
  if (!fruitTypeOptions.value.length) {
    fruitTypeOptions.value = (await TypeApi.getTypeSimpleList()) ?? []
  }
  formType.value = type as 'create' | 'update'
  dialogTitle.value = type === 'update' ? '编辑批次' : '新建批次'
  form.id = undefined
  form.batchNo = ''
  form.fruitTypeId = undefined
  form.startDate = ''
  form.remark = ''
  if (type === 'update' && id) {
    const data: ProductionBatch = await ProductionBatchApi.getProductionBatch(id)
    form.id = data.id
    form.batchNo = data.batchNo ?? ''
    form.fruitTypeId = data.fruitTypeId
    form.startDate = data.startDate
    form.remark = data.remark ?? ''
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  submitting.value = true
  try {
    const data: ProductionBatch = {
      id: form.id,
      // 新建时 batchNo 空则后端自动生成，不传
      batchNo: formType.value === 'create' && !form.batchNo ? undefined : form.batchNo || undefined,
      fruitTypeId: form.fruitTypeId,
      startDate: form.startDate,
      remark: form.remark,
    }
    if (formType.value === 'update') {
      await ProductionBatchApi.updateProductionBatch(data)
    } else {
      await ProductionBatchApi.createProductionBatch(data)
    }
    emit('success')
    visible.value = false
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

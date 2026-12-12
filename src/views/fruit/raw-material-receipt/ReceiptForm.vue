<template>
  <el-dialog v-model="visible" :title="dialogTitle" width="720px">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="供应商" prop="supplierId">
        <el-input v-model="form.supplierId" placeholder="待接入供应商下拉" />
      </el-form-item>
      <el-form-item label="生产批次" prop="productionBatchId">
        <el-input v-model="form.productionBatchId" placeholder="待接入批次选择（D-07 必须先建批次）" />
      </el-form-item>
      <el-form-item label="到货日期" prop="receiptDate">
        <el-date-picker
          v-model="form.receiptDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择到货日期"
        />
      </el-form-item>

      <!-- 明细：每行同品种，多品种拆单（LOW-5） -->
      <el-form-item
        v-for="(item, index) in form.items"
        :key="index"
        :label="`明细 ${index + 1}`"
        :prop="`items.${index}`"
      >
        <div class="receipt-item-row">
          <el-input v-model="item.fruitTypeId" placeholder="品种" class="!w-140px" />
          <el-input v-model="item.supplierWeight" placeholder="到货重(kg)" class="!w-140px" />
          <el-input v-model="item.deductionRate" placeholder="扣减比例" class="!w-120px" />
          <el-input v-model="item.deductionWeight" placeholder="扣减重(kg)" class="!w-120px" />
          <el-input v-model="item.unitPrice" placeholder="单价(元/kg)" class="!w-120px" />
        </div>
      </el-form-item>

      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="handleSubmit">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'

/** 验收单表单校验骨架（待后端 BE-2.3 接口就绪后填充提交逻辑） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建验收单')

const form = reactive({
  supplierId: undefined as number | undefined,
  productionBatchId: undefined as number | undefined,
  receiptDate: '',
  items: [
    {
      fruitTypeId: undefined as number | undefined,
      supplierWeight: '',
      deductionRate: '',
      deductionWeight: '',
      unitPrice: '',
      deductionReason: '',
    },
  ],
  remark: '',
})

// 数值 > 0 校验（DECIMAL 字符串，转 Number 判断）
const positiveValidator = (message: string) => {
  return (_rule: any, value: string, callback: any) => {
    if (!value || Number(value) <= 0) {
      callback(new Error(message))
    } else {
      callback()
    }
  }
}

// 扣减比例与扣减重量二选一（MEDIUM-3，前端辅助，后端重算为准）
const deductionEitherValidator = (_rule: any, _value: any, callback: any) => {
  // 通过 prop 上下文取不到行，交由行级 validator 处理，此处保留占位
  callback()
}

const buildItemRules = (index: number) => {
  return {
    [`items.${index}.fruitTypeId`]: [{ required: true, message: '请选择品种', trigger: 'change' }],
    [`items.${index}.supplierWeight`]: [
      { required: true, message: '请输入到货重量', trigger: 'blur' },
      { validator: positiveValidator('到货重量需大于 0'), trigger: 'blur' },
    ],
    [`items.${index}.unitPrice`]: [
      { required: true, message: '请输入单价', trigger: 'blur' },
      { validator: positiveValidator('单价需大于 0'), trigger: 'blur' },
    ],
  }
}

const rules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  productionBatchId: [{ required: true, message: '请选择生产批次', trigger: 'change' }],
  receiptDate: [{ required: true, message: '请选择到货日期', trigger: 'change' }],
  ...buildItemRules(0),
}

const open = (type: string, id?: number) => {
  visible.value = true
  dialogTitle.value = type === 'update' ? '编辑验收单' : '新建验收单'
  // 待接口就绪后填充：加载详情/重置表单
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 待接口就绪后填充：调 createRawMaterialReceipt / updateRawMaterialReceipt
  visible.value = false
}

defineExpose({ open })
</script>

<style scoped>
.receipt-item-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

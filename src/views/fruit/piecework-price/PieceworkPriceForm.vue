<template>
  <Dialog :title="dialogTitle" v-model="dialogVisible">
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-width="100px"
      v-loading="formLoading"
    >
      <el-form-item label="水果品种" prop="fruitTypeId">
        <el-select
          v-model="formData.fruitTypeId"
          placeholder="请选择水果品种"
          filterable
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="item in fruitTypeOptions"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="工序" prop="processTypeId">
        <el-select
          v-model="formData.processTypeId"
          placeholder="请选择工序"
          filterable
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="item in processTypeOptions"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="默认单价（元/kg）" prop="unitPrice">
        <el-input-number
          v-model="formData.unitPrice"
          :min="0"
          :max="9999.9999"
          :precision="4"
          :step="0.1"
          placeholder="请输入默认单价（元/kg）"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :value="dict.value"
          >
            {{ dict.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" placeholder="请输入备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="submitForm" type="primary" :disabled="formLoading">确 定</el-button>
      <el-button @click="dialogVisible = false">取 消</el-button>
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import { getIntDictOptions, DICT_TYPE } from '@/utils/dict'
import { PieceworkPriceApi, PieceworkPrice } from '@/api/fruit/piecework-price'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProcessTypeApi } from '@/api/fruit/process-type'

/** 计件默认单价 表单 */
defineOptions({ name: 'PieceworkPriceForm' })

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const fruitTypeOptions = ref<any[]>([]) // 水果品种下拉选项
const processTypeOptions = ref<any[]>([]) // 工序下拉选项
const formData = ref({
  id: undefined,
  fruitTypeId: undefined,
  processTypeId: undefined,
  unitPrice: undefined,
  status: undefined,
  remark: undefined
})
const formRules = reactive({
  fruitTypeId: [{ required: true, message: '水果品种不能为空', trigger: 'blur' }],
  processTypeId: [{ required: true, message: '工序不能为空', trigger: 'blur' }],
  unitPrice: [
    { required: true, message: '默认单价（元/kg）不能为空', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== undefined && value !== null && value <= 0) {
          callback(new Error('默认单价必须大于 0'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ],
  status: [{ required: true, message: '状态不能为空', trigger: 'blur' }]
})
const formRef = ref() // 表单 Ref

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type)
  formType.value = type
  resetForm()
  // 加载下拉选项（失败不阻塞弹窗）
  try {
    fruitTypeOptions.value = await TypeApi.getTypeSimpleList()
    processTypeOptions.value = await ProcessTypeApi.getProcessTypeSimpleList()
  } catch {
    fruitTypeOptions.value = []
    processTypeOptions.value = []
  }
  // 修改时，设置数据
  if (id) {
    formLoading.value = true
    try {
      const data = await PieceworkPriceApi.getPieceworkPrice(id)
      // 后端按 DECIMAL 契约返回字符串（INV-1），回显转 number 供 el-input-number
      if (data.unitPrice !== undefined && data.unitPrice !== null) {
        data.unitPrice = Number(data.unitPrice)
      }
      formData.value = data
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open }) // 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits(['success']) // 定义 success 事件，用于操作成功后的回调
const submitForm = async () => {
  // 校验表单
  await formRef.value.validate()
  // 提交请求
  formLoading.value = true
  try {
    const data = { ...formData.value } as unknown as PieceworkPrice
    // 提交按 DECIMAL 契约序列化为字符串（INV-1）；toFixed(4) 与 precision 一致无精度丢失
    if (data.unitPrice !== undefined && data.unitPrice !== null) {
      data.unitPrice = String(Number(data.unitPrice).toFixed(4))
    }
    if (formType.value === 'create') {
      await PieceworkPriceApi.createPieceworkPrice(data)
      message.success(t('common.createSuccess'))
    } else {
      await PieceworkPriceApi.updatePieceworkPrice(data)
      message.success(t('common.updateSuccess'))
    }
    dialogVisible.value = false
    // 发送操作成功的事件
    emit('success')
  } finally {
    formLoading.value = false
  }
}

/** 重置表单 */
const resetForm = () => {
  formData.value = {
    id: undefined,
    fruitTypeId: undefined,
    processTypeId: undefined,
    unitPrice: undefined,
    status: undefined,
    remark: undefined
  }
  formRef.value?.resetFields()
}
</script>
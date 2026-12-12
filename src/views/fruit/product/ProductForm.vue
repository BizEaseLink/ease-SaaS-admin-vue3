<template>
  <Dialog :title="dialogTitle" v-model="dialogVisible">
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-width="100px"
      v-loading="formLoading"
    >
      <el-form-item label="产品编码" prop="code">
        <el-input v-model="formData.code" placeholder="请输入产品编码" />
      </el-form-item>
      <el-form-item label="产品名称" prop="name">
        <el-input v-model="formData.name" placeholder="请输入产品名称" />
      </el-form-item>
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
      <el-form-item label="属性值组合" prop="attrValueIds">
        <el-input v-model="formData.attrValueIds" placeholder="请输入属性值组合" />
      </el-form-item>
      <el-form-item label="计量单位" prop="unit">
        <el-input v-model="formData.unit" placeholder="请输入计量单位" />
      </el-form-item>
      <el-form-item label="是否原料" prop="isRawMaterial">
        <el-switch
          v-model="formData.isRawMaterial"
          :active-value="1"
          :inactive-value="0"
          active-text="原料"
          inactive-text="成品"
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
import { ProductApi, Product } from '@/api/fruit/product'
import { TypeApi } from '@/api/fruit/fruit-type'

/** 产品 SKU 表单 */
defineOptions({ name: 'ProductForm' })

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const fruitTypeOptions = ref<any[]>([]) // 水果品种下拉选项
const formData = ref({
  id: undefined,
  code: undefined,
  name: undefined,
  fruitTypeId: undefined,
  attrValueIds: undefined,
  unit: undefined,
  isRawMaterial: undefined,
  status: undefined,
  remark: undefined
})
const formRules = reactive({
  code: [{ required: true, message: '产品编码不能为空', trigger: 'blur' }],
  name: [{ required: true, message: '产品名称不能为空', trigger: 'blur' }],
  fruitTypeId: [{ required: true, message: '水果品种不能为空', trigger: 'blur' }],
  isRawMaterial: [{ required: true, message: '是否原料不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'blur' }]
})
const formRef = ref() // 表单 Ref

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type)
  formType.value = type
  resetForm()
  // 加载水果品种下拉选项（失败不阻塞弹窗）
  try {
    fruitTypeOptions.value = await TypeApi.getTypeSimpleList()
  } catch {
    fruitTypeOptions.value = []
  }
  // 修改时，设置数据
  if (id) {
    formLoading.value = true
    try {
      formData.value = await ProductApi.getProduct(id)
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
    const data = formData.value as unknown as Product
    if (formType.value === 'create') {
      await ProductApi.createProduct(data)
      message.success(t('common.createSuccess'))
    } else {
      await ProductApi.updateProduct(data)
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
    code: undefined,
    name: undefined,
    fruitTypeId: undefined,
    attrValueIds: undefined,
    unit: undefined,
    isRawMaterial: undefined,
    status: undefined,
    remark: undefined
  }
  formRef.value?.resetFields()
}
</script>
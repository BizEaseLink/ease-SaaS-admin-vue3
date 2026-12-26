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
        <el-input v-model="formData.code" placeholder="请输入产品编码（不填则按编码规则自动生成）" />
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
        <el-select
          v-model="attrValueIds"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="请选择属性值组合"
          filterable
          class="!w-full"
        >
          <el-option-group
            v-for="group in attrValueGroups"
            :key="group.attributeId"
            :label="group.attributeName"
          >
            <el-option
              v-for="item in group.items"
              :key="item.id"
              :label="item.value"
              :value="item.id"
            />
          </el-option-group>
        </el-select>
      </el-form-item>
      <el-form-item label="计量单位" prop="unit">
        <el-select v-model="formData.unit" placeholder="请选择计量单位" class="!w-240px">
          <el-option
            v-for="dict in getDictOptions('FRUIT_UNIT')"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="产品分类" prop="category">
        <el-select v-model="formData.category" placeholder="请选择产品分类" class="!w-240px">
          <el-option
            v-for="dict in getDictOptions('FRUIT_PRODUCT_CATEGORY')"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="安全库存(kg)" prop="safeStock">
        <el-input v-model="formData.safeStock" placeholder="留空表示不预警，如 1000.000" class="!w-240px" />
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
import { getIntDictOptions, getDictOptions, DICT_TYPE } from '@/utils/dict'
import { ProductApi, Product } from '@/api/fruit/product'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProductAttributeApi } from '@/api/fruit/product-attribute'

/** 产品 SKU 表单 */
defineOptions({ name: 'ProductForm' })

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const fruitTypeOptions = ref<any[]>([]) // 水果品种下拉选项
const attrValueGroups = ref<{ attributeId: number; attributeName: string; items: any[] }[]>([]) // 属性值分组选项
const attrValueIds = ref<number[]>([]) // 选中的属性值 id 列表（提交时拼接为逗号字符串）
const formData = ref({
  id: undefined,
  code: undefined,
  name: undefined,
  fruitTypeId: undefined,
  unit: undefined,
  category: undefined,
  status: undefined,
  safeStock: undefined,
  remark: undefined
})
const formRules = reactive({
  name: [{ required: true, message: '产品名称不能为空', trigger: 'blur' }],
  fruitTypeId: [{ required: true, message: '水果品种不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '产品分类不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'blur' }],
  safeStock: [
    { pattern: /^\d+(\.\d{1,3})?$/, message: '安全库存须为非负数字，最多 3 位小数', trigger: 'blur' }
  ]
})
const formRef = ref() // 表单 Ref

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type)
  formType.value = type
  resetForm()
  // 加载水果品种与属性值下拉选项（失败不阻塞弹窗）
  try {
    fruitTypeOptions.value = await TypeApi.getTypeSimpleList()
    const values = await ProductAttributeApi.getProductAttributeValueSimpleList()
    // 按 attributeId 分组（保留后端返回顺序）
    const groups = new Map<number, { attributeId: number; attributeName: string; items: any[] }>()
    for (const v of values) {
      const key = v.attributeId
      if (!groups.has(key)) {
        groups.set(key, { attributeId: key, attributeName: v.attributeName || '', items: [] })
      }
      groups.get(key)!.items.push(v)
    }
    attrValueGroups.value = [...groups.values()]
  } catch {
    fruitTypeOptions.value = []
    attrValueGroups.value = []
  }
  // 修改时，设置数据
  if (id) {
    formLoading.value = true
    try {
      const data = await ProductApi.getProduct(id)
      // 后端 attrValueIds 为逗号分隔字符串，回显拆为 id 数组供多选
      attrValueIds.value = String(data.attrValueIds || '')
        .split(',')
        .filter((s) => s.trim() !== '')
        .map((s) => Number(s))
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
    const data = { ...formData.value } as unknown as Product
    // 多选 id 数组转回逗号分隔字符串（与后端契约一致）
    data.attrValueIds = attrValueIds.value.length
      ? attrValueIds.value.join(',')
      : undefined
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
    unit: undefined,
    category: undefined,
    status: undefined,
    safeStock: undefined,
    remark: undefined
  }
  attrValueIds.value = []
  formRef.value?.resetFields()
}
</script>
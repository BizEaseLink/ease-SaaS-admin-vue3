<template>
  <el-form
    ref="formRef"
    :model="formData"
    :rules="formRules"
    v-loading="formLoading"
    label-width="0px"
    :inline-message="true"
  >
    <el-table :data="formData" class="-mt-10px">
      <el-table-column label="序号" type="index" width="100" />
       <el-table-column label="属性值（如果丁/8mm/AAA/10kg）" min-width="150">
        <template #default="{ row, $index }">
          <el-form-item :prop="`${$index}.value`" :rules="formRules.value" class="mb-0px!">
            <el-input v-model="row.value" placeholder="请输入属性值（如果丁/8mm/AAA/10kg）" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="显示顺序" min-width="150">
        <template #default="{ row, $index }">
          <el-form-item :prop="`${$index}.sort`" :rules="formRules.sort" class="mb-0px!">
            <el-input v-model="row.sort" placeholder="请输入显示顺序" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="状态（0开启 1停用）" min-width="150">
        <template #default="{ row, $index }">
          <el-form-item :prop="`${$index}.status`" :rules="formRules.status" class="mb-0px!">
            <el-radio-group v-model="row.status">
                <el-radio
                  v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
                  :key="dict.value"
                  :value="dict.value"
                >
                  {{ dict.label }}
                </el-radio>
            </el-radio-group>
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="备注" min-width="150">
        <template #default="{ row, $index }">
          <el-form-item :prop="`${$index}.remark`" :rules="formRules.remark" class="mb-0px!">
            <el-input v-model="row.remark" placeholder="请输入备注" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column align="center" fixed="right" label="操作" width="60">
        <template #default="{ $index }">
          <el-button @click="handleDelete($index)" link>—</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-form>
  <el-row justify="center" class="mt-3">
    <el-button @click="handleAdd" round>+ 添加产品属性值</el-button>
  </el-row>
</template>
<script setup lang="ts">
import { getIntDictOptions, DICT_TYPE } from '@/utils/dict'
import type { FormRules } from 'element-plus'
import { ProductAttributeApi } from '@/api/fruit/product-attribute'

const props = defineProps<{
  attributeId?: number // 属性编号（fruit_product_attribute.id）（主表的关联字段）
}>()
const formLoading = ref(false) // 表单的加载中
const formData = ref<any[]>([])
const formRules = reactive<FormRules>({
  attributeId: [{ required: true, message: '属性编号（fruit_product_attribute.id）不能为空', trigger: 'blur' }],
  value: [{ required: true, message: '属性值（如果丁/8mm/AAA/10kg）不能为空', trigger: 'blur' }],
  sort: [{ required: true, message: '显示顺序不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '状态（0开启 1停用）不能为空', trigger: 'blur' }]
})
const formRef = ref() // 表单 Ref

/** 监听主表的关联字段的变化，加载对应的子表数据 */
watch(
  () => props.attributeId,
  async (val) => {
    // 1. 重置表单
    formData.value = []
    // 2. val 非空，则加载数据
    if (!val) {
      return;
    }
    try {
      formLoading.value = true
      formData.value = await ProductAttributeApi.getProductAttributeValueListByAttributeId(val)
    } finally {
      formLoading.value = false
    }
  },
  { immediate: true }
)

/** 新增按钮操作 */
const handleAdd = () => {
  const row = {
    id: undefined,
    attributeId: undefined,
    value: undefined,
    sort: undefined,
    status: undefined,
    remark: undefined
  }
  row.attributeId = props.attributeId as any
  formData.value.push(row)
}

/** 删除按钮操作 */
const handleDelete = (index) => {
  formData.value.splice(index, 1)
}

/** 表单校验 */
const validate = () => {
  return formRef.value.validate()
}

/** 表单值 */
const getData = () => {
  return formData.value
}

defineExpose({ validate, getData })
</script>
<template>
  <Dialog :title="dialogTitle" v-model="dialogVisible">
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-width="100px"
      v-loading="formLoading"
    >
      <el-form-item label="业务类型" prop="bizType">
        <el-input v-model="formData.bizType" placeholder="如 SUPPLIER（编辑内置规则时不可改）" :disabled="isSystem" />
      </el-form-item>
      <el-form-item label="编码前缀" prop="prefix">
        <el-input v-model="formData.prefix" placeholder="如 SUP" />
      </el-form-item>
      <el-form-item label="模板" prop="template">
        <el-input
          v-model="formData.template"
          placeholder="模板参数：yyyy 年 / yy 两位年 / mm 月 / dd 日 / hh 时；如 yyyyMM"
        />
      </el-form-item>
      <el-form-item label="重置策略" prop="snType">
        <el-radio-group v-model="formData.snType">
          <el-radio :value="1">按日</el-radio>
          <el-radio :value="2">按月</el-radio>
          <el-radio :value="3">按年</el-radio>
          <el-radio :value="4">不更新</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="流水号位数" prop="snLength">
        <el-input-number
          v-model="formData.snLength"
          :min="1"
          :max="10"
          :precision="0"
          :step="1"
          placeholder="如 4"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="实时预览" prop="preview">
        <el-input :model-value="preview" readonly placeholder="按当前规则生成的下一个编码示例" />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="formData.remark"
          type="textarea"
          :rows="2"
          placeholder="说明该编码的用途与使用场景，如：供应商编码，新增供应商不填则自动生成"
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
    </el-form>
    <template #footer>
      <el-button @click="submitForm" type="primary" :disabled="formLoading">确 定</el-button>
      <el-button @click="dialogVisible = false">取 消</el-button>
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { getIntDictOptions, DICT_TYPE } from '@/utils/dict'
import { CodeRuleApi, CodeRule } from '@/api/fruit/code-rule'

/** 编码规则 表单 */
defineOptions({ name: 'CodeRuleForm' })

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const isSystem = ref(false) // 是否内置规则（内置不可删、业务类型不可改）
const formData = ref({
  id: undefined,
  bizType: undefined,
  prefix: undefined,
  template: undefined,
  snType: undefined,
  snLength: undefined,
  status: undefined,
  remark: undefined
})
const formRules = reactive({
  bizType: [{ required: true, message: '业务类型不能为空', trigger: 'blur' }],
  prefix: [{ required: true, message: '编码前缀不能为空', trigger: 'blur' }],
  snType: [{ required: true, message: '重置策略不能为空', trigger: 'blur' }],
  snLength: [{ required: true, message: '流水号位数不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'blur' }]
})
const formRef = ref() // 表单 Ref

// 实时预览：与后端算法一致（字面替换 yyyy→yy→mm→dd→hh，流水号按位数补零，取当前序号+1）
const preview = computed(() => {
  const now = new Date()
  const pad = (n: number, width: number) => String(n).padStart(width, '0')
  const body = String(formData.value.template || '')
    .replace('yyyy', String(now.getFullYear()))
    .replace('yy', pad(now.getFullYear() % 100, 2))
    .replace('mm', pad(now.getMonth() + 1, 2))
    .replace('dd', pad(now.getDate(), 2))
    .replace('hh', pad(now.getHours(), 2))
  const sn = pad(currentSn.value + 1, Number(formData.value.snLength) || 4)
  return `${formData.value.prefix || ''}${body}${sn}`
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type)
  formType.value = type
  resetForm()
  // 修改时，设置数据
  if (id) {
    formLoading.value = true
    try {
      const data = await CodeRuleApi.getCodeRule(id)
      formData.value = {
        id: data.id,
        bizType: data.bizType,
        prefix: data.prefix,
        template: data.template,
        snType: data.snType,
        snLength: data.snLength,
        status: data.status,
        remark: data.remark
      }
      // 预览需要当前序号
      currentSn.value = data.currentSn ?? 0
      isSystem.value = !!data.isSystem
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open }) // 提供 open 方法，用于打开弹窗

const currentSn = ref(0) // 当前序号（编辑时用于预览）

/** 提交表单 */
const emit = defineEmits(['success']) // 定义 success 事件，用于操作成功后的回调
const submitForm = async () => {
  // 校验表单
  await formRef.value.validate()
  // 提交请求
  formLoading.value = true
  try {
    const data = { ...formData.value } as unknown as CodeRule
    if (formType.value === 'create') {
      await CodeRuleApi.createCodeRule(data)
      message.success(t('common.createSuccess'))
    } else {
      await CodeRuleApi.updateCodeRule(data)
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
    bizType: undefined,
    prefix: undefined,
    template: undefined,
    snType: undefined,
    snLength: undefined,
    status: undefined,
    remark: undefined
  }
  currentSn.value = 0
  isSystem.value = false
  formRef.value?.resetFields()
}
</script>

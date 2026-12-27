<!-- 标签打印表单项控件：按输入类型渲染不同 Element 控件 -->
<template>
  <el-input
    v-if="item.control === 'input'"
    :model-value="modelValue"
    :placeholder="`请输入${item.label}`"
    clearable
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-input
    v-else-if="item.control === 'textarea'"
    :model-value="modelValue"
    type="textarea"
    :rows="2"
    :placeholder="`请输入${item.label}`"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-input-number
    v-else-if="item.control === 'number'"
    :model-value="modelValue"
    :placeholder="`请输入${item.label}`"
    style="width: 100%"
    controls-position="right"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-date-picker
    v-else-if="item.control === 'date'"
    :model-value="modelValue"
    type="date"
    value-format="YYYY-MM-DD"
    :placeholder="`请选择${item.label}`"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-date-picker
    v-else-if="item.control === 'datetime'"
    :model-value="modelValue"
    type="datetime"
    value-format="YYYY-MM-DD HH:mm:ss"
    :placeholder="`请选择${item.label}`"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-time-picker
    v-else-if="item.control === 'time'"
    :model-value="modelValue"
    value-format="HH:mm:ss"
    :placeholder="`请选择${item.label}`"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-date-picker
    v-else-if="item.control === 'daterange'"
    :model-value="modelValue"
    type="daterange"
    value-format="YYYY-MM-DD"
    start-placeholder="开始日期"
    end-placeholder="结束日期"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-date-picker
    v-else-if="item.control === 'datetimerange'"
    :model-value="modelValue"
    type="datetimerange"
    value-format="YYYY-MM-DD HH:mm:ss"
    start-placeholder="开始时间"
    end-placeholder="结束时间"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-time-picker
    v-else-if="item.control === 'timerange'"
    :model-value="modelValue"
    is-range
    value-format="HH:mm:ss"
    start-placeholder="开始时间"
    end-placeholder="结束时间"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-select
    v-else-if="item.control === 'select'"
    :model-value="modelValue"
    :placeholder="`请选择${item.label}`"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-option v-for="opt in item.options || []" :key="opt" :label="opt" :value="opt" />
  </el-select>
  <el-input
    v-else
    :model-value="modelValue"
    :placeholder="`请输入${item.label}`"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>

<script setup lang="ts">
import type { ManualControlType } from '@/api/fruit/labelTemplate'

export interface PrintFormItem {
  field: string
  label: string
  control: ManualControlType
  options?: string[]
  required?: boolean
}

defineOptions({ name: 'LabelPrintFormFieldControl' })

defineProps<{
  item: PrintFormItem
  modelValue: any
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void
}>()
</script>

<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1100"
    :init-height="560"
    class="inbound-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="生产批次" prop="batchId">
        <el-select v-model="form.batchId" placeholder="请选择生产批次" filterable class="!w-240px">
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="入库仓库" prop="warehouseId">
        <el-select
          v-model="form.warehouseId"
          placeholder="请选择入库仓库（产品库）"
          filterable
          class="!w-240px"
          @change="onWarehouseChange"
        >
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="入库库位" prop="locationId">
        <el-select
          v-model="form.locationId"
          placeholder="请选择库位"
          filterable
          class="!w-240px"
          :disabled="!form.warehouseId"
        >
          <el-option
            v-for="l in filteredLocationOptions"
            :key="l.id"
            :label="l.name"
            :value="l.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="入库时间" prop="inboundTime">
        <el-date-picker
          v-model="form.inboundTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择入库时间"
        />
      </el-form-item>

      <!-- 明细：多 SKU（产品仅可选成品 FINISHED） -->
      <div class="inbound-items-tip">明细可添加多个成品 SKU；数量按产品单位录入，入库按 kg 换算存储。</div>
      <div class="inbound-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="320"
          class="inbound-items-table"
          :fit="false"
        >
          <el-table-column label="成品SKU" width="220" fixed="left">
            <template #default="{ row }">
              <el-select v-model="row.productId" placeholder="成品SKU" filterable size="small" :disabled="isDetail">
                <el-option
                  v-for="p in filteredProductOptions"
                  :key="p.id"
                  :label="p.name"
                  :value="p.id"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量" width="200" fixed="left">
            <template #default="{ row }">
              <div class="unit-cell">
                <el-input-number
                  v-model="row.quantity"
                  :precision="3"
                  :min="0.001"
                  :step="1"
                  placeholder="数量"
                  size="small"
                  :disabled="isDetail"
                />
                <span class="unit-suffix">{{ unitLabelOf(row) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="入库量(kg)" width="140" align="right">
            <template #default="{ row }">
              <span class="inbound-calc">{{ calcKg(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="160">
            <template #default="{ row }">
              <el-input v-model="row.remark" placeholder="备注" size="small" :disabled="isDetail" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ $index }">
              <el-button v-if="!isDetail" link type="danger" size="small" @click="removeItem($index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-form-item v-if="!isDetail">
        <el-button link type="primary" @click="addItem">+ 添加明细</el-button>
      </el-form-item>

      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取 消</el-button>
      <el-button
        v-if="!isDetail"
        type="primary"
        :loading="submitting"
        v-hasPermi="[
          formType === 'update' ? 'fruit:product-inbound:update' : 'fruit:product-inbound:create'
        ]"
        @click="handleSubmit"
      >
        确 定
      </el-button>
    </template>
  </ResizeDialog>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ResizeDialog } from '@/components/Dialog'
import {
  ProductInboundApi,
  type ProductInboundItem,
  type ProductInbound
} from '@/api/fruit/product-inbound'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { ProductApi } from '@/api/fruit/product'
import { getDictOptions } from '@/utils/dict'

const emit = defineEmits(['success'])

/** 成品入库单表单（FE-5.1，后端 BE-5.2 按契约开发，联调阶段对齐） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建入库单')
const formType = ref<'create' | 'update' | 'detail'>('create')
const submitting = ref(false)
const isDetail = computed(() => formType.value === 'detail')

// 下拉选项
const batchOptions = ref<any[]>([])
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const productOptions = ref<any[]>([])

const form = reactive({
  id: undefined as number | undefined,
  batchId: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  locationId: undefined as number | undefined,
  inboundTime: '',
  remark: '',
  items: [] as ProductInboundItem[]
})

const loadOptions = async () => {
  if (batchOptions.value.length) return
  const [batches, warehouses, locations, products] = await Promise.all([
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
    WarehouseApi.getWarehouseSimpleList('PRODUCT'),
    WarehouseLocationApi.getWarehouseLocationSimpleList('PRODUCT'),
    ProductApi.getProductSimpleList()
  ])
  batchOptions.value = batches?.list ?? []
  warehouseOptions.value = warehouses ?? []
  locationOptions.value = locations ?? []
  productOptions.value = products ?? []
}

// 成品 SKU：category 必须为 FINISHED（INV-24/25；后端服务端硬校验，前端过滤仅缩小候选）
const filteredProductOptions = computed(() =>
  productOptions.value.filter((p) => p.category === 'FINISHED')
)

// 库位随所选仓库前端二次过滤（后端 simple-list 已按 warehouseType=PRODUCT 过滤，这里再按 warehouseId 收敛）
const filteredLocationOptions = computed(() => {
  if (!form.warehouseId) return []
  return locationOptions.value.filter((l) => l.warehouseId === form.warehouseId)
})

// 切换仓库时清空已选库位（库位依赖仓库）
const onWarehouseChange = () => {
  form.locationId = undefined
}

// 计量单位字典：label 展示、factor 换算（与后端 UnitConvertUtil 一致，仅前端辅助计算，后端重算为准）
const unitLabelMap = new Map(getDictOptions('FRUIT_UNIT').map((u) => [u.value, u.label]))
const unitFactorMap: Record<string, number> = {
  kg: 1,
  jin: 0.5,
  ton: 1000,
  box_12_5: 12.5,
  box_10: 10,
  bag_20: 20
}
// 从所选成品 SKU 带出计量单位
const productUnit = (productId?: number) =>
  productOptions.value.find((p) => p.id === productId)?.unit ?? ''
// 行级单位 label（用于单元格展示）
const unitLabelOf = (row: ProductInboundItem) => {
  const u = productUnit(row.productId)
  return u ? (unitLabelMap.get(u) ?? u) : ''
}
// 录入数量按单位换算为 kg（COUNT 单位不可换算返回 null，INV-28）
const toKg = (qty: number, unit: string): number | null => {
  const f = unitFactorMap[unit]
  return f == null ? null : qty * f
}
// kg 按单位换算回展示值（编辑回显用，COUNT 单位不可换算返回 null）
const fromKg = (kg: number, unit: string): number | null => {
  const f = unitFactorMap[unit]
  return f == null ? null : kg / f
}
// 明细行换算后的入库量 kg（前端辅助展示，后端重算为准）
const calcKg = (row: ProductInboundItem) => {
  if (row.quantity == null || row.quantity === '') return '—'
  const kg = toKg(Number(row.quantity), productUnit(row.productId))
  return kg == null ? '不可换算' : kg.toFixed(3)
}

const addItem = () => {
  form.items.push({
    productId: undefined as number | undefined,
    quantity: undefined as number | undefined,
    remark: ''
  })
}
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

const positiveValidator = (message: string) => {
  return (_rule: any, value: any, callback: any) => {
    if (value == null || value === '' || Number(value) <= 0) {
      callback(new Error(message))
    } else {
      callback()
    }
  }
}

const buildItemRules = (index: number) => {
  return {
    [`items.${index}.productId`]: [{ required: true, message: '请选择成品SKU', trigger: 'change' }],
    [`items.${index}.quantity`]: [
      { required: true, message: '请输入数量', trigger: 'blur' },
      { validator: positiveValidator('数量需大于 0'), trigger: 'blur' }
    ]
  }
}

const rules: FormRules = {
  batchId: [{ required: true, message: '请选择生产批次', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择入库仓库', trigger: 'change' }],
  locationId: [{ required: true, message: '请选择入库库位', trigger: 'change' }],
  inboundTime: [{ required: true, message: '请选择入库时间', trigger: 'change' }]
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update' | 'detail'
  dialogTitle.value =
    type === 'update' ? '编辑入库单' : type === 'detail' ? '查看入库单' : '新建入库单'
  form.id = undefined
  form.batchId = undefined
  form.warehouseId = undefined
  form.locationId = undefined
  form.inboundTime = ''
  form.remark = ''
  form.items = [
    {
      productId: undefined as number | undefined,
      quantity: undefined as number | undefined,
      remark: ''
    }
  ]
  if ((type === 'update' || type === 'detail') && id) {
    const data: ProductInbound = await ProductInboundApi.getProductInbound(id)
    form.id = data.id
    form.batchId = data.batchId
    form.warehouseId = data.warehouseId
    form.locationId = data.locationId
    form.inboundTime = data.inboundTime
    form.remark = data.remark
    form.items = (data.items ?? []).map((it) => {
      const unit = productUnit(it.productId)
      return {
        id: it.id,
        productId: it.productId,
        // 存储为 kg，回显按产品单位逆换算（避免编辑保存时二次换算导致数据膨胀）
        quantity: it.quantity != null ? fromKg(Number(it.quantity), unit) ?? undefined : undefined,
        remark: it.remark ?? ''
      }
    })
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 明细行 COUNT 单位不可换算为 kg 拦截（INV-28）
  for (let i = 0; i < form.items.length; i++) {
    const it = form.items[i]
    if (toKg(Number(it.quantity ?? 0), productUnit(it.productId)) == null) {
      window.alert(`明细 ${i + 1}：该产品单位（${unitLabelOf(it)}）不可换算为 kg，无法入库`)
      return
    }
  }
  submitting.value = true
  try {
    const data: ProductInbound = {
      id: form.id,
      batchId: form.batchId,
      warehouseId: form.warehouseId,
      locationId: form.locationId,
      inboundTime: form.inboundTime,
      remark: form.remark,
      items: form.items.map((it) => ({
        productId: it.productId,
        quantity:
          it.quantity != null
            ? toKg(Number(it.quantity), productUnit(it.productId))!.toFixed(3)
            : undefined,
        remark: it.remark
      }))
    }
    if (formType.value === 'update') {
      await ProductInboundApi.updateProductInbound(data)
    } else {
      await ProductInboundApi.createProductInbound(data)
    }
    emit('success')
    visible.value = false
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style scoped>
.inbound-form-root {
  /* PC 端字号缩放基准变量（管理端无缩放功能，默认 1，保持无裸写死规范） */
  --app-font-scale: 1;
}
.inbound-items-tip {
  margin: 0 0 12px 90px;
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
}
.inbound-items-table-wrap {
  /* 不设 overflow-x: auto —— 外层接管横向滚动会导致 el-table body-wrapper 不滚动，
     fixed="left" 的 sticky 失去滚动参考而失效（整体滚动）。让 body-wrapper 自己承担横向滚动。 */
  overflow: visible;
}
.inbound-items-table {
  margin-bottom: 8px;
  /* 固定表格宽度，容器不足时由 max-width 压缩，列宽不变 → body-wrapper 横向滚动，fixed="left" 生效 */
  width: 100%;
  max-width: 100%;
}
.unit-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}
.unit-suffix {
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
  white-space: nowrap;
}
.inbound-calc {
  color: #67c23a;
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}
</style>

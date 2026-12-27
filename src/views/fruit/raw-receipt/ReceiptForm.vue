<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1200"
    :init-height="560"
    class="receipt-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="供应商" prop="supplierId">
        <el-select v-model="form.supplierId" placeholder="请选择供应商" filterable class="!w-240px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="生产批次" prop="productionBatchId">
        <el-select
          v-model="form.productionBatchId"
          placeholder="请选择生产批次"
          filterable
          class="!w-240px"
          @change="onBatchChange"
        >
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="入库仓库" prop="warehouseId">
        <el-select
          v-model="form.warehouseId"
          placeholder="请选择入库仓库（原料库）"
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
      <el-form-item label="验收日期" prop="receiptDate">
        <el-date-picker
          v-model="form.receiptDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择验收日期"
        />
      </el-form-item>

      <!-- 明细：每行同品种，多品种拆单（LOW-5） -->
      <div class="receipt-items-tip">每张验收单限一个品种，一次到货多品种请拆单。</div>
      <div class="receipt-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="360"
          class="receipt-items-table"
          :fit="false"
        >
          <el-table-column label="品种" width="120" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.fruitTypeId"
                placeholder="品种"
                filterable
                size="small"
                @change="onFruitTypeChange(row)"
              >
                <el-option
                  v-for="f in fruitTypeOptions"
                  :key="f.id"
                  :label="f.name"
                  :value="f.id"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="原料SKU" width="150" fixed="left">
            <template #default="{ row }">
              <el-select v-model="row.productId" placeholder="原料SKU" filterable size="small">
                <el-option
                  v-for="p in productOptionsOf(row.fruitTypeId)"
                  :key="p.id"
                  :label="p.name"
                  :value="p.id"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="到货重" width="195" fixed="left">
            <template #default="{ row }">
              <div class="unit-cell">
                <el-input-number
                  v-model="row.supplierWeight"
                  :precision="3"
                  :min="0.001"
                  :step="1"
                  placeholder="到货重"
                  size="small"
                  @change="onDeductionByWeight(row)"
                />
                <span class="unit-suffix">{{ unitLabelOf(row) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="扣减比例" width="160">
            <template #default="{ row }">
              <el-input-number
                v-model="row.deductionRate"
                :precision="2"
                :min="0"
                :max="100"
                :step="1"
                placeholder="%"
                size="small"
                @change="onDeductionByRate(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="扣减重" width="185">
            <template #default="{ row }">
              <div class="unit-cell">
                <el-input-number
                  v-model="row.deductionWeight"
                  :precision="3"
                  :min="0"
                  :step="1"
                  placeholder="扣减重"
                  size="small"
                  @change="onDeductionByWeight(row)"
                />
                <span class="unit-suffix">{{ unitLabelOf(row) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="单价" width="150">
            <template #default="{ row }">
              <el-input-number
                v-model="row.unitPrice"
                :precision="4"
                :min="0"
                :step="0.5"
                placeholder="单价"
                size="small"
              />
            </template>
          </el-table-column>
          <el-table-column label="扣减原因" width="170">
            <template #default="{ row }">
              <el-select v-model="row.deductionReason" placeholder="原因" clearable size="small">
                <el-option label="腐烂" value="腐烂" />
                <el-option label="损坏" value="损坏" />
                <el-option label="杂质" value="杂质" />
                <el-option label="不达标" value="不达标" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="净重" width="175" align="right">
            <template #default="{ row }">
              <span class="receipt-calc">{{ calcAccepted(row) }} {{ unitLabelOf(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="结算(元)" width="155" align="right">
            <template #default="{ row }">
              <span class="receipt-calc">{{ calcSettlement(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" size="small" @click="removeItem($index)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-form-item>
        <el-button link type="primary" @click="addItem">+ 添加明细</el-button>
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
        v-hasPermi="[
          formType === 'update' ? 'fruit:raw-receipt:update' : 'fruit:raw-receipt:create'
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
  RawMaterialReceiptApi,
  type ReceiptItem,
  type RawMaterialReceipt
} from '@/api/fruit/raw-receipt'
import { SupplierApi } from '@/api/fruit/supplier'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProductApi } from '@/api/fruit/product'
import { getDictOptions } from '@/utils/dict'

const emit = defineEmits(['success'])

/** 原料验收单表单（FE-2.2，后端 BE-2.3 已就绪） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建验收单')
const formType = ref<'create' | 'update'>('create')
const submitting = ref(false)

// 下拉选项
const supplierOptions = ref<any[]>([])
const batchOptions = ref<any[]>([])
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const fruitTypeOptions = ref<any[]>([])
const productOptions = ref<any[]>([])

const form = reactive({
  id: undefined as number | undefined,
  supplierId: undefined as number | undefined,
  productionBatchId: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  locationId: undefined as number | undefined,
  receiptDate: '',
  remark: '',
  items: [] as ReceiptItem[]
})

const loadOptions = async () => {
  if (supplierOptions.value.length) return
  const [suppliers, batches, warehouses, fruitTypes, products, locations] = await Promise.all([
    SupplierApi.getSupplierSimpleList(),
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
    WarehouseApi.getWarehouseSimpleList('RAW'),
    TypeApi.getTypeSimpleList(),
    ProductApi.getProductSimpleList(),
    WarehouseLocationApi.getWarehouseLocationSimpleList('RAW')
  ])
  supplierOptions.value = suppliers ?? []
  batchOptions.value = batches?.list ?? []
  warehouseOptions.value = warehouses ?? []
  fruitTypeOptions.value = fruitTypes ?? []
  productOptions.value = products ?? []
  locationOptions.value = locations ?? []
}

const productOptionsOf = (fruitTypeId?: number) => {
  if (!fruitTypeId) return []
  return productOptions.value.filter((p) => p.fruitTypeId === fruitTypeId && p.category === 'RAW')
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
// 从所选原料 SKU 带出计量单位
const productUnit = (productId?: number) =>
  productOptions.value.find((p) => p.id === productId)?.unit ?? ''
// 行级单位 label（用于单元格展示）
const unitLabelOf = (row: ReceiptItem) => {
  const u = productUnit(row.productId)
  return u ? (unitLabelMap.get(u) ?? u) : ''
}
// 录入数量按单位换算为 kg（COUNT 单位不可换算返回 null）
const toKg = (qty: number, unit: string): number | null => {
  const f = unitFactorMap[unit]
  return f == null ? null : qty * f
}
// kg 按单位换算回展示值（编辑回显用，COUNT 单位不可换算返回 null）
const fromKg = (kg: number, unit: string): number | null => {
  const f = unitFactorMap[unit]
  return f == null ? null : kg / f
}

// 库位随所选仓库前端二次过滤（后端 simple-list 已按 warehouseType=RAW 过滤，这里再按 warehouseId 收敛）
const filteredLocationOptions = computed(() => {
  if (!form.warehouseId) return []
  return locationOptions.value.filter((l) => l.warehouseId === form.warehouseId)
})

// 切换仓库时清空已选库位（库位依赖仓库）
const onWarehouseChange = () => {
  form.locationId = undefined
}

const onFruitTypeChange = (item: ReceiptItem) => {
  // 换品种后清空已选 SKU（SKU 依赖品种）
  item.productId = undefined
}

// 选择批次后，把该批次的水果带出到未选品种的明细行（默认带出，已选行保留用户选择）
const onBatchChange = () => {
  const batch = batchOptions.value.find((b) => b.id === form.productionBatchId)
  if (batch?.fruitTypeId == null) return
  form.items.forEach((item) => {
    if (item.fruitTypeId == null) {
      onFruitTypeChange(item)
      item.fruitTypeId = batch.fruitTypeId
    }
  })
}

// 扣减比例（百分比，前端展示值）→ 扣减重量（到货重 × 比例/100）
const onDeductionByRate = (item: ReceiptItem) => {
  if (item.deductionRate != null && item.supplierWeight) {
    item.deductionWeight = Number(
      (Number(item.supplierWeight) * (Number(item.deductionRate) / 100)).toFixed(3)
    )
  }
}
// 扣减重量 → 扣减比例（扣减重 / 到货重 × 100，百分比展示）
const onDeductionByWeight = (item: ReceiptItem) => {
  if (item.deductionWeight != null && item.supplierWeight) {
    item.deductionRate = Number(
      ((Number(item.deductionWeight) / Number(item.supplierWeight)) * 100).toFixed(2)
    )
  }
}

// 前端辅助计算（后端重算为准）：净重 = 到货−扣减，结算额 = 净重×单价
const calcAccepted = (item: ReceiptItem) => {
  // 扣减有效（已填扣减比例或扣减重量，含 0）时显示净重，未填时显示 '—'
  if (!item.supplierWeight || item.deductionWeight == null || item.deductionWeight === '')
    return '—'
  const accepted = Number(item.supplierWeight) - Number(item.deductionWeight)
  return accepted.toFixed(3)
}
const calcSettlement = (item: ReceiptItem) => {
  const accepted = calcAccepted(item)
  if (accepted === '—' || !item.unitPrice) return '—'
  // 结算 = 净重(kg) × 单价(元/kg)，净重按产品单位换算为 kg
  const kg = toKg(Number(accepted), productUnit(item.productId))
  if (kg == null) return '—'
  return (kg * Number(item.unitPrice)).toFixed(2)
}

const addItem = () => {
  form.items.push({
    fruitTypeId: undefined as number | undefined,
    productId: undefined as number | undefined,
    supplierWeight: undefined as number | undefined,
    deductionRate: undefined as number | undefined,
    deductionWeight: undefined as number | undefined,
    unitPrice: undefined as number | undefined,
    deductionReason: ''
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
    [`items.${index}.fruitTypeId`]: [{ required: true, message: '请选择品种', trigger: 'change' }],
    [`items.${index}.productId`]: [{ required: true, message: '请选择原料SKU', trigger: 'change' }],
    [`items.${index}.supplierWeight`]: [
      { required: true, message: '请输入到货重量', trigger: 'blur' },
      { validator: positiveValidator('到货重量需大于 0'), trigger: 'blur' }
    ],
    [`items.${index}.unitPrice`]: [
      { required: true, message: '请输入单价', trigger: 'blur' },
      { validator: positiveValidator('单价需大于 0'), trigger: 'blur' }
    ]
  }
}

const rules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  productionBatchId: [{ required: true, message: '请选择生产批次', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择入库仓库', trigger: 'change' }],
  locationId: [{ required: true, message: '请选择入库库位', trigger: 'change' }],
  receiptDate: [{ required: true, message: '请选择验收日期', trigger: 'change' }]
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update'
  dialogTitle.value = type === 'update' ? '编辑验收单' : '新建验收单'
  form.id = undefined
  form.supplierId = undefined
  form.productionBatchId = undefined
  form.warehouseId = undefined
  form.locationId = undefined
  form.receiptDate = ''
  form.remark = ''
  form.items = [
    {
      fruitTypeId: undefined as number | undefined,
      productId: undefined as number | undefined,
      supplierWeight: undefined as number | undefined,
      deductionRate: undefined as number | undefined,
      deductionWeight: undefined as number | undefined,
      unitPrice: undefined as number | undefined,
      deductionReason: ''
    }
  ]
  if (type === 'update' && id) {
    const data: RawMaterialReceipt = await RawMaterialReceiptApi.getRawMaterialReceipt(id)
    form.id = data.id
    form.supplierId = data.supplierId
    form.productionBatchId = data.productionBatchId
    form.warehouseId = data.warehouseId
    form.locationId = data.locationId
    form.receiptDate = data.receiptDate
    form.remark = data.remark
    form.items = (data.items ?? []).map((it) => {
      const unit = productUnit(it.productId)
      return {
        fruitTypeId: it.fruitTypeId,
        productId: it.productId,
        // 存储为 kg，回显按产品单位逆换算（避免编辑保存时二次换算导致数据膨胀）
        supplierWeight: it.supplierWeight != null ? fromKg(Number(it.supplierWeight), unit) ?? undefined : undefined,
        deductionRate: it.deductionRate != null ? Number(it.deductionRate) * 100 : undefined,
        deductionWeight: it.deductionWeight != null ? fromKg(Number(it.deductionWeight), unit) ?? undefined : undefined,
        unitPrice: it.unitPrice != null ? Number(it.unitPrice) : undefined,
        deductionReason: it.deductionReason ?? ''
      }
    })
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 明细行扣减比例与重量二选一校验
  for (let i = 0; i < form.items.length; i++) {
    const it = form.items[i]
    if (
      (it.deductionRate == null || it.deductionRate === '') &&
      (it.deductionWeight == null || it.deductionWeight === '')
    ) {
      formRef.value?.clearValidate(`items.${i}.deductionRate`)
      formRef.value?.clearValidate(`items.${i}.deductionWeight`)
      window.alert(`明细 ${i + 1}：扣减比例与扣减重量至少填写一项`)
      return
    }
  }
  submitting.value = true
  try {
    const data: RawMaterialReceipt = {
      id: form.id,
      supplierId: form.supplierId,
      productionBatchId: form.productionBatchId,
      warehouseId: form.warehouseId,
      locationId: form.locationId,
      receiptDate: form.receiptDate,
      remark: form.remark,
      items: form.items.map((it) => ({
        fruitTypeId: it.fruitTypeId,
        productId: it.productId,
        supplierWeight:
          it.supplierWeight != null ? Number(it.supplierWeight).toFixed(3) : undefined,
        deductionRate:
          it.deductionRate != null ? (Number(it.deductionRate) / 100).toFixed(5) : undefined,
        deductionWeight:
          it.deductionWeight != null ? Number(it.deductionWeight).toFixed(3) : undefined,
        unitPrice: it.unitPrice != null ? Number(it.unitPrice).toFixed(4) : undefined,
        deductionReason: it.deductionReason
      }))
    }
    if (formType.value === 'update') {
      await RawMaterialReceiptApi.updateRawMaterialReceipt(data)
    } else {
      await RawMaterialReceiptApi.createRawMaterialReceipt(data)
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
.receipt-form-root {
  /* PC 端字号缩放基准变量（管理端无缩放功能，默认 1，保持无裸写死规范） */
  --app-font-scale: 1;
}
.receipt-items-tip {
  margin: 0 0 12px 90px;
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
}
.receipt-items-table-wrap {
  /* 不设 overflow-x: auto —— 外层接管横向滚动会导致 el-table body-wrapper 不滚动，
     fixed="left" 的 sticky 失去滚动参考而失效（整体滚动）。让 body-wrapper 自己承担横向滚动。 */
  overflow: visible;
}
.receipt-items-table {
  margin-bottom: 8px;
  /* 固定表格宽度（=列宽总和），容器不足时由 max-width 压缩，
     列宽不变 → el-table 内部 body-wrapper 横向滚动，fixed="left" 左侧列 sticky 生效 */
  width: 1550px;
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
.receipt-calc {
  color: #67c23a;
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}
</style>

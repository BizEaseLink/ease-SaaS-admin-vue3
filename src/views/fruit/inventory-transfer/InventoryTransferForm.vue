<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1180"
    :init-height="580"
    class="transfer-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="调出仓库" prop="fromWarehouseId">
            <el-select
              v-model="form.fromWarehouseId"
              placeholder="请选择调出仓库"
              filterable
              class="!w-240px"
              @change="onFromWarehouseChange"
            >
              <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="调出库位" prop="fromLocationId">
            <el-select
              v-model="form.fromLocationId"
              placeholder="请选择库位"
              filterable
              class="!w-240px"
              :disabled="!form.fromWarehouseId"
              @change="onLocationChange('from')"
            >
              <el-option v-for="l in fromLocationOptions" :key="l.id" :label="l.name" :value="l.id" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="调入仓库" prop="toWarehouseId">
            <el-select
              v-model="form.toWarehouseId"
              placeholder="请选择调入仓库"
              filterable
              class="!w-240px"
              @change="onToWarehouseChange"
            >
              <el-option
                v-for="w in warehouseOptions.filter((x) => x.id !== form.fromWarehouseId)"
                :key="w.id"
                :label="w.name"
                :value="w.id"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="调入库位" prop="toLocationId">
            <el-select
              v-model="form.toLocationId"
              placeholder="请选择库位"
              filterable
              class="!w-240px"
              :disabled="!form.toWarehouseId"
              @change="onLocationChange('to')"
            >
              <el-option v-for="l in toLocationOptions" :key="l.id" :label="l.name" :value="l.id" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 明细：多 SKU，每行选产品 + 批次（按调出仓库可用库存）+ 数量 -->
      <div class="transfer-items-tip">
        明细可添加多个成品 SKU；选择产品后自动加载调出仓库的可用批次及余额，调拨数量不得超过调出批次可用余额（后端行锁兜底 INV-6）。
      </div>
      <div class="transfer-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="320"
          class="transfer-items-table"
          :fit="false"
        >
          <el-table-column label="成品SKU" width="200" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.productId"
                placeholder="成品SKU"
                filterable
                size="small"
                :disabled="isDetail"
                @change="onProductChange(row)"
              >
                <el-option
                  v-for="p in filteredProductOptions"
                  :key="p.id"
                  :label="p.name"
                  :value="p.id"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="调拨批次" width="240" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.batchId"
                placeholder="请先选产品"
                filterable
                size="small"
                :disabled="isDetail || !row.productId"
                @change="onBatchChange(row)"
              >
                <el-option
                  v-for="b in batchChoicesOf(row)"
                  :key="b.batchId"
                  :label="batchLabelOf(b)"
                  :value="b.batchId"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量(kg)" width="220" fixed="left">
            <template #default="{ row }">
              <div class="qty-cell">
                <el-input-number
                  v-model="row.quantity"
                  :precision="3"
                  :min="0.001"
                  :step="1"
                  placeholder="数量"
                  size="small"
                  :disabled="isDetail"
                  class="!w-160px"
                />
                <span v-if="qtyExceeds(row)" class="qty-warn">超余额</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="调出可用(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="available-calc">{{ fmtQty(availableOf(row)) }}</span>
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
          formType === 'update' ? 'fruit:inventory-transfer:update' : 'fruit:inventory-transfer:create'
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
  InventoryTransferApi,
  type InventoryTransferItem,
  type InventoryTransfer
} from '@/api/fruit/inventory-transfer'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { ProductApi } from '@/api/fruit/product'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { InventoryApi } from '@/api/fruit/inventory'

const emit = defineEmits(['success'])

/** 库存调拨单表单（FE-5.3，后端 BE-5.4 按契约开发，联调阶段对齐） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建调拨单')
const formType = ref<'create' | 'update' | 'detail'>('create')
const submitting = ref(false)
const isDetail = computed(() => formType.value === 'detail')

const message = useMessage()

// 下拉选项
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const productOptions = ref<any[]>([])
const batchOptions = ref<any[]>([]) // 生产批次（detail 态回显 batchNo 用）

// 行类型：明细行 + 候选批次缓存（按调出仓库可用库存加载）
interface TransferItem extends InventoryTransferItem {
  candidateBatches: any[]
}

const form = reactive({
  id: undefined as number | undefined,
  fromWarehouseId: undefined as number | undefined,
  fromLocationId: undefined as number | undefined,
  toWarehouseId: undefined as number | undefined,
  toLocationId: undefined as number | undefined,
  remark: '',
  items: [] as TransferItem[]
})

const loadOptions = async () => {
  if (warehouseOptions.value.length && productOptions.value.length && batchOptions.value.length) return
  const [warehouses, locations, products, batches] = await Promise.all([
    WarehouseApi.getWarehouseSimpleList('PRODUCT'),
    WarehouseLocationApi.getWarehouseLocationSimpleList('PRODUCT'),
    ProductApi.getProductSimpleList(),
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 })
  ])
  warehouseOptions.value = warehouses ?? []
  locationOptions.value = locations ?? []
  productOptions.value = products ?? []
  batchOptions.value = batches?.list ?? []
}

// 成品 SKU：category 必须为 FINISHED（INV-24；后端服务端硬校验，前端过滤仅缩小候选）
const filteredProductOptions = computed(() =>
  productOptions.value.filter((p) => p.category === 'FINISHED')
)

// 库位随所选仓库前端二次过滤（后端 simple-list 已按 warehouseType=PRODUCT 过滤，这里再按 warehouseId 收敛）
const fromLocationOptions = computed(() =>
  form.fromWarehouseId
    ? locationOptions.value.filter((l) => l.warehouseId === form.fromWarehouseId)
    : []
)
const toLocationOptions = computed(() =>
  form.toWarehouseId
    ? locationOptions.value.filter((l) => l.warehouseId === form.toWarehouseId)
    : []
)

// 数量格式化（余额可能为 number 或字符串，统一 toFixed(3)）
const fmtQty = (q: number | string | undefined | null) => {
  if (q == null || q === '') return '—'
  return Number(q).toFixed(3)
}

// batchId → batchNo 映射（detail 态回显用）
const batchNoOf = (batchId?: number) =>
  batchOptions.value.find((b) => b.id === batchId)?.batchNo ?? `批次#${batchId}`

// 行级候选批次选项：create/update 用 candidateBatches（含余额），detail 用 batchOptions（仅 batchNo 回显）
const batchChoicesOf = (row: TransferItem): any[] => {
  if (isDetail.value) return batchOptions.value
  return row.candidateBatches ?? []
}
const batchLabelOf = (b: any) =>
  isDetail.value ? batchNoOf(b.id ?? b.batchId) : `${batchNoOf(b.batchId)}（可用 ${fmtQty(b.quantity)}kg）`

// 所选批次的调出可用余额
const availableOf = (row: TransferItem) =>
  row.candidateBatches.find((b) => b.batchId === row.batchId)?.quantity

// 调拨数量是否超过调出批次可用余额（前端提示，后端行锁兜底 INV-6）
const qtyExceeds = (row: TransferItem) =>
  row.quantity != null &&
  row.batchId != null &&
  availableOf(row) != null &&
  Number(row.quantity) > Number(availableOf(row))

// 切换调出仓库：清空调出库位，重新加载所有明细的候选批次（余额随调出仓库变化）
const onFromWarehouseChange = () => {
  form.fromLocationId = undefined
  reloadAllBatches()
}
// 切换调入仓库：清空调入库位（调入侧不影响候选批次，候选按调出仓库加载）
const onToWarehouseChange = () => {
  form.toLocationId = undefined
}
// 切换库位：调出库位变化影响余额，重新加载候选批次；调入库位变化不影响候选
const onLocationChange = (side: 'from' | 'to') => {
  if (side === 'from') reloadAllBatches()
}

// 选择产品后清空批次与数量，加载该产品在调出仓库的可用批次（余额>0）
const onProductChange = (row: TransferItem) => {
  row.batchId = undefined
  row.quantity = undefined
  loadRowBatches(row)
}

// 切换批次后校验数量是否超新批次余额
const onBatchChange = (row: TransferItem) => {
  const avail = availableOf(row)
  if (row.quantity != null && avail != null && Number(row.quantity) > Number(avail)) {
    row.quantity = undefined
  }
}

/** 加载单行候选批次：按调出仓库/库位查库存余额，过滤余额>0 的批次 */
const loadRowBatches = async (row: TransferItem) => {
  if (!row.productId || !form.fromWarehouseId) {
    row.candidateBatches = []
    row.batchId = undefined
    return
  }
  try {
    const data = await InventoryApi.getInventoryBalancePage({
      productId: row.productId,
      warehouseId: form.fromWarehouseId,
      locationId: form.fromLocationId || undefined,
      pageNo: 1,
      pageSize: 100
    })
    // 余额>0 的批次作为可调拨候选
    row.candidateBatches = (data?.list ?? []).filter((b) => Number(b.quantity) > 0)
    // 当前选的批次仍在候选中则保留，否则默认选第一个（无排序约定，按后端返回顺序）
    if (!row.candidateBatches.some((b) => b.batchId === row.batchId)) {
      row.batchId = row.candidateBatches[0]?.batchId ?? undefined
    }
    onBatchChange(row)
    if (row.candidateBatches.length === 0) {
      message.warning(`该产品在调出仓库当前无可调拨批次，请确认仓库/库位或先做入库`)
    }
  } catch (e) {
    row.candidateBatches = []
    row.batchId = undefined
    message.error(`加载可用批次失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

/** 调出仓库/库位变更后，重新加载所有已选产品的候选批次 */
const reloadAllBatches = async () => {
  await Promise.all(form.items.map((row) => loadRowBatches(row)))
}

const addItem = () => {
  form.items.push({
    productId: undefined as number | undefined,
    batchId: undefined as number | undefined,
    quantity: undefined as number | undefined,
    candidateBatches: []
  })
}
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

// 调出仓库 ≠ 调入仓库（前端校验，后端 validateWarehousePair 也校验）
const validateWarehouseDiff = (): boolean => {
  if (!form.fromWarehouseId || !form.toWarehouseId) return true
  return form.fromWarehouseId !== form.toWarehouseId
}

const rules: FormRules = {
  fromWarehouseId: [{ required: true, message: '请选择调出仓库', trigger: 'change' }],
  fromLocationId: [{ required: true, message: '请选择调出库位', trigger: 'change' }],
  toWarehouseId: [
    { required: true, message: '请选择调入仓库', trigger: 'change' },
    {
      validator: (_rule: any, _value: any, callback: (e?: Error) => void) => {
        if (form.fromWarehouseId && form.toWarehouseId === form.fromWarehouseId) {
          callback(new Error('调入仓库不能与调出仓库相同'))
        } else {
          callback()
        }
      },
      trigger: 'change'
    }
  ],
  toLocationId: [{ required: true, message: '请选择调入库位', trigger: 'change' }]
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update' | 'detail'
  dialogTitle.value =
    type === 'update' ? '编辑调拨单' : type === 'detail' ? '查看调拨单' : '新建调拨单'
  form.id = undefined
  form.fromWarehouseId = undefined
  form.fromLocationId = undefined
  form.toWarehouseId = undefined
  form.toLocationId = undefined
  form.remark = ''
  form.items = [
    {
      productId: undefined as number | undefined,
      batchId: undefined as number | undefined,
      quantity: undefined as number | undefined,
      candidateBatches: []
    }
  ]
  if ((type === 'update' || type === 'detail') && id) {
    const data: InventoryTransfer = await InventoryTransferApi.getInventoryTransfer(id)
    form.id = data.id
    form.fromWarehouseId = data.fromWarehouseId
    form.fromLocationId = data.fromLocationId
    form.toWarehouseId = data.toWarehouseId
    form.toLocationId = data.toLocationId
    form.remark = data.remark
    form.items = (data.items ?? []).map((it) => ({
      id: it.id,
      productId: it.productId,
      // 回显实际调拨批次（detail 态用 batchOptions 映射 batchNo 展示）
      batchId: it.batchId,
      quantity: it.quantity != null ? Number(it.quantity) : undefined,
      candidateBatches: []
    }))
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 调出仓库 ≠ 调入仓库二次校验（表单规则已覆盖，此处兜底）
  if (!validateWarehouseDiff()) {
    window.alert('调入仓库不能与调出仓库相同')
    return
  }
  // 明细行校验：产品/批次必选、数量>0、调拨数量≤调出批次可用余额
  for (let i = 0; i < form.items.length; i++) {
    const it = form.items[i]
    if (!it.productId) {
      window.alert(`明细 ${i + 1}：请选择成品SKU`)
      return
    }
    if (!it.batchId) {
      window.alert(`明细 ${i + 1}：请选择调拨批次`)
      return
    }
    if (it.quantity == null || Number(it.quantity) <= 0) {
      window.alert(`明细 ${i + 1}：请输入大于 0 的调拨数量`)
      return
    }
    const avail = availableOf(it)
    if (avail != null && Number(it.quantity) > Number(avail)) {
      window.alert(
        `明细 ${i + 1}：调拨数量 ${fmtQty(it.quantity)}kg 超过调出批次可用余额 ${fmtQty(avail)}kg`
      )
      return
    }
  }
  submitting.value = true
  try {
    const data: InventoryTransfer = {
      id: form.id,
      fromWarehouseId: form.fromWarehouseId,
      fromLocationId: form.fromLocationId,
      toWarehouseId: form.toWarehouseId,
      toLocationId: form.toLocationId,
      remark: form.remark,
      items: form.items.map((it) => ({
        productId: it.productId,
        batchId: it.batchId,
        quantity: it.quantity != null ? Number(it.quantity).toFixed(3) : undefined
      }))
    }
    if (formType.value === 'update') {
      await InventoryTransferApi.updateInventoryTransfer(data)
    } else {
      await InventoryTransferApi.createInventoryTransfer(data)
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
.transfer-form-root {
  /* PC 端字号缩放基准变量（管理端无缩放功能，默认 1，保持无裸写死规范） */
  --app-font-scale: 1;
}
.transfer-items-tip {
  margin: 0 0 12px 90px;
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
}
.transfer-items-table-wrap {
  /* 不设 overflow-x: auto —— 外层接管横向滚动会导致 el-table body-wrapper 不滚动，
     fixed="left" 的 sticky 失去滚动参考而失效（整体滚动）。让 body-wrapper 自己承担横向滚动。 */
  overflow: visible;
}
.transfer-items-table {
  margin-bottom: 8px;
  /* 固定表格宽度，容器不足时由 max-width 压缩，列宽不变 → body-wrapper 横向滚动，fixed="left" 生效 */
  width: 100%;
  max-width: 100%;
}
.qty-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}
.qty-warn {
  color: #f56c6c;
  font-size: calc(12px * var(--app-font-scale));
  white-space: nowrap;
}
.available-calc {
  color: #909399;
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}
</style>

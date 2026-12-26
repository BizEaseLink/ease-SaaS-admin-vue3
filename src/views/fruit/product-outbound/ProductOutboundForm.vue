<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1180"
    :init-height="580"
    class="outbound-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-form-item label="出库仓库" prop="warehouseId">
        <el-select
          v-model="form.warehouseId"
          placeholder="请选择出库仓库（产品库）"
          filterable
          class="!w-240px"
          @change="onWarehouseChange"
        >
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="出库库位" prop="locationId">
        <el-select
          v-model="form.locationId"
          placeholder="请选择库位"
          filterable
          class="!w-240px"
          :disabled="!form.warehouseId"
          @change="onLocationChange"
        >
          <el-option
            v-for="l in filteredLocationOptions"
            :key="l.id"
            :label="l.name"
            :value="l.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="出库时间" prop="outboundTime">
        <el-date-picker
          v-model="form.outboundTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择出库时间"
        />
      </el-form-item>

      <!-- 明细：多 SKU，每行选产品 + FIFO 候选批次 + 数量（kg） -->
      <div class="outbound-items-tip">
        明细可添加多个成品 SKU；选择产品后自动加载 FIFO 候选批次（按入库时间升序，默认选最久批次），出库数量不得超过批次可用余额。
      </div>
      <div class="outbound-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="320"
          class="outbound-items-table"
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
          <el-table-column label="出库批次" width="240" fixed="left">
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
          <el-table-column label="批次可用(kg)" width="120" align="right">
            <template #default="{ row }">
              <span class="available-calc">{{ fmtQty(availableOf(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="140">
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
          formType === 'update' ? 'fruit:product-outbound:update' : 'fruit:product-outbound:create'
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
  ProductOutboundApi,
  type CandidateBatch,
  type ProductOutboundItem,
  type ProductOutbound
} from '@/api/fruit/product-outbound'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { ProductApi } from '@/api/fruit/product'
import { ProductionBatchApi } from '@/api/fruit/production-batch'

const emit = defineEmits(['success'])

/** 成品出库单表单（FE-5.2，后端 BE-5.3 按契约开发，联调阶段对齐） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建出库单')
const formType = ref<'create' | 'update' | 'detail'>('create')
const submitting = ref(false)
const isDetail = computed(() => formType.value === 'detail')

const message = useMessage()

// 下拉选项
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const productOptions = ref<any[]>([])
const batchOptions = ref<any[]>([]) // 生产批次（detail 态回显 batchNo 用）

// 行类型：明细行 + 候选批次缓存
interface OutboundItem extends ProductOutboundItem {
  candidateBatches: CandidateBatch[]
}

const form = reactive({
  id: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  locationId: undefined as number | undefined,
  outboundTime: '',
  remark: '',
  items: [] as OutboundItem[]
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

// 成品 SKU：category 必须为 FINISHED（INV-24/25；后端服务端硬校验，前端过滤仅缩小候选）
const filteredProductOptions = computed(() =>
  productOptions.value.filter((p) => p.category === 'FINISHED')
)

// 库位随所选仓库前端二次过滤（后端 simple-list 已按 warehouseType=PRODUCT 过滤，这里再按 warehouseId 收敛）
const filteredLocationOptions = computed(() => {
  if (!form.warehouseId) return []
  return locationOptions.value.filter((l) => l.warehouseId === form.warehouseId)
})

// 数量格式化（候选批次余额可能为 number 或字符串，统一 toFixed(3)）
const fmtQty = (q: number | string | undefined | null) => {
  if (q == null || q === '') return '—'
  return Number(q).toFixed(3)
}

// 行级候选批次选项：create/update 用 candidateBatches（含余额），detail 用 batchOptions（仅 batchNo 回显）
const batchChoicesOf = (row: OutboundItem): any[] => {
  if (isDetail.value) return batchOptions.value
  return row.candidateBatches ?? []
}
const batchLabelOf = (b: any) =>
  isDetail.value ? b.batchNo : `${b.batchNo}（可用 ${fmtQty(b.quantity)}kg）`

// 所选批次的可用余额
const availableOf = (row: OutboundItem) =>
  row.candidateBatches.find((b) => b.batchId === row.batchId)?.quantity

// 出库数量是否超过所选批次可用余额（前端提示，后端行锁兜底）
const qtyExceeds = (row: OutboundItem) =>
  row.quantity != null &&
  row.batchId != null &&
  availableOf(row) != null &&
  Number(row.quantity) > Number(availableOf(row))

// 切换仓库时清空已选库位（库位依赖仓库），并重新加载所有明细的候选批次（余额随仓库变化）
const onWarehouseChange = () => {
  form.locationId = undefined
  reloadAllBatches()
}
// 切换库位时重新加载候选批次（余额随库位变化）
const onLocationChange = () => {
  reloadAllBatches()
}

// 选择产品后清空批次与数量，加载该产品的 FIFO 候选批次（默认选最久，后端按入库时间升序返回）
const onProductChange = (row: OutboundItem) => {
  row.batchId = undefined
  row.quantity = undefined
  loadRowBatches(row)
}

// 切换批次后校验数量是否超新批次余额
const onBatchChange = (row: OutboundItem) => {
  const avail = availableOf(row)
  if (row.quantity != null && avail != null && Number(row.quantity) > Number(avail)) {
    row.quantity = undefined
  }
}

/** 加载单行候选批次（productId 必填，warehouseId/locationId 可选） */
const loadRowBatches = async (row: OutboundItem) => {
  if (!row.productId) {
    row.candidateBatches = []
    row.batchId = undefined
    return
  }
  try {
    const batches = await ProductOutboundApi.getCandidateBatches({
      productId: row.productId,
      warehouseId: form.warehouseId,
      locationId: form.locationId
    })
    row.candidateBatches = batches ?? []
    // 当前选的批次仍在候选中则保留，否则默认选最久（第一个，后端按入库时间升序）
    if (!row.candidateBatches.some((b) => b.batchId === row.batchId)) {
      row.batchId = row.candidateBatches[0]?.batchId ?? undefined
    }
    // 数量超新批次可用余额则清空
    onBatchChange(row)
    if (row.candidateBatches.length === 0) {
      message.warning(`该产品当前无可出库批次，请确认仓库/库位或先做入库`)
    }
  } catch (e) {
    row.candidateBatches = []
    row.batchId = undefined
    message.error(`加载候选批次失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

/** 仓库/库位变更后，重新加载所有已选产品的候选批次 */
const reloadAllBatches = async () => {
  await Promise.all(form.items.map((row) => loadRowBatches(row)))
}

const addItem = () => {
  form.items.push({
    productId: undefined as number | undefined,
    batchId: undefined as number | undefined,
    quantity: undefined as number | undefined,
    remark: '',
    candidateBatches: []
  })
}
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

const rules: FormRules = {
  warehouseId: [{ required: true, message: '请选择出库仓库', trigger: 'change' }],
  locationId: [{ required: true, message: '请选择出库库位', trigger: 'change' }],
  outboundTime: [{ required: true, message: '请选择出库时间', trigger: 'change' }]
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update' | 'detail'
  dialogTitle.value =
    type === 'update' ? '编辑出库单' : type === 'detail' ? '查看出库单' : '新建出库单'
  form.id = undefined
  form.warehouseId = undefined
  form.locationId = undefined
  form.outboundTime = ''
  form.remark = ''
  form.items = [
    {
      productId: undefined as number | undefined,
      batchId: undefined as number | undefined,
      quantity: undefined as number | undefined,
      remark: '',
      candidateBatches: []
    }
  ]
  if ((type === 'update' || type === 'detail') && id) {
    const data: ProductOutbound = await ProductOutboundApi.getProductOutbound(id)
    form.id = data.id
    form.warehouseId = data.warehouseId
    form.locationId = data.locationId
    form.outboundTime = data.outboundTime
    form.remark = data.remark
    form.items = (data.items ?? []).map((it) => ({
      id: it.id,
      productId: it.productId,
      // 回显实际出库批次（detail 态用 batchOptions 映射 batchNo 展示）
      batchId: it.batchId,
      quantity: it.quantity != null ? Number(it.quantity) : undefined,
      remark: it.remark ?? '',
      candidateBatches: []
    }))
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 明细行校验：产品/批次必选、数量>0、出库数量≤批次可用余额
  for (let i = 0; i < form.items.length; i++) {
    const it = form.items[i]
    if (!it.productId) {
      window.alert(`明细 ${i + 1}：请选择成品SKU`)
      return
    }
    if (!it.batchId) {
      window.alert(`明细 ${i + 1}：请选择出库批次`)
      return
    }
    if (it.quantity == null || Number(it.quantity) <= 0) {
      window.alert(`明细 ${i + 1}：请输入大于 0 的出库数量`)
      return
    }
    const avail = availableOf(it)
    if (avail != null && Number(it.quantity) > Number(avail)) {
      window.alert(
        `明细 ${i + 1}：出库数量 ${fmtQty(it.quantity)}kg 超过批次可用余额 ${fmtQty(avail)}kg`
      )
      return
    }
  }
  submitting.value = true
  try {
    const data: ProductOutbound = {
      id: form.id,
      warehouseId: form.warehouseId,
      locationId: form.locationId,
      outboundTime: form.outboundTime,
      remark: form.remark,
      items: form.items.map((it) => ({
        productId: it.productId,
        batchId: it.batchId,
        quantity: it.quantity != null ? Number(it.quantity).toFixed(3) : undefined,
        remark: it.remark
      }))
    }
    if (formType.value === 'update') {
      await ProductOutboundApi.updateProductOutbound(data)
    } else {
      await ProductOutboundApi.createProductOutbound(data)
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
.outbound-form-root {
  /* PC 端字号缩放基准变量（管理端无缩放功能，默认 1，保持无裸写死规范） */
  --app-font-scale: 1;
}
.outbound-items-tip {
  margin: 0 0 12px 90px;
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
}
.outbound-items-table-wrap {
  /* 不设 overflow-x: auto —— 外层接管横向滚动会导致 el-table body-wrapper 不滚动，
     fixed="left" 的 sticky 失去滚动参考而失效（整体滚动）。让 body-wrapper 自己承担横向滚动。 */
  overflow: visible;
}
.outbound-items-table {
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

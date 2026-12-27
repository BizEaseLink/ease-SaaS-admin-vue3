<template>
  <ResizeDialog
    :title="dialogTitle"
    v-model="visible"
    :init-width="1280"
    :init-height="600"
    class="check-form-root"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" :disabled="isDetail">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="盘点仓库" prop="warehouseId">
            <el-select
              v-model="form.warehouseId"
              placeholder="请选择盘点仓库（产品库）"
              filterable
              class="!w-240px"
              :disabled="isDetail"
              @change="onWarehouseChange"
            >
              <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="盘点时间" prop="checkTime">
            <el-date-picker
              v-model="form.checkTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="选择盘点时间"
              :disabled="isDetail"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 明细：多 SKU，每行选产品+批次+库位，系统账面数自动带出，填实盘数，差异自动算 -->
      <div class="check-items-tip">
        明细可添加多个成品 SKU；选择产品后自动加载该仓库的库存余额（覆盖产品×批次×库位四维），系统账面数自动带出，填写实盘数后自动计算差异（diff=实盘−账面，正=盘盈、负=盘亏）。
      </div>
      <div class="check-items-table-wrap">
        <el-table
          :data="form.items"
          border
          size="small"
          max-height="340"
          class="check-items-table"
          :fit="false"
        >
          <el-table-column label="成品SKU" width="180" fixed="left">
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
          <el-table-column label="批次" width="170" fixed="left">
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
                  :label="batchNoOf(b.batchId)"
                  :value="b.batchId"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="库位" width="150" fixed="left">
            <template #default="{ row }">
              <el-select
                v-model="row.locationId"
                placeholder="请先选批次"
                filterable
                size="small"
                :disabled="isDetail || !row.batchId"
                @change="onLocationChange(row)"
              >
                <el-option
                  v-for="l in locationChoicesOf(row)"
                  :key="l.locationId"
                  :label="locationNameOf(l.locationId)"
                  :value="l.locationId"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="系统账面(kg)" width="110" align="right">
            <template #default="{ row }">
              <span class="system-qty">{{ fmtQty(systemQuantityOf(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="实盘数(kg)" width="160" fixed="left">
            <template #default="{ row }">
              <el-input-number
                v-model="row.actualQuantity"
                :precision="3"
                :min="0"
                :step="1"
                placeholder="实盘数"
                size="small"
                :disabled="isDetail"
                class="!w-140px"
              />
            </template>
          </el-table-column>
          <el-table-column label="差异(kg)" width="110" align="right">
            <template #default="{ row }">
              <span :class="['diff-qty', diffClassOf(row)]">{{ fmtQty(diffOf(row)) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="差异原因" min-width="130">
            <template #default="{ row }">
              <el-input v-model="row.remark" placeholder="差异原因" size="small" :disabled="isDetail" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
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
          formType === 'update' ? 'fruit:inventory-check:update' : 'fruit:inventory-check:create'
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
  InventoryCheckApi,
  type InventoryCheckItem,
  type InventoryCheck
} from '@/api/fruit/inventory-check'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { ProductApi } from '@/api/fruit/product'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { InventoryApi } from '@/api/fruit/inventory'

const emit = defineEmits(['success'])

/** 库存盘点单表单（FE-5.4，后端 BE-5.5 按契约开发，联调阶段对齐） */
const visible = ref(false)
const formRef = ref<FormInstance>()
const dialogTitle = ref('新建盘点单')
const formType = ref<'create' | 'update' | 'detail'>('create')
const submitting = ref(false)
const isDetail = computed(() => formType.value === 'detail')

const message = useMessage()

// 下拉选项
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const productOptions = ref<any[]>([])
const batchOptions = ref<any[]>([]) // 生产批次（batchId→batchNo 映射用）

// 行类型：明细行 + 余额行缓存（按产品加载该仓库所有余额行，覆盖四维）
interface CheckItem extends InventoryCheckItem {
  balanceRows: any[] // 该行产品的库存余额行（含 batchId/locationId/quantity）
}

const form = reactive({
  id: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  checkTime: '',
  remark: '',
  items: [] as CheckItem[]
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

// 库位名称映射
const locationNameOf = (id?: number) =>
  locationOptions.value.find((l) => l.id === id)?.name ?? (id ? `库位#${id}` : '无库位')
// batchId → batchNo 映射
const batchNoOf = (batchId?: number) =>
  batchOptions.value.find((b) => b.id === batchId)?.batchNo ?? (batchId ? `批次#${batchId}` : '—')

// 数量格式化（余额/实盘/差异可能为 number 或字符串，统一 toFixed(3)）
const fmtQty = (q: number | string | undefined | null) => {
  if (q == null || q === '') return '—'
  return Number(q).toFixed(3)
}

// 切换盘点仓库：清空已选明细的余额缓存（余额随仓库变化），重新加载
const onWarehouseChange = () => {
  form.items.forEach((row) => {
    row.balanceRows = []
    if (row.productId) loadRowBalance(row)
  })
}

// 选择产品后清空批次/库位/实盘数，加载该产品在盘点仓库的所有余额行
const onProductChange = (row: CheckItem) => {
  row.batchId = undefined
  row.locationId = undefined
  row.actualQuantity = undefined
  row.remark = ''
  row.balanceRows = []
  loadRowBalance(row)
}

// 切换批次后清空库位/实盘数（库位随批次收敛）
const onBatchChange = (row: CheckItem) => {
  row.locationId = undefined
  row.actualQuantity = undefined
}

// 切换库位后实盘数保留，差异随账面数自动重算
const onLocationChange = (row: CheckItem) => {
  // system_quantity 由 systemQuantityOf(row) 实时从 balanceRows 取，无需额外动作
}

/** 加载单行余额：按 productId+warehouseId 查库存余额，缓存所有行（覆盖 batch×location 四维） */
const loadRowBalance = async (row: CheckItem) => {
  if (!row.productId || !form.warehouseId) {
    row.balanceRows = []
    return
  }
  try {
    const data = await InventoryApi.getInventoryBalancePage({
      productId: row.productId,
      warehouseId: form.warehouseId,
      pageNo: 1,
      pageSize: 100
    })
    row.balanceRows = data?.list ?? []
    if (row.balanceRows.length === 0) {
      message.warning(`该产品在盘点仓库暂无库存余额记录`)
    }
  } catch (e) {
    row.balanceRows = []
    message.error(`加载库存余额失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

// 行级批次选项：detail 用全量 batchOptions（回显），create/update 用 balanceRows 的 unique batchId
const batchChoicesOf = (row: CheckItem): any[] => {
  if (isDetail.value) return batchOptions.value
  const seen = new Set<number>()
  const list: any[] = []
  for (const r of row.balanceRows ?? []) {
    if (r.batchId != null && !seen.has(r.batchId)) {
      seen.add(r.batchId)
      list.push({ batchId: r.batchId })
    }
  }
  return list
}

// 行级库位选项：选中批次后，过滤该批次的 locationId
const locationChoicesOf = (row: CheckItem): any[] => {
  if (isDetail.value) {
    // detail 态库位从全量 locationOptions 过滤（按盘点仓库）
    return form.warehouseId
      ? locationOptions.value.filter((l) => l.warehouseId === form.warehouseId)
      : locationOptions.value
  }
  if (!row.batchId) return []
  const seen = new Set<number>()
  const list: any[] = []
  for (const r of row.balanceRows ?? []) {
    if (r.batchId === row.batchId && r.locationId != null && !seen.has(r.locationId)) {
      seen.add(r.locationId)
      list.push({ locationId: r.locationId })
    }
  }
  return list
}

// 系统账面数：从 balanceRows 按 (batchId, locationId) 匹配取 quantity（detail 态从回显字段取）
const systemQuantityOf = (row: CheckItem) => {
  if (isDetail.value) return row.systemQuantity
  const r = (row.balanceRows ?? []).find(
    (b) => b.batchId === row.batchId && b.locationId === row.locationId
  )
  return r?.quantity
}

// 差异 = 实盘 − 账面（前端实时算，仅展示；后端 confirm 时独立快照计算）
const diffOf = (row: CheckItem) => {
  if (isDetail.value) return row.diffQuantity
  if (row.actualQuantity == null || systemQuantityOf(row) == null) return null
  return Number(row.actualQuantity) - Number(systemQuantityOf(row))
}

// 差异样式：正=盘盈（绿）、负=盘亏（红）、0=无差异（灰）
const diffClassOf = (row: CheckItem) => {
  const d = diffOf(row)
  if (d == null) return 'diff-none'
  if (d > 0) return 'diff-surplus'
  if (d < 0) return 'diff-loss'
  return 'diff-none'
}

const addItem = () => {
  form.items.push({
    productId: undefined as number | undefined,
    batchId: undefined as number | undefined,
    locationId: undefined as number | undefined,
    actualQuantity: undefined as number | undefined,
    remark: '',
    balanceRows: []
  })
}
const removeItem = (index: number) => {
  form.items.splice(index, 1)
}

const rules: FormRules = {
  warehouseId: [{ required: true, message: '请选择盘点仓库', trigger: 'change' }],
  checkTime: [{ required: true, message: '请选择盘点时间', trigger: 'change' }]
}

const open = async (type: string, id?: number) => {
  await loadOptions()
  formType.value = type as 'create' | 'update' | 'detail'
  dialogTitle.value =
    type === 'update' ? '编辑盘点单' : type === 'detail' ? '查看盘点单' : '新建盘点单'
  form.id = undefined
  form.warehouseId = undefined
  form.checkTime = ''
  form.remark = ''
  form.items = [
    {
      productId: undefined as number | undefined,
      batchId: undefined as number | undefined,
      locationId: undefined as number | undefined,
      actualQuantity: undefined as number | undefined,
      remark: '',
      balanceRows: []
    }
  ]
  if ((type === 'update' || type === 'detail') && id) {
    const data: InventoryCheck = await InventoryCheckApi.getInventoryCheck(id)
    form.id = data.id
    form.warehouseId = data.warehouseId
    form.checkTime = data.checkTime
    form.remark = data.remark
    form.items = (data.items ?? []).map((it) => ({
      id: it.id,
      productId: it.productId,
      batchId: it.batchId,
      locationId: it.locationId,
      // detail/update 回显：实盘数、账面快照、差异（后端 get 带出）
      actualQuantity: it.actualQuantity != null ? Number(it.actualQuantity) : undefined,
      remark: it.remark ?? '',
      systemQuantity: it.systemQuantity,
      diffQuantity: it.diffQuantity,
      balanceRows: []
    }))
  }
  visible.value = true
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  // 明细行校验：产品/批次/库位必选、实盘数>=0
  for (let i = 0; i < form.items.length; i++) {
    const it = form.items[i]
    if (!it.productId) {
      window.alert(`明细 ${i + 1}：请选择成品SKU`)
      return
    }
    if (!it.batchId) {
      window.alert(`明细 ${i + 1}：请选择批次`)
      return
    }
    if (it.locationId == null) {
      window.alert(`明细 ${i + 1}：请选择库位`)
      return
    }
    if (it.actualQuantity == null || Number(it.actualQuantity) < 0) {
      window.alert(`明细 ${i + 1}：请输入大于等于 0 的实盘数`)
      return
    }
  }
  submitting.value = true
  try {
    // 前端只传 actual_quantity + remark（+ 四维），system_quantity/diff 由后端 confirm 时快照计算
    const data: InventoryCheck = {
      id: form.id,
      warehouseId: form.warehouseId,
      checkTime: form.checkTime,
      remark: form.remark,
      items: form.items.map((it) => ({
        productId: it.productId,
        batchId: it.batchId,
        locationId: it.locationId,
        actualQuantity: it.actualQuantity != null ? Number(it.actualQuantity).toFixed(3) : undefined,
        remark: it.remark
      }))
    }
    if (formType.value === 'update') {
      await InventoryCheckApi.updateInventoryCheck(data)
    } else {
      await InventoryCheckApi.createInventoryCheck(data)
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
.check-form-root {
  /* PC 端字号缩放基准变量（管理端无缩放功能，默认 1，保持无裸写死规范） */
  --app-font-scale: 1;
}
.check-items-tip {
  margin: 0 0 12px 90px;
  color: #909399;
  font-size: calc(12px * var(--app-font-scale));
}
.check-items-table-wrap {
  /* 不设 overflow-x: auto —— 外层接管横向滚动会导致 el-table body-wrapper 不滚动，
     fixed="left" 的 sticky 失去滚动参考而失效（整体滚动）。让 body-wrapper 自己承担横向滚动。 */
  overflow: visible;
}
.check-items-table {
  margin-bottom: 8px;
  /* 固定表格宽度，容器不足时由 max-width 压缩，列宽不变 → body-wrapper 横向滚动，fixed="left" 生效 */
  width: 100%;
  max-width: 100%;
}
.system-qty {
  color: #606266;
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}
.diff-qty {
  font-size: calc(13px * var(--app-font-scale));
  font-weight: 600;
  white-space: nowrap;
}
.diff-surplus {
  color: #67c23a;
}
.diff-loss {
  color: #f56c6c;
}
.diff-none {
  color: #909399;
}
</style>

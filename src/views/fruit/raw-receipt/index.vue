<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="供应商" prop="supplierId" class="!w-240px">
        <el-select v-model="queryParams.supplierId" placeholder="请选择供应商" clearable filterable class="!w-240px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="到货日期" prop="receiptDate" class="!w-240px">
        <el-date-picker
          v-model="queryParams.receiptDate"
          value-format="YYYY-MM-DD"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <ExcelTableActions mode="both" type="RAW_RECEIPT" :filters="{ startTime: queryParams.receiptDate && queryParams.receiptDate[0], endTime: queryParams.receiptDate && queryParams.receiptDate[1], status: queryParams.status }" @success="getList" />
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:raw-receipt:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="验收单号" align="center" prop="receiptNo" />
      <el-table-column label="供应商" align="center">
        <template #default="scope">{{ supplierName(scope.row.supplierId) }}</template>
      </el-table-column>
      <el-table-column label="生产批次" align="center">
        <template #default="scope">{{ batchNo(scope.row.productionBatchId) }}</template>
      </el-table-column>
      <el-table-column label="入库仓库" align="center">
        <template #default="scope">{{ warehouseName(scope.row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="到货日期" align="center" prop="receiptDate" />
      <el-table-column label="净重(kg)" align="center" prop="totalAcceptedWeight" />
      <el-table-column label="结算金额(元)" align="center" prop="totalAmount" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="180px">
        <template #default="scope">
          <el-button
            link
            type="primary"
            @click="handlePrint(scope.row)"
            v-hasPermi="['fruit:print:query']"
          >
            打印
          </el-button>
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 'DRAFT'"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:raw-receipt:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:raw-receipt:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:raw-receipt:cancel']"
          >
            撤销确认
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <ReceiptForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { SupplierApi } from '@/api/fruit/supplier'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { RawMaterialReceiptApi, type RawMaterialReceipt } from '@/api/fruit/raw-receipt'
import ReceiptForm from './ReceiptForm.vue'

/** 原料验收单管理（FE-2.2） */
defineOptions({ name: 'RawMaterialReceipt' })

const message = useMessage()
const { t } = useI18n()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已撤销' },
]
const STATUS_TAG: Record<string, string> = { DRAFT: '', CONFIRMED: 'success', CANCELLED: 'info' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

const router = useRouter()

/** 跳转打印预览页 */
function handlePrint(row: RawMaterialReceipt) {
  router.push({
    path: '/fruit/print-center/preview',
    query: { type: 'raw-receipt', id: row.id }
  })
}

const loading = ref(true)
const list = ref<RawMaterialReceipt[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  status: undefined,
  supplierId: undefined,
  receiptDate: [],
})
const queryFormRef = ref()

// 列表名称映射（下拉选项）
const supplierOptions = ref<any[]>([])
const batchOptions = ref<any[]>([])
const warehouseOptions = ref<any[]>([])
const supplierName = (id?: number) => supplierOptions.value.find((s) => s.id === id)?.name ?? ''
const batchNo = (id?: number) => batchOptions.value.find((b) => b.id === id)?.batchNo ?? ''
const warehouseName = (id?: number) => warehouseOptions.value.find((w) => w.id === id)?.name ?? ''

const loadOptions = async () => {
  if (supplierOptions.value.length) return
  const [suppliers, batches, warehouses] = await Promise.all([
    SupplierApi.getSupplierSimpleList(),
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
    WarehouseApi.getWarehouseSimpleList(),
  ])
  supplierOptions.value = suppliers ?? []
  batchOptions.value = batches?.list ?? []
  warehouseOptions.value = warehouses ?? []
}

const getList = async () => {
  loading.value = true
  try {
    const data = await RawMaterialReceiptApi.getRawMaterialReceiptPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

const formRef = ref()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

const handleConfirm = async (row: RawMaterialReceipt) => {
  try {
    await message.confirm(`确认验收单 ${row.receiptNo}？确认后将生成原料入库流水。`)
    await RawMaterialReceiptApi.confirmRawMaterialReceipt(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch {}
}

const handleCancel = async (row: RawMaterialReceipt) => {
  try {
    await message.confirm(`撤销确认验收单 ${row.receiptNo}？将冲回入库流水（需批次余额足够）。`)
    await RawMaterialReceiptApi.cancelRawMaterialReceipt(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch {}
}

onMounted(() => {
  loadOptions()
  getList()
})
</script>

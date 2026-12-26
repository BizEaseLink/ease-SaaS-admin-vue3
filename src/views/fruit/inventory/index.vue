<template>
  <ContentWrap>
    <el-tabs v-model="activeTab">
      <!-- 余额查询 -->
      <el-tab-pane label="库存余额" name="balance">
        <el-form class="-mb-15px" :model="balanceQuery" ref="balanceFormRef" :inline="true" label-width="68px">
          <el-form-item label="产品" prop="productId" class="!w-200px">
            <el-select v-model="balanceQuery.productId" placeholder="请选择产品" clearable filterable class="!w-200px">
              <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="批次" prop="batchId" class="!w-200px">
            <el-select v-model="balanceQuery.batchId" placeholder="请选择批次" clearable filterable class="!w-200px">
              <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="仓库" prop="warehouseId" class="!w-200px">
            <el-select v-model="balanceQuery.warehouseId" placeholder="请选择仓库" clearable filterable class="!w-200px">
              <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="库位" prop="locationId" class="!w-200px">
            <el-select v-model="balanceQuery.locationId" placeholder="请选择库位" clearable filterable class="!w-200px">
              <el-option v-for="l in locationOptions" :key="l.id" :label="l.name" :value="l.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="仓库类型" prop="warehouseType" class="!w-200px">
            <el-select v-model="balanceQuery.warehouseType" placeholder="全部" clearable class="!w-200px">
              <el-option v-for="t in WAREHOUSE_TYPES" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="产品分类" prop="productCategory" class="!w-200px">
            <el-select v-model="balanceQuery.productCategory" placeholder="全部" clearable class="!w-200px">
              <el-option v-for="c in PRODUCT_CATEGORIES" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
          </el-form-item>
          <el-form-item class="!w-full">
            <el-button @click="handleBalanceQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
            <el-button @click="resetBalanceQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
          </el-form-item>
        </el-form>

        <el-table row-key="id" v-loading="balanceLoading" :data="balanceList" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="产品" align="center">
            <template #default="scope">{{ productName(scope.row.productId) }}</template>
          </el-table-column>
          <el-table-column label="批次" align="center">
            <template #default="scope">{{ batchNo(scope.row.batchId) }}</template>
          </el-table-column>
          <el-table-column label="仓库" align="center">
            <template #default="scope">{{ scope.row.warehouseName || '-' }}</template>
          </el-table-column>
          <el-table-column label="库位" align="center">
            <template #default="scope">{{ scope.row.locationName || '-' }}</template>
          </el-table-column>
          <el-table-column label="余额(kg)" align="center" prop="quantity" />
        </el-table>
        <Pagination :total="balanceTotal" v-model:page="balanceQuery.pageNo" v-model:limit="balanceQuery.pageSize" @pagination="getBalanceList" />
      </el-tab-pane>

      <!-- 流水查询 -->
      <el-tab-pane label="库存流水" name="transaction">
        <el-form class="-mb-15px" :model="transactionQuery" ref="transactionFormRef" :inline="true" label-width="68px">
          <el-form-item label="业务类型" prop="bizType" class="!w-160px">
            <el-select v-model="transactionQuery.bizType" placeholder="全部" clearable class="!w-160px">
              <el-option v-for="t in BIZ_TYPES" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item label="来源类型" prop="sourceType" class="!w-160px">
            <el-select v-model="transactionQuery.sourceType" placeholder="全部" clearable class="!w-160px">
              <el-option v-for="t in SOURCE_TYPES" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item label="事务类型" prop="transactionType" class="!w-160px">
            <el-select v-model="transactionQuery.transactionType" placeholder="全部" clearable class="!w-160px">
              <el-option v-for="t in TRANSACTION_TYPES" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="来源单据" prop="sourceId" class="!w-160px">
            <el-input v-model.number="transactionQuery.sourceId" placeholder="单据ID" clearable class="!w-160px" />
          </el-form-item>
          <el-form-item label="产品" prop="productId" class="!w-160px">
            <el-select v-model="transactionQuery.productId" placeholder="请选择" clearable filterable class="!w-160px">
              <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="批次" prop="batchId" class="!w-160px">
            <el-select v-model="transactionQuery.batchId" placeholder="请选择" clearable filterable class="!w-160px">
              <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="仓库" prop="warehouseId" class="!w-160px">
            <el-select v-model="transactionQuery.warehouseId" placeholder="请选择" clearable filterable class="!w-160px">
              <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="库位" prop="locationId" class="!w-160px">
            <el-select v-model="transactionQuery.locationId" placeholder="请选择" clearable filterable class="!w-160px">
              <el-option v-for="l in locationOptions" :key="l.id" :label="l.name" :value="l.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="时间" prop="occurredAt" class="!w-240px">
            <el-date-picker
              v-model="transactionQuery.occurredAt"
              value-format="YYYY-MM-DD HH:mm:ss"
              type="datetimerange"
              start-placeholder="开始"
              end-placeholder="结束"
              class="!w-220px"
            />
          </el-form-item>
          <el-form-item class="!w-full">
            <el-button @click="handleTransactionQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
            <el-button @click="resetTransactionQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
            <ExcelTableActions mode="both" type="INVENTORY_TRANSACTION" :filters="{ startTime: transactionQuery.occurredAt && transactionQuery.occurredAt[0], endTime: transactionQuery.occurredAt && transactionQuery.occurredAt[1] }" @success="getTransactionList" />
          </el-form-item>
        </el-form>

        <el-table row-key="id" v-loading="transactionLoading" :data="transactionList" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="流水号" align="center" prop="transactionNo" />
          <el-table-column label="业务类型" align="center" prop="bizType" />
          <el-table-column label="来源类型" align="center" prop="sourceType" />
          <el-table-column label="来源ID" align="center" prop="sourceId" />
          <el-table-column label="产品" align="center">
            <template #default="scope">{{ productName(scope.row.productId) }}</template>
          </el-table-column>
          <el-table-column label="批次" align="center">
            <template #default="scope">{{ batchNo(scope.row.batchId) }}</template>
          </el-table-column>
          <el-table-column label="仓库" align="center">
            <template #default="scope">{{ scope.row.warehouseName || '-' }}</template>
          </el-table-column>
          <el-table-column label="库位" align="center">
            <template #default="scope">{{ scope.row.locationName || '-' }}</template>
          </el-table-column>
          <el-table-column label="变动数量(kg)" align="center" prop="quantity" />
          <el-table-column label="变动后余额(kg)" align="center" prop="balanceAfter" />
          <el-table-column label="发生时间" align="center" prop="occurredAt" :formatter="dateFormatter" width="170px" />
        </el-table>
        <Pagination :total="transactionTotal" v-model:page="transactionQuery.pageNo" v-model:limit="transactionQuery.pageSize" @pagination="getTransactionList" />
      </el-tab-pane>
    </el-tabs>
  </ContentWrap>
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { ref, reactive, onMounted, watch } from 'vue'
import { InventoryApi, type InventoryBalance, type InventoryTransaction } from '@/api/fruit/inventory'
import { ProductApi } from '@/api/fruit/product'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { WarehouseLocationApi } from '@/api/fruit/warehouse-location'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { dateFormatter } from '@/utils/formatTime'

/** 原料库存查询（FE-2.3，只读查询页，不写库存） */
defineOptions({ name: 'Inventory' })

const BIZ_TYPES = ['RECEIPT', 'RECEIPT_CANCEL', 'PRODUCTION', 'ADJUST', 'TRANSFER', 'OUT']
const SOURCE_TYPES = ['RAW_MATERIAL_RECEIPT', 'PRODUCTION_RECORD', 'STOCK_ADJUSTMENT', 'STOCK_TRANSFER', 'DELIVERY_ORDER']

// 仓库类型（FRUIT_WAREHOUSE_TYPE 字典）
const WAREHOUSE_TYPES = [
  { label: '原料库', value: 'RAW' },
  { label: '产品库', value: 'PRODUCT' }
]
// 产品分类（FRUIT_PRODUCT_CATEGORY 字典）
const PRODUCT_CATEGORIES = [
  { label: '原料', value: 'RAW' },
  { label: '半成品', value: 'SEMI_FINISHED' },
  { label: '成品', value: 'FINISHED' },
  { label: '其他', value: 'OTHER' }
]
// 事务类型（BE-5.6 新增）
const TRANSACTION_TYPES = [
  { label: '入库', value: 'IN' },
  { label: '出库', value: 'OUT' },
  { label: '调入', value: 'TRANSFER_IN' },
  { label: '调出', value: 'TRANSFER_OUT' },
  { label: '调整', value: 'ADJUST' }
]

const activeTab = ref('balance')

// 四维下拉（产品/批次名称本地映射；仓库/库位名称由后端直接返回）
const productOptions = ref<any[]>([])
const batchOptions = ref<any[]>([])
const warehouseOptions = ref<any[]>([])
const locationOptions = ref<any[]>([])
const productName = (id?: number) => productOptions.value.find((p) => p.id === id)?.name ?? ''
const batchNo = (id?: number) => batchOptions.value.find((b) => b.id === id)?.batchNo ?? ''

// 余额查询
const balanceLoading = ref(false)
const balanceList = ref<InventoryBalance[]>([])
const balanceTotal = ref(0)
const balanceQuery = reactive({
  pageNo: 1,
  pageSize: 10,
  productId: undefined as number | undefined,
  batchId: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  locationId: undefined as number | undefined,
  warehouseType: undefined as string | undefined,
  productCategory: undefined as string | undefined,
})
const balanceFormRef = ref()

const getBalanceList = async () => {
  balanceLoading.value = true
  try {
    const data = await InventoryApi.getInventoryBalancePage(balanceQuery)
    balanceList.value = data.list
    balanceTotal.value = data.total
  } finally {
    balanceLoading.value = false
  }
}
const handleBalanceQuery = () => {
  balanceQuery.pageNo = 1
  getBalanceList()
}
const resetBalanceQuery = () => {
  balanceFormRef.value.resetFields()
  handleBalanceQuery()
}

// 流水查询
const transactionLoading = ref(false)
const transactionList = ref<InventoryTransaction[]>([])
const transactionTotal = ref(0)
const transactionQuery = reactive({
  pageNo: 1,
  pageSize: 10,
  bizType: undefined as string | undefined,
  sourceType: undefined as string | undefined,
  sourceId: undefined as number | undefined,
  transactionType: undefined as string | undefined,
  productId: undefined as number | undefined,
  batchId: undefined as number | undefined,
  warehouseId: undefined as number | undefined,
  locationId: undefined as number | undefined,
  occurredAt: [] as string[],
})
const transactionFormRef = ref()

const getTransactionList = async () => {
  transactionLoading.value = true
  try {
    // occurredAt 数组拆为 occurredAtStart/occurredAtEnd
    const params = { ...transactionQuery }
    if (Array.isArray(params.occurredAt) && params.occurredAt.length === 2) {
      params.occurredAtStart = params.occurredAt[0]
      params.occurredAtEnd = params.occurredAt[1]
    }
    delete params.occurredAt
    const data = await InventoryApi.getInventoryTransactionPage(params)
    transactionList.value = data.list
    transactionTotal.value = data.total
  } finally {
    transactionLoading.value = false
  }
}
const handleTransactionQuery = () => {
  transactionQuery.pageNo = 1
  getTransactionList()
}
const resetTransactionQuery = () => {
  transactionFormRef.value.resetFields()
  handleTransactionQuery()
}

// 切换 tab 时刷新对应列表：切到流水才加载流水，切到余额才加载余额，每次切换都重新拉取
watch(activeTab, (tab) => {
  if (tab === 'balance') {
    getBalanceList()
  } else if (tab === 'transaction') {
    getTransactionList()
  }
})

onMounted(async () => {
  const [products, warehouses, locations, batches] = await Promise.all([
    ProductApi.getProductSimpleList(),
    WarehouseApi.getWarehouseSimpleList(),
    WarehouseLocationApi.getWarehouseLocationSimpleList(),
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
  ])
  productOptions.value = products ?? []
  warehouseOptions.value = warehouses ?? []
  locationOptions.value = locations ?? []
  batchOptions.value = batches?.list ?? []
  getBalanceList()
})
</script>

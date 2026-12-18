<template>
  <ContentWrap>
    <!-- 搜索工作栏：多维过滤 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="发货单号" prop="deliveryNo" class="!w-220px">
        <el-input v-model="queryParams.deliveryNo" placeholder="请输入发货单号" clearable @keyup.enter="handleQuery" class="!w-220px" />
      </el-form-item>
      <el-form-item label="批次" prop="batchId" class="!w-240px">
        <el-select v-model="queryParams.batchId" placeholder="请选择批次" clearable filterable class="!w-240px">
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品" prop="productId" class="!w-240px">
        <el-select v-model="queryParams.productId" placeholder="请选择产品" clearable filterable class="!w-240px">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="calcStatus" class="!w-200px">
        <el-select v-model="queryParams.calcStatus" placeholder="请选择状态" clearable class="!w-200px">
          <el-option label="已核算" value="ESTIMATED" />
          <el-option label="待核算" value="PENDING" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="发货单号" align="center" prop="deliveryNo" />
      <el-table-column label="批次号" align="center" prop="batchNo" />
      <el-table-column label="产品编码" align="center" prop="productCode" />
      <el-table-column label="产品名称" align="center" prop="productName" />
      <el-table-column label="销售出库(kg)" align="center" prop="soldWeight" width="120" />
      <el-table-column label="单位成本" align="center" width="130">
        <template #default="scope">
          <span v-if="scope.row.unitCost !== null && scope.row.unitCost !== undefined">
            {{ formatAmount(scope.row.unitCost) }}
          </span>
          <span v-else class="text-warning">待核算</span>
        </template>
      </el-table-column>
      <el-table-column label="销售成本" align="center" width="150">
        <template #default="scope">
          <span v-if="scope.row.costAmount !== null && scope.row.costAmount !== undefined">
            {{ formatAmount(scope.row.costAmount) }}
          </span>
          <span v-else class="text-warning">待核算</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" align="center" width="100">
        <template #default="scope">
          <el-tag :type="scope.row.calcStatus === 'ESTIMATED' ? 'success' : 'warning'" size="small">
            {{ scope.row.calcStatus === 'ESTIMATED' ? '已核算' : '待核算' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="重算时间" align="center" prop="recalcTime" width="170" />
      <el-table-column label="创建时间" align="center" prop="createTime" width="170" />
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { SalesCostApi, type SalesCost, type SalesCostPageReq } from '@/api/fruit/sales-cost'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { ProductApi } from '@/api/fruit/product'
import { formatAmount } from '@/utils/formatTime'

/** 销售成本查询页（FE-7.2，BE-7.3） */
defineOptions({ name: 'SalesCost' })

const message = useMessage()
const { t } = useI18n()

const loading = ref(true)
const list = ref<SalesCost[]>([])
const total = ref(0)
const queryParams = reactive<SalesCostPageReq>({
  pageNo: 1,
  pageSize: 10,
  deliveryNo: undefined,
  batchId: undefined,
  productId: undefined,
  calcStatus: undefined,
})
const queryFormRef = ref()

// 批次下拉
const batchOptions = ref<any[]>([])
// 产品下拉
const productOptions = ref<any[]>([])

const getList = async () => {
  loading.value = true
  try {
    const data = await SalesCostApi.getSalesCostPage(queryParams)
    list.value = data.list
    total.value = data.total
  } catch {
    list.value = []
    total.value = 0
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

onMounted(() => {
  // 批次与产品下拉
  ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 200 }).then((data) => {
    batchOptions.value = data.list ?? []
  })
  ProductApi.getProductSimpleList().then((data) => {
    productOptions.value = data ?? []
  })
  getList()
})
</script>

<style scoped>
.text-warning {
  color: var(--el-color-warning);
}
</style>

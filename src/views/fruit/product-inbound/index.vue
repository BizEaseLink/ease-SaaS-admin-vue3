<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="批次" prop="batchId" class="!w-240px">
        <el-select v-model="queryParams.batchId" placeholder="请选择批次" clearable filterable class="!w-240px">
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="仓库" prop="warehouseId" class="!w-240px">
        <el-select v-model="queryParams.warehouseId" placeholder="请选择仓库" clearable filterable class="!w-240px">
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="入库时间" prop="inboundTime" class="!w-240px">
        <el-date-picker
          v-model="queryParams.inboundTime"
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
        <ExcelTableActions mode="both" type="PRODUCT_INBOUND" :filters="{ startTime: queryParams.inboundTime && queryParams.inboundTime[0] || queryParams.inboundTimeStart, endTime: queryParams.inboundTime && queryParams.inboundTime[1] || queryParams.inboundTimeEnd, status: queryParams.status }" @success="getList" />
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:product-inbound:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="入库单号" align="center" prop="inboundNo" />
      <el-table-column label="批次" align="center">
        <template #default="scope">{{ batchNo(scope.row.batchId) }}</template>
      </el-table-column>
      <el-table-column label="仓库" align="center">
        <template #default="scope">{{ warehouseName(scope.row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="入库时间" align="center" prop="inboundTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="240px">
        <template #default="scope">
          <el-button link type="primary" @click="handlePrint(scope.row)" v-hasPermi="['fruit:print:query']">
            打印
          </el-button>
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:product-inbound:query']">查看</el-button>
          <el-button
            link
            type="danger"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleDelete(scope.row)"
            v-hasPermi="['fruit:product-inbound:delete']"
          >
            删除
          </el-button>
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 'DRAFT'"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:product-inbound:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:product-inbound:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:product-inbound:cancel']"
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

  <ProductInboundForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { ProductInboundApi, type ProductInbound } from '@/api/fruit/product-inbound'
import ProductInboundForm from './ProductInboundForm.vue'
import { dateFormatter } from '@/utils/formatTime'

/** 成品入库管理（FE-5.1） */
defineOptions({ name: 'ProductInbound' })

const message = useMessage()
const { t } = useI18n()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已撤销' }
]
const STATUS_TAG: Record<string, string> = { DRAFT: '', CONFIRMED: 'success', CANCELLED: 'info' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

const router = useRouter()

/** 跳转打印预览页 */
function handlePrint(row: ProductInbound) {
  router.push({
    path: '/fruit/print-center/preview',
    query: { type: 'product-inbound', id: row.id }
  })
}

const loading = ref(true)
const list = ref<ProductInbound[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  status: undefined,
  batchId: undefined,
  warehouseId: undefined,
  inboundTime: [] as string[],
  inboundTimeStart: undefined,
  inboundTimeEnd: undefined
})
const queryFormRef = ref()

// 列表名称映射（下拉选项）
const batchOptions = ref<any[]>([])
const warehouseOptions = ref<any[]>([])
const batchNo = (id?: number) => batchOptions.value.find((b) => b.id === id)?.batchNo ?? ''
const warehouseName = (id?: number) => warehouseOptions.value.find((w) => w.id === id)?.name ?? ''

const loadOptions = async () => {
  if (batchOptions.value.length) return
  const [batches, warehouses] = await Promise.all([
    ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }),
    WarehouseApi.getWarehouseSimpleList('PRODUCT')
  ])
  batchOptions.value = batches?.list ?? []
  warehouseOptions.value = warehouses ?? []
}

const getList = async () => {
  loading.value = true
  try {
    // 将 daterange 数组拆为 inboundTimeStart/inboundTimeEnd（后端 PageReqVO 用两个独立 LocalDateTime 字段）
    // daterange value-format 为 YYYY-MM-DD，补全时间部分以对齐 LocalDateTime（后端需 @DateTimeFormat 解析）
    const params = {
      ...queryParams,
      inboundTimeStart: queryParams.inboundTime?.[0]
        ? queryParams.inboundTime[0] + ' 00:00:00'
        : undefined,
      inboundTimeEnd: queryParams.inboundTime?.[1]
        ? queryParams.inboundTime[1] + ' 23:59:59'
        : undefined
    }
    delete (params as any).inboundTime
    const data = await ProductInboundApi.getProductInboundPage(params)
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

const handleConfirm = async (row: ProductInbound) => {
  try {
    await message.confirm(`确认入库单 ${row.inboundNo}？确认后将生成成品入库流水。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await ProductInboundApi.confirmProductInbound(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleCancel = async (row: ProductInbound) => {
  // 收集撤销确认原因（后端 cancelReason 可选，收集后一并提交）
  let cancelReason: string | undefined
  let userConfirmed = false
  try {
    const { value } = await ElMessageBox.prompt(
      `撤销确认入库单 ${row.inboundNo}？将冲回入库流水（需批次余额足够）。`,
      '撤销确认',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputPlaceholder: '撤销确认原因（选填）'
      }
    )
    cancelReason = value
    userConfirmed = true
  } catch {
    // 用户取消，不报错
    return
  }
  if (!userConfirmed) return
  try {
    await ProductInboundApi.cancelProductInbound(row.id!, cancelReason)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`撤销确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleDelete = async (row: ProductInbound) => {
  try {
    await message.confirm(`确认删除入库单 ${row.inboundNo}？仅草稿可删除。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await ProductInboundApi.deleteProductInbound(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`删除失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

onMounted(() => {
  loadOptions()
  getList()
})
</script>

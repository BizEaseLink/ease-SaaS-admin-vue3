<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="员工" prop="employeeId" class="!w-240px">
        <el-select v-model="queryParams.employeeId" placeholder="请选择员工" clearable filterable class="!w-240px">
          <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="工序" prop="processTypeId" class="!w-240px">
        <el-select v-model="queryParams.processTypeId" placeholder="请选择工序" clearable filterable class="!w-240px">
          <el-option v-for="p in processTypeOptions" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="结算状态" prop="settlementStatus" class="!w-240px">
        <el-select v-model="queryParams.settlementStatus" placeholder="请选择结算状态" clearable class="!w-240px">
          <el-option v-for="s in SETTLEMENT_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <ExcelTableActions mode="both" type="LABOR_DETAIL" :filters="{ status: queryParams.settlementStatus }" @success="getList" />
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-tabs v-model="activeView" @tab-change="handleViewChange">
      <!-- 明细视图 -->
      <el-tab-pane label="计件明细" name="detail">
        <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="员工" align="center">
            <template #default="scope">{{ employeeName(scope.row.employeeId) }}</template>
          </el-table-column>
          <el-table-column label="工序" align="center">
            <template #default="scope">{{ processTypeName(scope.row.processTypeId) }}</template>
          </el-table-column>
          <el-table-column label="数量(kg)" align="center" prop="quantity" />
          <el-table-column label="单价(元/kg)" align="center" prop="unitPrice" />
          <el-table-column label="结算状态" align="center" prop="settlementStatus">
            <template #default="scope">
              <el-tag :type="SETTLEMENT_TAG[scope.row.settlementStatus]">{{ settlementLabel(scope.row.settlementStatus) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="备注" align="center" prop="remark" />
          <el-table-column label="创建时间" align="center" prop="createTime" />
          <el-table-column label="操作" align="center" min-width="100px" fixed="right">
            <template #default="scope">
              <el-button
                link
                type="primary"
                @click="handlePrint(scope.row)"
                v-hasPermi="['fruit:print:query']"
              >
                打印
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
      </el-tab-pane>

      <!-- 汇总视图（BE-4.3 summary 端点） -->
      <el-tab-pane label="汇总" name="summary">
        <el-table row-key="employeeId" v-loading="summaryLoading" :data="summaryList" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="员工" align="center">
            <template #default="scope">{{ employeeName(scope.row.employeeId) }}</template>
          </el-table-column>
          <el-table-column label="生产日期" align="center" prop="productionDate" />
          <el-table-column label="工序" align="center">
            <template #default="scope">{{ processTypeName(scope.row.processTypeId) }}</template>
          </el-table-column>
          <el-table-column label="汇总数量(kg)" align="center" prop="quantity" />
          <el-table-column label="汇总金额(元)" align="center" prop="amount" />
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </ContentWrap>
</template>

<script setup lang="ts">
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ProductionLaborDetailApi } from '@/api/fruit/production-record'
import { EmployeeApi } from '@/api/fruit/employee'
import { ProcessTypeApi } from '@/api/fruit/process-type'

/** 计件明细查询（FE-4.3，settlementStatus 标签 + summary 汇总视图） */
defineOptions({ name: 'ProductionLaborDetail' })

const message = useMessage()

const SETTLEMENT_OPTIONS = [
  { value: 'UNSETTLED', label: '未结算' },
  { value: 'SETTLED', label: '已结算' },
]
const SETTLEMENT_TAG: Record<string, string> = { UNSETTLED: 'warning', SETTLED: 'success' }
const settlementLabel = (status?: string) => SETTLEMENT_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

const router = useRouter()

/** 跳转打印预览页 */
function handlePrint(row: any) {
  router.push({
    path: '/fruit/print-center/preview',
    query: { type: 'production-labor-detail', id: row.id }
  })
}

const activeView = ref('detail')
const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  employeeId: undefined as number | undefined,
  processTypeId: undefined as number | undefined,
  settlementStatus: undefined as string | undefined,
})
const queryFormRef = ref()

const summaryLoading = ref(false)
const summaryList = ref<any[]>([])

const employeeOptions = ref<any[]>([])
const processTypeOptions = ref<any[]>([])
// 名称映射（后端 RespVO 只返回编号，前端用下拉 options 做 id→name 映射，HIGH-2）
const employeeName = (id?: number) => employeeOptions.value.find((e) => e.id === id)?.name ?? ''
const processTypeName = (id?: number) => processTypeOptions.value.find((p) => p.id === id)?.name ?? ''

const getList = async () => {
  loading.value = true
  try {
    const data = await ProductionLaborDetailApi.getProductionLaborDetailPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const getSummary = async () => {
  summaryLoading.value = true
  try {
    const data = await ProductionLaborDetailApi.getProductionLaborDetailSummary({
      employeeId: queryParams.employeeId,
      processTypeId: queryParams.processTypeId,
      settlementStatus: queryParams.settlementStatus,
    })
    summaryList.value = data ?? []
  } finally {
    summaryLoading.value = false
  }
}

const handleViewChange = () => {
  if (activeView.value === 'summary') {
    getSummary()
  } else {
    queryParams.pageNo = 1
    getList()
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  if (activeView.value === 'summary') {
    getSummary()
  } else {
    getList()
  }
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

onMounted(() => {
  EmployeeApi.getEmployeeSimpleList().then((data) => {
    employeeOptions.value = data ?? []
  })
  ProcessTypeApi.getProcessTypeSimpleList().then((data) => {
    processTypeOptions.value = data ?? []
  })
  getList()
})
</script>

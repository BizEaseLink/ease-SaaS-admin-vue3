<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="记录号" prop="recordNo" class="!w-240px">
        <el-input v-model="queryParams.recordNo" placeholder="请输入记录号" clearable @keyup.enter="handleQuery" class="!w-240px" />
      </el-form-item>
      <el-form-item label="品种" prop="fruitTypeId" class="!w-240px">
        <el-select v-model="queryParams.fruitTypeId" placeholder="请选择品种" clearable filterable class="!w-240px">
          <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="生产批次" prop="productionBatchId" class="!w-240px">
        <el-select v-model="queryParams.productionBatchId" placeholder="请选择生产批次" clearable filterable class="!w-240px">
          <el-option v-for="b in batchOptions" :key="b.id" :label="b.batchNo" :value="b.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="生产日期" prop="productionDate" class="!w-240px">
        <el-date-picker
          v-model="queryParams.productionDate"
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
        <el-button type="primary" plain @click="openForm('create')">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="记录号" align="center" prop="recordNo" />
      <el-table-column label="生产日期" align="center" prop="productionDate" />
      <el-table-column label="品种" align="center">
        <template #default="scope">{{ fruitTypeName(scope.row.fruitTypeId) }}</template>
      </el-table-column>
      <el-table-column label="生产批次" align="center">
        <template #default="scope">{{ batchNo(scope.row.productionBatchId) }}</template>
      </el-table-column>
      <el-table-column label="投入重量(kg)" align="center" prop="inputWeight" />
      <el-table-column label="员工" align="center">
        <template #default="scope">{{ employeeName(scope.row.employeeId) }}</template>
      </el-table-column>
      <el-table-column label="去皮去心计件数量" align="center" prop="peelCorePieceworkQty" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="220px">
        <template #default="scope">
          <el-button link type="primary" v-if="scope.row.status === 'DRAFT'" @click="openForm('update', scope.row.id)">
            编辑
          </el-button>
          <el-button link type="success" v-if="scope.row.status === 'DRAFT'" @click="handleConfirm(scope.row)">
            确认
          </el-button>
          <el-button link type="warning" v-if="scope.row.status === 'CONFIRMED'" @click="handleCancel(scope.row)">
            反确认
          </el-button>
          <el-button link type="danger" v-if="scope.row.status === 'DRAFT'" @click="handleDelete(scope.row.id)">
            删除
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

  <ProductionRecordForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { EmployeeApi } from '@/api/fruit/employee'
import ProductionRecordForm from './ProductionRecordForm.vue'

/** 生产记录管理（FE-3.2，UI 骨架，等后端 BE-3.2 API 就绪后填充） */
defineOptions({ name: 'ProductionRecord' })

const message = useMessage()
const { t } = useI18n()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已作废' },
]
const STATUS_TAG: Record<string, string> = { DRAFT: '', CONFIRMED: 'success', CANCELLED: 'info' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  recordNo: undefined as string | undefined,
  fruitTypeId: undefined as number | undefined,
  productionBatchId: undefined as number | undefined,
  status: undefined as string | undefined,
  productionDate: [] as string[],
})
const queryFormRef = ref()

// 下拉选项（列表名称映射 + 搜索）
const fruitTypeOptions = ref<any[]>([])
const batchOptions = ref<any[]>([])
const employeeOptions = ref<any[]>([])
const fruitTypeName = (id?: number) => fruitTypeOptions.value.find((f) => f.id === id)?.name ?? ''
const batchNo = (id?: number) => batchOptions.value.find((b) => b.id === id)?.batchNo ?? ''
const employeeName = (id?: number) => employeeOptions.value.find((e) => e.id === id)?.name ?? ''

const getList = async () => {
  // TODO: 等后端 BE-3.2 生产记录 page API 就绪后接入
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

// FE-3.2 骨架：confirm/cancel/delete 等后端 API 就绪后填充
const handleConfirm = (row: any) => {
  // TODO: 调 confirm API，确认后扣减原料库存、更新批次 last_production_date
  message.confirm(`确认生产记录 ${row.recordNo}？确认后将扣减原料库存并更新批次最后生产日。`)
}
const handleCancel = (row: any) => {
  // TODO: 调 cancel API，反确认冲回投入流水
  message.confirm(`反确认生产记录 ${row.recordNo}？将冲回投入流水。`)
}
const handleDelete = async (id: number) => {
  // TODO: 调 delete API（仅 DRAFT 可删）
  await message.delConfirm()
}

onMounted(() => {
  TypeApi.getTypeSimpleList().then((data) => {
    fruitTypeOptions.value = data ?? []
  })
  ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 100 }).then((data) => {
    batchOptions.value = data?.list ?? []
  })
  EmployeeApi.getEmployeeSimpleList().then((data) => {
    employeeOptions.value = data ?? []
  })
})
</script>

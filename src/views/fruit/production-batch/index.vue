<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="批次号" prop="batchNo" class="!w-240px">
        <el-input v-model="queryParams.batchNo" placeholder="请输入批次号" clearable @keyup.enter="handleQuery" class="!w-240px" />
      </el-form-item>
      <el-form-item label="品种" prop="fruitTypeId" class="!w-240px">
        <el-select v-model="queryParams.fruitTypeId" placeholder="请选择品种" clearable filterable class="!w-240px">
          <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option label="进行中" value="OPEN" />
          <el-option label="已关闭" value="CLOSED" />
          <el-option label="已归档" value="ARCHIVED" />
        </el-select>
      </el-form-item>
      <el-form-item label="开始日期" prop="startDate" class="!w-240px">
        <el-date-picker
          v-model="queryParams.startDate"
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
        <el-button type="primary" plain @click="openRecommend">
          <Icon icon="ep:magic" class="mr-5px" /> 推荐沿用
        </el-button>
        <el-button type="success" plain @click="openForm('create')" v-hasPermi="['fruit:production-batch:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="批次号" align="center" prop="batchNo" />
      <el-table-column label="品种" align="center">
        <template #default="scope">{{ fruitTypeName(scope.row.fruitTypeId) }}</template>
      </el-table-column>
      <el-table-column label="开始日期" align="center" prop="startDate" />
      <el-table-column label="最后生产日" align="center" prop="lastProductionDate" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="scope.row.status === 'OPEN' ? 'success' : 'info'">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="备注" align="center" prop="remark" show-overflow-tooltip />
      <el-table-column label="创建时间" align="center" prop="createTime" :formatter="dateFormatter" width="180px" />
      <el-table-column label="操作" align="center" min-width="200px">
        <template #default="scope">
          <el-button link type="primary" @click="openForm('update', scope.row.id)" v-hasPermi="['fruit:production-batch:update']">
            编辑
          </el-button>
          <el-button link type="warning" @click="openStatistic(scope.row.id)">统计</el-button>
          <el-button v-if="scope.row.status === 'OPEN'" link type="danger" @click="handleClose(scope.row.id)">关闭</el-button>
          <el-button v-if="scope.row.status === 'CLOSED'" link type="success" @click="handleReopen(scope.row.id)">重开</el-button>
          <el-button link type="danger" @click="handleDelete(scope.row.id)" v-hasPermi="['fruit:production-batch:delete']">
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

  <ProductionBatchForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ProductionBatchApi, type ProductionBatch } from '@/api/fruit/production-batch'
import { TypeApi } from '@/api/fruit/fruit-type'
import { dateFormatter } from '@/utils/formatTime'
import ProductionBatchForm from './ProductionBatchForm.vue'

/** 生产批次管理（FE-2.1） */
defineOptions({ name: 'ProductionBatch' })

const message = useMessage()
const { t } = useI18n()

// 状态中文标签映射（阶段 3 扩展：OPEN/CLOSED/ARCHIVED）
const STATUS_LABELS: Record<string, string> = { OPEN: '进行中', CLOSED: '已关闭', ARCHIVED: '已归档' }
const statusLabel = (status?: string) => STATUS_LABELS[status ?? ''] ?? status ?? ''

const loading = ref(true)
const list = ref<ProductionBatch[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  batchNo: undefined as string | undefined,
  fruitTypeId: undefined as number | undefined,
  status: undefined as string | undefined,
  startDate: [] as string[],
})
const queryFormRef = ref()

// 品种下拉（列表名称映射 + 搜索）
const fruitTypeOptions = ref<any[]>([])
const fruitTypeName = (id?: number) => fruitTypeOptions.value.find((f) => f.id === id)?.name ?? ''

const getList = async () => {
  loading.value = true
  try {
    const data = await ProductionBatchApi.getProductionBatchPage(queryParams)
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

// FE-3.1 批次管理增强（UI 骨架，等后端 BE-3.1 API 就绪后填充）
const openRecommend = () => {
  // TODO: 调 recommend API，展示推荐沿用的批次
}
const openStatistic = (id: number) => {
  // TODO: 调批次统计 API，展示累计 1/2/3 与两种损耗
}
const handleClose = (id: number) => {
  // TODO: 调 close API，提示初加工去皮损耗计算
  message.confirm('关闭批次将计算初加工去皮损耗（累计原料入库 − 累计去皮原料投入），是否继续？')
}
const handleReopen = (id: number) => {
  // TODO: 调 reopen API，填写重开原因
  message.confirm('重开批次需记录重开原因，是否继续？')
}

const handleDelete = async (id: number) => {
  try {
    await message.delConfirm()
    await ProductionBatchApi.deleteProductionBatch(id)
    message.success(t('common.delSuccess'))
    await getList()
  } catch {}
}

onMounted(() => {
  TypeApi.getTypeSimpleList().then((data) => {
    fruitTypeOptions.value = data ?? []
  })
  getList()
})
</script>

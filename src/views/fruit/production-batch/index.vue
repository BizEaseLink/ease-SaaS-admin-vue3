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
        <el-button type="primary" plain @click="openRecommend" v-hasPermi="['fruit:production-batch:query']">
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
          <el-button link type="warning" @click="openStatistic(scope.row.id)" v-hasPermi="['fruit:production-batch:query']">统计</el-button>
          <el-button v-if="scope.row.status === 'OPEN'" link type="danger" @click="handleClose(scope.row.id)" v-hasPermi="['fruit:production-batch:update']">关闭</el-button>
          <el-button v-if="scope.row.status === 'CLOSED'" link type="success" @click="handleReopen(scope.row.id)" v-hasPermi="['fruit:production-batch:update']">重开</el-button>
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

  <!-- 推荐沿用弹窗 -->
  <Dialog v-model="recommendVisible" title="推荐沿用批次" :width="720">
    <el-form :inline="true">
      <el-form-item label="品种">
        <el-select
          v-model="recommendFruitTypeId"
          placeholder="请选择品种"
          filterable
          class="!w-240px"
          @change="loadRecommend"
        >
          <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
        </el-select>
      </el-form-item>
    </el-form>
    <div v-if="recommendData">
      <el-alert
        v-if="!recommendData.recommendedBatch"
        type="info"
        title="该品种暂无符合 2 自然日推荐规则的批次"
        :closable="false"
        class="mb-15px"
      />
      <div v-else class="recommend-card mb-15px">
        <div class="recommend-batch-no">推荐批次：{{ recommendData.recommendedBatch.batchNo }}</div>
        <div class="recommend-batch-meta">
          品种：{{ fruitTypeName(recommendData.recommendedBatch.fruitTypeId) }} ｜
          开始日期：{{ recommendData.recommendedBatch.startDate }} ｜
          最后生产日：{{ recommendData.recommendedBatch.lastProductionDate || '—' }}
        </div>
        <el-button type="primary" @click="onUseBatch(recommendData.recommendedBatch!)">沿用该批次</el-button>
      </div>
      <div class="alternative-title">其他可选批次</div>
      <el-table :data="recommendData.alternativeBatches" size="small" border>
        <el-table-column label="批次号" prop="batchNo" />
        <el-table-column label="品种" align="center">
          <template #default="{ row }">{{ fruitTypeName(row.fruitTypeId) }}</template>
        </el-table-column>
        <el-table-column label="开始日期" prop="startDate" />
        <el-table-column label="最后生产日" prop="lastProductionDate" />
        <el-table-column label="操作" align="center" width="90">
          <template #default="{ row }">
            <el-button link type="primary" @click="onUseBatch(row)">选用</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </Dialog>

  <!-- 批次统计弹窗 -->
  <Dialog v-model="statisticVisible" title="批次统计" :width="640">
    <el-descriptions v-if="statisticData" :column="2" border>
      <el-descriptions-item label="批次号">{{ statisticData.batchNo }}</el-descriptions-item>
      <el-descriptions-item label="累计1 原料入库(kg)">{{ statisticData.totalInputWeight }}</el-descriptions-item>
      <el-descriptions-item label="累计2 去皮原料投入(kg)">{{ statisticData.totalPeeledInputWeight }}</el-descriptions-item>
      <el-descriptions-item label="累计3 产品(kg)">{{ statisticData.totalOutputWeight }}</el-descriptions-item>
      <el-descriptions-item label="初加工去皮损耗(kg)">{{ statisticData.peelingLoss }}</el-descriptions-item>
      <el-descriptions-item label="加工产品损耗(kg)">{{ statisticData.processingLoss }}</el-descriptions-item>
    </el-descriptions>
    <div class="statistic-tip">
      初加工去皮损耗 = 累计1 原料入库 − 累计2 去皮原料投入；加工产品损耗 = 累计2 − 累计3（阶段 5 预留）
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import {
  ProductionBatchApi,
  type ProductionBatch,
  type ProductionBatchRecommend,
  type ProductionBatchStatistics,
} from '@/api/fruit/production-batch'
import { TypeApi } from '@/api/fruit/fruit-type'
import { dateFormatter } from '@/utils/formatTime'
import { Dialog } from '@/components/Dialog'
import ProductionBatchForm from './ProductionBatchForm.vue'

/** 生产批次管理（FE-3.1，BE-3.1 批次管理增强 API 已就绪） */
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

// 推荐沿用（BE-3.1 recommend，2 自然日推荐）
const recommendVisible = ref(false)
const recommendFruitTypeId = ref<number | undefined>(undefined)
const recommendData = ref<ProductionBatchRecommend | null>(null)
const openRecommend = () => {
  recommendFruitTypeId.value = queryParams.fruitTypeId
  recommendData.value = null
  recommendVisible.value = true
}
const loadRecommend = async () => {
  if (!recommendFruitTypeId.value) {
    recommendData.value = null
    return
  }
  try {
    recommendData.value = await ProductionBatchApi.getProductionBatchRecommend(recommendFruitTypeId.value)
  } catch {
    recommendData.value = null
  }
}
const onUseBatch = (batch: ProductionBatch) => {
  message.success(`已选择批次 ${batch.batchNo}，请在验收/生产时使用该批次`)
  recommendVisible.value = false
}

// 批次统计（BE-3.1 statistics，累计量与损耗）
const statisticVisible = ref(false)
const statisticData = ref<ProductionBatchStatistics | null>(null)
const openStatistic = async (id: number) => {
  try {
    statisticData.value = await ProductionBatchApi.getProductionBatchStatistics(id)
    statisticVisible.value = true
  } catch {}
}

// 关闭批次（BE-3.1 close，后端算初加工去皮损耗，不强制余额=0）
const handleClose = async (id: number) => {
  try {
    await message.confirm('关闭批次将计算初加工去皮损耗（累计原料入库 − 累计去皮原料投入），是否继续？')
    await ProductionBatchApi.closeProductionBatch({ id })
    message.success(t('common.opSuccess'))
    await getList()
  } catch {}
}

// 重开批次（BE-3.1 reopen，需记录重开原因）
const handleReopen = async (id: number) => {
  try {
    const reason = await message.prompt('请输入重开原因（必填）', '重开批次', {
      inputValidator: (val: string) => (val && val.trim() ? true : '重开原因不能为空'),
    })
    if (!reason || !reason.trim()) return
    await ProductionBatchApi.reopenProductionBatch({ id, reopenReason: reason.trim() })
    message.success(t('common.opSuccess'))
    await getList()
  } catch {}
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

<style scoped>
.recommend-card {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  background-color: var(--el-color-primary-light-9);
}
.recommend-batch-no {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-color-primary);
  margin-bottom: 8px;
}
.recommend-batch-meta {
  font-size: 13px;
  color: #606266;
  line-height: 1.6;
  margin-bottom: 12px;
}
.alternative-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}
.statistic-tip {
  margin-top: 12px;
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}
</style>

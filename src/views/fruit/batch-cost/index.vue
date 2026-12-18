<template>
  <ContentWrap>
    <!-- 批次选择工作栏 -->
    <el-form class="-mb-15px" :inline="true" label-width="68px">
      <el-form-item label="批次" prop="batchId" class="!w-360px">
        <el-select
          v-model="selectedBatchId"
          placeholder="请选择批次"
          filterable
          clearable
          class="!w-340px"
          @change="loadDetail"
        >
          <el-option
            v-for="b in batchOptions"
            :key="b.id"
            :label="`${b.batchNo}${b.fruitTypeName ? '（' + b.fruitTypeName + '）' : ''}`"
            :value="b.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="loadDetail"><Icon icon="ep:search" class="mr-5px" /> 查询</el-button>
        <el-button
          type="primary"
          plain
          :loading="calculating"
          @click="handleCalculate"
          v-hasPermi="['fruit:batch-cost:calculate']"
        >
          <Icon icon="ep:refresh" class="mr-5px" /> 手动重算
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap v-if="detail">
    <!-- 批次信息 + 状态 -->
    <el-card shadow="never" class="mb-15px">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="font-600">批次成本明细</span>
          <el-tag :type="detail.calcStatus === 'ESTIMATED' ? 'success' : 'warning'">
            {{ detail.calcStatus === 'ESTIMATED' ? '已核算' : '待核算' }}
          </el-tag>
        </div>
      </template>
      <el-descriptions :column="4" border>
        <el-descriptions-item label="批次号">{{ detail.batchNo }}</el-descriptions-item>
        <el-descriptions-item label="品种">
          {{ detail.fruitTypeName || '—' }}
        </el-descriptions-item>
        <el-descriptions-item label="开始日期">{{ detail.startDate || '—' }}</el-descriptions-item>
        <el-descriptions-item label="最后生产日">
          {{ detail.lastProductionDate || '—' }}
        </el-descriptions-item>
      </el-descriptions>

      <!-- 待核算提示（INV-4：不伪造 0，明确告知原因） -->
      <el-alert
        v-if="detail.calcStatus === 'PENDING'"
        type="warning"
        :closable="false"
        show-icon
        title="该批次成本待核算"
        class="mt-15px"
      >
        <template #default>
          <div v-for="(reason, idx) in detail.pendingReasons" :key="idx" class="pending-reason">
            · {{ reason }}
          </div>
        </template>
      </el-alert>
    </el-card>

    <!-- 成本汇总 -->
    <el-row :gutter="16" class="mb-15px">
      <el-col v-for="card in costCards" :key="card.label" :xs="12" :sm="8" :md="4" :lg="4">
        <el-card shadow="hover" class="cost-card">
          <div class="cost-card-label">{{ card.label }}</div>
          <div class="cost-card-value" :class="{ 'is-pending': card.pending }">
            {{ card.display }}
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- SKU 分摊 -->
    <el-card shadow="never" class="mb-15px">
      <template #header>
        <span class="font-600">SKU 分摊明细</span>
      </template>
      <el-table :data="detail.skuAllocations" :stripe="true" :show-overflow-tooltip="true" v-loading="loading">
        <el-table-column label="产品编码" align="center" prop="productCode" />
        <el-table-column label="产品名称" align="center" prop="productName" />
        <el-table-column label="产出重量(kg)" align="center" prop="outputWeight" />
        <el-table-column label="分摊单位成本" align="center" width="140">
          <template #default="scope">
            <span v-if="scope.row.unitCost !== null && scope.row.unitCost !== undefined">
              {{ formatAmount(scope.row.unitCost) }}
            </span>
            <span v-else class="text-warning">待核算</span>
          </template>
        </el-table-column>
        <el-table-column label="分摊成本金额" align="center" width="150">
          <template #default="scope">
            <span v-if="scope.row.allocatedCost !== null && scope.row.allocatedCost !== undefined">
              {{ formatAmount(scope.row.allocatedCost) }}
            </span>
            <span v-else class="text-warning">待核算</span>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-if="!loading && detail.skuAllocations.length === 0"
        description="暂无 SKU 分摊数据"
        :image-size="60"
      />
    </el-card>

    <!-- 追溯来源 -->
    <el-card shadow="never">
      <template #header>
        <span class="font-600">追溯来源</span>
      </template>
      <el-table :data="detail.sources" :stripe="true" :show-overflow-tooltip="true" v-loading="loading">
        <el-table-column label="成本类型" align="center" width="110">
          <template #default="scope">
            <el-tag size="small" :type="scope.row.costType === 'RAW_MATERIAL' ? '' : 'success'">
              {{ scope.row.costType === 'RAW_MATERIAL' ? '原料成本' : '计件工资' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="来源单据" align="center" prop="sourceType" width="110">
          <template #default="scope">
            {{ scope.row.sourceType === 'RECEIPT' ? '验收单' : '计件结算' }}
          </template>
        </el-table-column>
        <el-table-column label="来源单号" align="center" prop="sourceName" />
        <el-table-column label="来源单据ID" align="center" prop="sourceId" width="110" />
        <el-table-column label="金额" align="center" width="140">
          <template #default="scope">
            {{ formatAmount(scope.row.amount) }}
          </template>
        </el-table-column>
        <el-table-column label="计算状态" align="center" width="100">
          <template #default="scope">
            <el-tag size="small" :type="scope.row.calcStatus === 'ESTIMATED' ? 'success' : 'warning'">
              {{ scope.row.calcStatus === 'ESTIMATED' ? '已核算' : '待核算' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="计算时间" align="center" prop="calcTime" width="170" />
      </el-table>
      <el-empty
        v-if="!loading && detail.sources.length === 0"
        description="暂无追溯来源数据"
        :image-size="60"
      />
    </el-card>
  </ContentWrap>

  <ContentWrap v-else>
    <el-empty description="请选择一个批次查看成本明细" />
  </ContentWrap>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { BatchCostApi, type BatchCostDetail } from '@/api/fruit/batch-cost'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { formatAmount } from '@/utils/formatTime'

/** 批次成本管理页（FE-7.1，BE-7.2） */
defineOptions({ name: 'BatchCost' })

const message = useMessage()
const { t } = useI18n()

const loading = ref(false)
const calculating = ref(false)
const selectedBatchId = ref<number | undefined>(undefined)
const detail = ref<BatchCostDetail | null>(null)

// 批次下拉选项（复用批次分页，取最近批次供选择）
const batchOptions = ref<any[]>([])

const loadBatchOptions = async () => {
  try {
    const data = await ProductionBatchApi.getProductionBatchPage({ pageNo: 1, pageSize: 200 })
    batchOptions.value = data.list ?? []
  } catch {
    batchOptions.value = []
  }
}

const loadDetail = async () => {
  if (!selectedBatchId.value) {
    detail.value = null
    return
  }
  loading.value = true
  try {
    detail.value = await BatchCostApi.getBatchCostDetail(selectedBatchId.value)
  } catch {
    detail.value = null
  } finally {
    loading.value = false
  }
}

// 手动重算（BE-7.2 calculate，写快照 + 级联重算销售成本）
const handleCalculate = async () => {
  if (!selectedBatchId.value) {
    message.warning('请先选择批次')
    return
  }
  try {
    await message.confirm('确认手动重算该批次成本？重算将刷新成本快照，并级联重算关联销售成本。')
  } catch {
    return
  }
  calculating.value = true
  try {
    await BatchCostApi.calculateBatchCost(selectedBatchId.value)
    message.success(t('common.opSuccess'))
    await loadDetail()
  } catch {
    // 后端未实现时静默失败，不阻塞
  } finally {
    calculating.value = false
  }
}

// 成本汇总卡片（INV-4：PENDING 时显示"待核算"不显示 0）
const costCards = computed(() => {
  const d = detail.value
  if (!d) return []
  const pending = d.calcStatus === 'PENDING'
  return [
    { label: '原料成本', display: d.rawMaterialCost ?? (pending ? '待核算' : '—'), pending: d.rawMaterialCost == null },
    { label: '计件工资', display: d.laborCost ?? (pending ? '待核算' : '—'), pending: d.laborCost == null },
    { label: '生产成本', display: d.productionCost ?? (pending ? '待核算' : '—'), pending: d.productionCost == null },
    { label: '总产出(kg)', display: d.totalOutputWeight ?? (pending ? '待核算' : '—'), pending: d.totalOutputWeight == null },
    { label: '单位成本', display: d.unitCost ?? (pending ? '待核算' : '—'), pending: d.unitCost == null },
  ]
})

onMounted(() => {
  loadBatchOptions()
})
</script>

<style scoped>
.cost-card {
  margin-bottom: 12px;
}
.cost-card-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
  margin-bottom: 8px;
}
.cost-card-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.cost-card-value.is-pending {
  color: var(--el-color-warning);
}
.pending-reason {
  line-height: 1.8;
  font-size: 13px;
}
.text-warning {
  color: var(--el-color-warning);
}
</style>

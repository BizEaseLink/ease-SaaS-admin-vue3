<template>
  <ContentWrap>
    <!-- 毛利汇总卡片 -->
    <el-row :gutter="16" class="mb-15px">
      <el-col v-for="card in marginCards" :key="card.label" :xs="12" :sm="6">
        <el-card shadow="hover" class="margin-card">
          <div class="margin-card-label">{{ card.label }}</div>
          <div class="margin-card-value" :class="{ 'is-pending': card.pending }">
            <template v-if="card.amount && hasAmountPermission">
              {{ card.display }}
            </template>
            <template v-else-if="card.amount && !hasAmountPermission">
              —
            </template>
            <template v-else>
              {{ card.display }}
            </template>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 毛利趋势图（后端趋势端点就绪后接入数据） -->
    <el-card shadow="never" class="mb-15px">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="font-600">估算毛利趋势</span>
          <el-tag v-if="!hasTrendData" type="info" size="small">趋势数据待后端提供</el-tag>
        </div>
      </template>
      <EChart v-if="hasTrendData" :options="trendOption" :height="320" />
      <el-empty v-else description="暂无毛利趋势数据（待后端趋势端点就绪）" :image-size="80" />
    </el-card>

    <!-- 待核算批次清单（INV-4：成本缺失，不得为 0） -->
    <el-card shadow="never">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="font-600">待核算批次清单</span>
          <el-tag type="warning" size="small">
            {{ data?.pendingBatches.length ?? 0 }} 个批次待核算
          </el-tag>
        </div>
      </template>
      <el-table
        v-if="data && data.pendingBatches.length > 0"
        :data="data.pendingBatches"
        :stripe="true"
        :show-overflow-tooltip="true"
        v-loading="loading"
      >
        <el-table-column label="批次号" align="center" prop="batchNo" />
        <el-table-column label="品种" align="center" prop="fruitTypeName">
          <template #default="scope">{{ scope.row.fruitTypeName || '—' }}</template>
        </el-table-column>
        <el-table-column label="待核算原因" align="center">
          <template #default="scope">
            <div v-for="(reason, idx) in scope.row.reasons" :key="idx" class="pending-reason">
              · {{ reason }}
            </div>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-else-if="!loading" description="暂无待核算批次，全部成本已核算" :image-size="80" />
    </el-card>
  </ContentWrap>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { EChartsOption } from 'echarts'
import { GrossMarginApi, type GrossMargin } from '@/api/fruit/gross-margin'
import { formatAmount } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import EChart from '@/components/Echart/src/Echart.vue'

/** 估算毛利看板页（FE-7.3，BE-7.4） */
defineOptions({ name: 'GrossMarginDashboard' })

const message = useMessage()
const { t } = useI18n()

const loading = ref(false)
const data = ref<GrossMargin | null>(null)

// 金额权限分离（INV-17）：无 fruit:cost:query-amount 权限时金额不显示
const hasAmountPermission = computed(() => checkPermi(['fruit:cost:query-amount']))

const loadData = async () => {
  loading.value = true
  try {
    data.value = await GrossMarginApi.getGrossMargin()
  } catch {
    data.value = null
  } finally {
    loading.value = false
  }
}

// 毛利汇总卡片（INV-4：PENDING 时显示"待核算"不显示 0）
const marginCards = computed(() => {
  const d = data.value
  if (!d) return []
  return [
    {
      label: '净销售收入',
      amount: true,
      display: d.netSalesRevenue !== null ? formatAmount(d.netSalesRevenue) : '待核算',
      pending: d.netSalesRevenue === null,
    },
    {
      label: '已销售估算成本',
      amount: true,
      display: d.soldCost !== null ? formatAmount(d.soldCost) : '待核算',
      pending: d.soldCost === null,
    },
    {
      label: '估算毛利',
      amount: true,
      display: d.grossMargin !== null ? formatAmount(d.grossMargin) : '待核算',
      pending: d.grossMargin === null,
    },
    {
      label: '估算毛利率',
      amount: true,
      display: d.grossMarginRate !== null ? d.grossMarginRate + '%' : '待核算',
      pending: d.grossMarginRate === null,
    },
  ]
})

// 趋势图：后端趋势端点就绪后接入（当前无趋势序列，展示占位）
const hasTrendData = ref(false)
const trendOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['净销售收入', '估算成本', '估算毛利'] },
  xAxis: { type: 'category', data: [] },
  yAxis: { type: 'value' },
  series: [
    { name: '净销售收入', type: 'line', data: [] },
    { name: '估算成本', type: 'line', data: [] },
    { name: '估算毛利', type: 'line', data: [] },
  ],
}))

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.margin-card {
  margin-bottom: 12px;
}
.margin-card-label {
  font-size: 13px;
  color: #909399;
  margin-bottom: 8px;
}
.margin-card-value {
  font-size: 22px;
  font-weight: 600;
  color: #303133;
}
.margin-card-value.is-pending {
  font-size: 14px;
  font-weight: 500;
  color: #e6a23c;
}
.pending-reason {
  line-height: 1.8;
  font-size: 13px;
}
</style>

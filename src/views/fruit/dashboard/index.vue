<template>
  <div class="[--dashboard-card-radius:8px]">
    <!-- 顶部：维度切换 + 刷新 -->
    <div
      class="mb-16px flex flex-wrap items-center justify-between gap-16px rounded-[var(--dashboard-card-radius)] border border-[var(--el-border-color-light)] border-solid bg-[var(--el-bg-color)] p-16px"
    >
      <div>
        <div class="text-20px font-600 leading-28px text-[var(--el-text-color-primary)]">经营总览看板</div>
        <div class="text-13px text-[var(--el-text-color-secondary)]">
          统计时间：{{ data?.statTime || '—' }} ｜ 销售额按发货日，收款按核销日（D36）
        </div>
      </div>
      <div class="flex items-center gap-8px">
        <el-radio-group v-model="dimension" @change="loadOverview">
          <el-radio-button value="day">今日</el-radio-button>
          <el-radio-button value="month">本月</el-radio-button>
        </el-radio-group>
        <el-button :loading="loading" @click="loadOverview">
          <Icon class="mr-5px" icon="ep:refresh" />刷新
        </el-button>
      </div>
    </div>

    <div v-loading="loading">
      <!-- 待核算提示（INV-4） -->
      <el-alert
        v-if="data && data.pending.batchCount > 0"
        type="warning"
        :closable="false"
        show-icon
        class="mb-15px"
        title="存在待核算批次"
      >
        <template #default>
          共 {{ data.pending.batchCount }} 个批次待核算。原因：
          <span v-for="(reason, idx) in data.pending.reasons" :key="idx" class="pending-reason">· {{ reason }}</span>
        </template>
      </el-alert>

      <!-- 核心指标卡片 -->
      <el-row :gutter="16" class="mb-15px">
        <el-col v-for="card in metricCards" :key="card.key" :xs="12" :sm="8" :md="6" :lg="3">
          <el-card shadow="hover" class="metric-card" @click="handleDrill(card.key)">
            <div class="metric-card-label">
              {{ card.label }}
              <Icon v-if="card.drillable" class="drill-icon" icon="ep:d-arrow-right" />
            </div>
            <div class="metric-card-value" :class="{ 'is-pending': card.pending }">
              <template v-if="card.amount && !hasAmountPermission">—</template>
              <template v-else>{{ card.display }}</template>
            </div>
            <div v-if="card.sub" class="metric-card-sub">{{ card.sub }}</div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 库存明细 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <span class="font-600">各 SKU 成品产量与库存</span>
        </template>
        <el-table :data="data?.inventory ?? []" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="产品编码" align="center" prop="productCode" />
          <el-table-column label="产品名称" align="center" prop="productName" />
          <el-table-column label="成品产量(kg)" align="center" prop="outputWeight" />
          <el-table-column label="库存(kg)" align="center" prop="stockWeight" />
        </el-table>
        <el-empty v-if="!loading && (!data || data.inventory.length === 0)" description="暂无库存数据" :image-size="60" />
      </el-card>

      <!-- 趋势图（后端趋势端点就绪后接入） -->
      <el-card shadow="never">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="font-600">经营趋势</span>
            <el-tag v-if="!hasTrendData" type="info" size="small">趋势数据待后端提供</el-tag>
          </div>
        </template>
        <EChart v-if="hasTrendData" :options="trendOption" :height="320" />
        <el-empty v-else description="暂无经营趋势数据（待后端趋势端点就绪）" :image-size="80" />
      </el-card>
    </div>

    <!-- 下钻弹窗 -->
    <Dialog v-model="drillVisible" :title="drillTitle" :width="900">
      <el-table v-if="drillData" :data="drillData.list" :stripe="true" :show-overflow-tooltip="true" v-loading="drillLoading">
        <el-table-column
          v-for="col in drillData.columns"
          :key="col.prop"
          :label="col.label"
          align="center"
          :prop="col.prop"
        />
      </el-table>
      <el-empty v-if="!drillLoading && (!drillData || drillData.list.length === 0)" description="暂无下钻数据" :image-size="60" />
      <template #footer>
        <el-button @click="drillVisible = false">关 闭</el-button>
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { EChartsOption } from 'echarts'
import { DashboardApi, type StatDimension, type DashboardOverview, type DashboardDrillResult } from '@/api/fruit/dashboard'
import { formatAmount } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import { Dialog } from '@/components/Dialog'
import EChart from '@/components/Echart/src/Echart.vue'

/** 经营总览看板页（FE-7.4，BE-7.5） */
defineOptions({ name: 'DashboardOverview' })

const message = useMessage()
const { t } = useI18n()

const loading = ref(false)
const dimension = ref<StatDimension>('day')
const data = ref<DashboardOverview | null>(null)

// 金额权限分离（INV-17）
const hasAmountPermission = computed(() => checkPermi(['fruit:cost:query-amount']))

const loadOverview = async () => {
  loading.value = true
  try {
    data.value = await DashboardApi.getOverview(dimension.value)
  } catch {
    data.value = null
  } finally {
    loading.value = false
  }
}

// 核心指标卡片（INV-4：PENDING 时显示"待核算"不显示 0）
const metricCards = computed(() => {
  const d = data.value
  if (!d) return []
  return [
    {
      key: 'purchase',
      label: '采购金额',
      drillable: true,
      amount: true,
      display: d.purchase.amount !== null ? formatAmount(d.purchase.amount) : '待核算',
      pending: d.purchase.amount === null,
      sub: d.purchase.weight !== null ? `重量 ${formatAmount(d.purchase.weight)} kg` : '',
    },
    {
      key: 'production',
      label: '生产投入',
      drillable: true,
      amount: false,
      display: d.production.inputWeight !== null ? `${formatAmount(d.production.inputWeight)} kg` : '待核算',
      pending: d.production.inputWeight === null,
      sub: '',
    },
    {
      key: 'sales',
      label: '销售发货',
      drillable: true,
      amount: true,
      display: d.sales.amount !== null ? formatAmount(d.sales.amount) : '待核算',
      pending: d.sales.amount === null,
      sub: '',
    },
    {
      key: 'receipt',
      label: '已收款',
      drillable: true,
      amount: true,
      display: d.receipt.receivedAmount !== null ? formatAmount(d.receipt.receivedAmount) : '待核算',
      pending: d.receipt.receivedAmount === null,
      sub: d.receipt.pendingAmount !== null ? `待收 ${formatAmount(d.receipt.pendingAmount)}` : '',
    },
    {
      key: 'afterSale',
      label: '售后(索赔+折让)',
      drillable: true,
      amount: true,
      display:
        d.afterSale.claimAmount !== null || d.afterSale.discountAmount !== null
          ? formatAmount(
              (Number(d.afterSale.claimAmount ?? 0) + Number(d.afterSale.discountAmount ?? 0)).toString()
            )
          : '待核算',
      pending: d.afterSale.claimAmount === null && d.afterSale.discountAmount === null,
      sub: '',
    },
    {
      key: 'labor',
      label: '计件工资',
      drillable: true,
      amount: true,
      display: d.labor.amount !== null ? formatAmount(d.labor.amount) : '待核算',
      pending: d.labor.amount === null,
      sub: '',
    },
    {
      key: 'margin',
      label: '估算毛利',
      drillable: true,
      amount: true,
      display: d.margin.grossMargin !== null ? formatAmount(d.margin.grossMargin) : '待核算',
      pending: d.margin.grossMargin === null,
      sub: d.margin.grossMarginRate !== null ? `利率 ${d.margin.grossMarginRate}%` : '',
    },
    {
      key: 'soldCost',
      label: '已销售成本',
      drillable: true,
      amount: true,
      display: d.margin.soldCost !== null ? formatAmount(d.margin.soldCost) : '待核算',
      pending: d.margin.soldCost === null,
      sub: '',
    },
  ]
})

// 趋势图占位（后端趋势端点就绪后接入）
const hasTrendData = ref(false)
const trendOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['采购', '销售', '收款', '毛利'] },
  xAxis: { type: 'category', data: [] },
  yAxis: { type: 'value' },
  series: [
    { name: '采购', type: 'line', data: [] },
    { name: '销售', type: 'line', data: [] },
    { name: '收款', type: 'line', data: [] },
    { name: '毛利', type: 'line', data: [] },
  ],
}))

// 下钻
const drillVisible = ref(false)
const drillLoading = ref(false)
const drillData = ref<DashboardDrillResult | null>(null)
const drillTitle = ref('')

const METRIC_LABELS: Record<string, string> = {
  purchase: '采购下钻',
  production: '生产投入下钻',
  sales: '销售发货下钻',
  receipt: '收款下钻',
  afterSale: '售后下钻',
  labor: '计件工资下钻',
  margin: '毛利下钻',
  soldCost: '销售成本下钻',
}

const handleDrill = async (metric: string) => {
  drillTitle.value = METRIT_LABELS[metric] || '下钻查询'
  drillVisible.value = true
  drillLoading.value = true
  drillData.value = null
  try {
    drillData.value = await DashboardApi.getDrill({ metric, dimension: dimension.value })
  } catch {
    message.warning('下钻数据加载失败，请稍后重试')
  } finally {
    drillLoading.value = false
  }
}

onMounted(() => {
  loadOverview()
})
</script>

<style scoped>
.metric-card {
  margin-bottom: 12px;
  cursor: pointer;
}
.metric-card-label {
  font-size: 13px;
  color: #909399;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.drill-icon {
  font-size: 12px;
  color: #c0c4cc;
}
.metric-card-value {
  font-size: 20px;
  font-weight: 600;
  color: #303133;
}
.metric-card-value.is-pending {
  font-size: 14px;
  font-weight: 500;
  color: #e6a23c;
}
.metric-card-sub {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
.pending-reason {
  margin-left: 4px;
}
</style>

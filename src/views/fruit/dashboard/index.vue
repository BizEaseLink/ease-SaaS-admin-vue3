<template>
  <div class="[--dashboard-card-radius:8px]">
    <!-- 顶部：维度切换 + 刷新 -->
    <div
      class="mb-16px flex flex-wrap items-center justify-between gap-16px rounded-[var(--dashboard-card-radius)] border border-[var(--el-border-color-light)] border-solid bg-[var(--el-bg-color)] p-16px"
    >
      <div>
        <div class="text-20px font-600 leading-28px text-[var(--el-text-color-primary)]">经营总览看板</div>
        <div class="text-13px text-[var(--el-text-color-secondary)]">
          统计维度：{{ dimension === 'day' ? '今日' : '本月' }} ｜ 销售额按发货日，收款按核销日（D36）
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
        v-if="data && data.pendingBatchCount > 0"
        type="warning"
        :closable="false"
        show-icon
        class="mb-15px"
        title="存在待核算批次"
      >
        <template #default>
          共 {{ data.pendingBatchCount }} 个批次待核算。原因：
          <span v-for="(reason, idx) in data.pendingReasons" :key="idx" class="pending-reason">· {{ reason }}</span>
        </template>
      </el-alert>

      <!-- 指标卡分组 -->
      <div v-for="group in metricGroups" :key="group.title" class="metric-group mb-15px">
        <div class="metric-group-title">{{ group.title }}</div>
        <el-row :gutter="16">
          <el-col v-for="card in group.cards" :key="card.key" :xs="12" :sm="8" :md="6" :lg="3">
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
      </div>

      <!-- 分类图表区 -->
      <!-- 图1 收入与收款对比 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <span class="font-600">收入与收款对比</span>
        </template>
        <Echart :options="revenueChartOption" :height="300" />
      </el-card>

      <!-- 图2 成本对比 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <span class="font-600">成本对比</span>
        </template>
        <Echart :options="costChartOption" :height="300" />
      </el-card>

      <!-- 图3 毛利构成（整体口径） -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="font-600">毛利构成</span>
            <el-tag type="info" size="small">整体口径</el-tag>
          </div>
        </template>
        <Echart :options="marginChartOption" :height="300" />
      </el-card>

      <!-- 图4 库存产量对比 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <span class="font-600">库存产量对比</span>
        </template>
        <Echart :options="inventoryChartOption" :height="300" />
      </el-card>

      <!-- 经营趋势（后端趋势端点就绪后接入） -->
      <el-card shadow="never">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="font-600">经营趋势</span>
            <el-tag type="info" size="small">趋势数据待后端提供</el-tag>
          </div>
        </template>
        <el-empty description="暂无经营趋势数据（待后端趋势端点就绪）" :image-size="80" />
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
import Echart from '@/components/Echart/src/Echart.vue'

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

// 指标卡分组（INV-4：PENDING 时显示"待核算"不显示 0；待核算不缩字号，仅颜色切 warning）
// 后端扁平结构：按 dimension 取 day/month 指标组，毛利块取 d.grossMargin（整体口径）
interface MetricCard {
  key: string
  label: string
  drillable: boolean
  amount: boolean
  display: string
  pending: boolean
  sub: string
}

const metricGroups = computed<{ title: string; cards: MetricCard[] }[]>(() => {
  const d = data.value
  if (!d) return []
  const m = dimension.value === 'month' ? d.month : d.day
  const gm = d.grossMargin
  if (!m) return []
  const gmVal = (v: string | null | undefined) => v !== null && v !== undefined
  return [
    {
      title: '经营收入',
      cards: [
        {
          key: 'sales',
          label: '销售发货',
          drillable: true,
          amount: true,
          display: m.salesAmount !== null ? formatAmount(m.salesAmount) : '待核算',
          pending: m.salesAmount === null,
          sub: '',
        },
        {
          key: 'receipt',
          label: '已收款',
          drillable: true,
          amount: true,
          display: m.receivedAmount !== null ? formatAmount(m.receivedAmount) : '待核算',
          pending: m.receivedAmount === null,
          sub: '',
        },
        {
          key: 'receiptPending',
          label: '待收款',
          drillable: true,
          amount: true,
          display: m.pendingReceiveAmount !== null ? formatAmount(m.pendingReceiveAmount) : '待核算',
          pending: m.pendingReceiveAmount === null,
          sub: '',
        },
      ],
    },
    {
      title: '成本',
      cards: [
        {
          key: 'purchase',
          label: '采购金额',
          drillable: true,
          amount: true,
          display: m.purchaseAmount !== null ? formatAmount(m.purchaseAmount) : '待核算',
          pending: m.purchaseAmount === null,
          sub: m.purchaseWeight !== null ? `重量 ${formatAmount(m.purchaseWeight)} kg` : '',
        },
        {
          key: 'labor',
          label: '计件工资',
          drillable: true,
          amount: true,
          display: m.laborAmount !== null ? formatAmount(m.laborAmount) : '待核算',
          pending: m.laborAmount === null,
          sub: '',
        },
        {
          key: 'soldCost',
          label: '已销售成本',
          drillable: true,
          amount: true,
          display: gmVal(gm?.estimatedCostAmount) ? formatAmount(gm!.estimatedCostAmount!) : '待核算',
          pending: !gmVal(gm?.estimatedCostAmount),
          sub: '',
        },
      ],
    },
    {
      title: '生产',
      cards: [
        {
          key: 'production',
          label: '生产投入',
          drillable: true,
          amount: false,
          display: m.productionInputWeight !== null ? `${formatAmount(m.productionInputWeight)} kg` : '待核算',
          pending: m.productionInputWeight === null,
          sub: '',
        },
      ],
    },
    {
      title: '毛利',
      cards: [
        {
          key: 'margin',
          label: '估算毛利',
          drillable: true,
          amount: true,
          display: gmVal(gm?.grossMargin) ? formatAmount(gm!.grossMargin!) : '待核算',
          pending: !gmVal(gm?.grossMargin),
          sub: gmVal(gm?.grossMarginRate) ? `利率 ${gm!.grossMarginRate!}%` : '',
        },
      ],
    },
  ]
})

// 图表工具：null 留空不画 0（INV-4）；tooltip 显示数值+单位
const toNum = (val: string | null | undefined) => (val === null || val === undefined ? null : Number(val))

const tooltipFormatter = (unit: string) => (params: any) => {
  const arr = Array.isArray(params) ? params : [params]
  return arr.map((p) => `${p.seriesName}：${p.value ?? '—'} ${unit}`).join('<br/>')
}

// 图1 收入与收款对比（grouped bar，今日/本月）
const revenueChartOption = computed<EChartsOption>(() => {
  const d = data.value
  const day = d?.day
  const month = d?.month
  return {
    tooltip: { trigger: 'axis', formatter: tooltipFormatter('元') },
    legend: { top: 0, data: ['今日', '本月'] },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: ['销售发货', '已收款', '待收款'] },
    yAxis: { type: 'value' },
    series: [
      { name: '今日', type: 'bar', data: [toNum(day?.salesAmount), toNum(day?.receivedAmount), toNum(day?.pendingReceiveAmount)] },
      { name: '本月', type: 'bar', data: [toNum(month?.salesAmount), toNum(month?.receivedAmount), toNum(month?.pendingReceiveAmount)] },
    ],
  }
})

// 图2 成本对比（grouped bar，今日/本月；已销售成本无日/月拆分不入图）
const costChartOption = computed<EChartsOption>(() => {
  const d = data.value
  const day = d?.day
  const month = d?.month
  return {
    tooltip: { trigger: 'axis', formatter: tooltipFormatter('元') },
    legend: { top: 0, data: ['今日', '本月'] },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: ['采购金额', '计件工资'] },
    yAxis: { type: 'value' },
    series: [
      { name: '今日', type: 'bar', data: [toNum(day?.purchaseAmount), toNum(day?.laborAmount)] },
      { name: '本月', type: 'bar', data: [toNum(month?.purchaseAmount), toNum(month?.laborAmount)] },
    ],
  }
})

// 图3 毛利构成（bar，整体口径，仅画一份）
const marginChartOption = computed<EChartsOption>(() => {
  const gm = data.value?.grossMargin
  return {
    tooltip: { trigger: 'axis', formatter: tooltipFormatter('元') },
    grid: { left: 50, right: 20, top: 30, bottom: 30 },
    xAxis: { type: 'category', data: ['净销售收入', '已销售成本', '估算毛利'] },
    yAxis: { type: 'value' },
    series: [
      { name: '金额', type: 'bar', data: [toNum(gm?.netSalesAmount), toNum(gm?.estimatedCostAmount), toNum(gm?.grossMargin)] },
    ],
  }
})

// 图4 库存产量对比（grouped bar，X轴=各 SKU 产品名）
const inventoryChartOption = computed<EChartsOption>(() => {
  const list = data.value?.inventory ?? []
  return {
    tooltip: { trigger: 'axis', formatter: tooltipFormatter('kg') },
    legend: { top: 0, data: ['成品产量', '库存'] },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: list.map((i) => i.productName) },
    yAxis: { type: 'value' },
    series: [
      { name: '成品产量', type: 'bar', data: list.map((i) => toNum(i.outputWeight)) },
      { name: '库存', type: 'bar', data: list.map((i) => toNum(i.stockWeight)) },
    ],
  }
})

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
  receiptPending: '待收款下钻',
  labor: '计件工资下钻',
  margin: '毛利下钻',
  soldCost: '销售成本下钻',
}

const handleDrill = async (metric: string) => {
  drillTitle.value = METRIC_LABELS[metric] || '下钻查询'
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
.metric-group {
  padding: 0 4px;
}
.metric-group-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  margin-bottom: 12px;
}
.metric-card {
  margin-bottom: 12px;
  cursor: pointer;
  min-height: 110px;
}
.metric-card-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.drill-icon {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}
.metric-card-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.metric-card-value.is-pending {
  color: var(--el-color-warning);
}
.metric-card-sub {
  font-size: 12px;
  color: var(--el-text-color-regular);
  margin-top: 4px;
}
.pending-reason {
  margin-left: 4px;
}
</style>

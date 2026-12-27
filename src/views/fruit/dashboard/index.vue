<template>
  <div>
    <!-- 顶部工具栏：日/月/年 + 时间选择器 + 数据更新时间 -->
    <div class="mb-16px flex flex-wrap items-center justify-between gap-16px rounded-[8px] border border-[var(--el-border-color-light)] border-solid bg-[var(--el-bg-color)] p-16px">
      <div>
        <div class="text-20px font-600 leading-28px text-[var(--el-text-color-primary)]">{{ scopeTitle }}</div>
        <div class="text-13px text-[var(--el-text-color-secondary)]">
          统计维度：{{ dimLabel }} ｜ {{ dimStatDesc }} ｜ {{ scopeDesc }}
        </div>
      </div>
      <div class="flex items-center gap-8px">
        <el-radio-group v-model="dimension" @change="onDimensionChange">
          <el-radio-button value="day">日</el-radio-button>
          <el-radio-button value="month">月</el-radio-button>
          <el-radio-button value="year">年</el-radio-button>
        </el-radio-group>
        <el-tooltip content="时间选择暂不生效（后端未支持自定义时段参数），当前按日/月默认统计" placement="top">
          <el-date-picker
            v-model="statDate"
            :type="dateType"
            :placeholder="datePlaceholder"
            value-format="YYYY-MM-DD"
            class="!w-150px"
            @change="onStatDateChange"
          />
        </el-tooltip>
        <el-button :loading="loading" @click="handleRefresh">
          <Icon class="mr-5px" icon="ep:refresh" />刷新
        </el-button>
        <span v-if="data?.statTime" class="text-12px text-[var(--el-text-color-secondary)]">
          数据更新：{{ data.statTime }}
        </span>
      </div>
    </div>

    <div v-loading="loading">
      <!-- 6 张核心指标卡（3×2，仅老板/管理员） -->
      <el-row v-if="dashboardScope === 'all' || dashboardScope === 'sales'" :gutter="16" class="mb-15px">
        <el-col v-for="card in coreCards" :key="card.key" :xs="12" :sm="8">
          <el-card shadow="hover" class="core-card" @click="handleDrill(card.key)">
            <div class="metric-card-label">
              {{ card.label }}
              <Icon v-if="card.drillable" class="drill-icon" icon="ep:d-arrow-right" />
            </div>
            <div class="metric-card-value" :class="{ 'is-pending': card.pending }">
              <template v-if="card.amount && !canShowAmount(card)">—</template>
              <template v-else>{{ card.display }}</template>
            </div>
            <div class="metric-card-sub">{{ card.sub }}</div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 仓管专属指标卡（仅仓库数据） -->
      <el-row v-else-if="dashboardScope === 'warehouse'" :gutter="16" class="mb-15px">
        <el-col v-for="card in warehouseCards" :key="card.key" :xs="12" :sm="6">
          <el-card shadow="hover" class="core-card">
            <div class="metric-card-label">{{ card.label }}</div>
            <div class="metric-card-value">{{ card.value }}</div>
            <div class="metric-card-sub">{{ card.sub }}</div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 生产专属指标卡（仅生产数据） -->
      <el-row v-else-if="dashboardScope === 'production'" :gutter="16" class="mb-15px">
        <el-col v-for="card in productionCards" :key="card.key" :xs="12" :sm="6">
          <el-card shadow="hover" class="core-card">
            <div class="metric-card-label">{{ card.label }}</div>
            <div class="metric-card-value" :class="{ 'is-pending': card.pending }">{{ card.value }}</div>
            <div class="metric-card-sub">{{ card.sub }}</div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 销售区：仅老板/管理员 -->
      <el-row v-if="dashboardScope === 'all' || dashboardScope === 'sales'" :gutter="16" class="mb-15px">
        <el-col :xs="24" :lg="16">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="font-600">订单金额与发货金额趋势</span>
                <el-tag type="info" size="small">趋势数据待后端提供</el-tag>
              </div>
            </template>
            <el-empty description="暂无经营趋势数据（待后端趋势端点就绪）" :image-size="80" />
          </el-card>
        </el-col>
        <el-col :xs="24" :lg="8">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="font-600">经营排名</span>
                <el-radio-group v-model="rankType" size="small" @change="loadRank">
                  <el-radio-button value="CUSTOMER">客户</el-radio-button>
                  <el-radio-button value="PRODUCT">产品</el-radio-button>
                  <el-radio-button value="SUPPLIER">供应商</el-radio-button>
                </el-radio-group>
              </div>
            </template>
            <div v-if="rankList.length" class="summary-list">
              <div v-for="item in rankList" :key="item.rank" class="summary-item">
                <span class="summary-label">{{ item.rank }}. {{ item.targetName }}</span>
                <span class="summary-value">{{ canShowAmount() ? formatAmount(item.amount) : '—' }}</span>
              </div>
            </div>
            <el-empty v-else description="暂无排名数据" :image-size="80" />
          </el-card>
        </el-col>
      </el-row>

      <!-- 生产区：老板/管理员 + 生产 -->
      <el-row v-if="dashboardScope === 'all' || dashboardScope === 'production'" :gutter="16" class="mb-15px">
        <el-col :xs="24" :lg="16">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="font-600">投入与入库趋势</span>
                <el-tag type="info" size="small">趋势数据待后端提供</el-tag>
              </div>
            </template>
            <el-empty description="暂无生产趋势数据（待后端趋势端点就绪）" :image-size="80" />
          </el-card>
        </el-col>
        <el-col :xs="24" :lg="8">
          <el-card shadow="never" class="chart-card">
            <template #header><span class="font-600">生产摘要</span></template>
            <div v-if="prodSummary.length" class="summary-list">
              <div v-for="item in prodSummary" :key="item.label" class="summary-item">
                <span class="summary-label">{{ item.label }}</span>
                <span class="summary-value" :class="{ 'is-pending': item.pending }">{{ item.value }}</span>
              </div>
            </div>
            <el-empty v-else description="暂无生产摘要数据" :image-size="80" />
          </el-card>
        </el-col>
      </el-row>

      <!-- 采购与库存区：采购趋势仅老板/管理员；库存结构老板/管理员 + 仓管 -->
      <el-row :gutter="16" class="mb-15px">
        <el-col v-if="dashboardScope === 'all'" :xs="24" :lg="12">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="font-600">采购趋势</span>
                <el-tag type="info" size="small">{{ trendLabel('PURCHASE') }}</el-tag>
              </div>
            </template>
            <Echart :options="purchaseTrendOption" :height="300" />
          </el-card>
        </el-col>
        <el-col :xs="24" :lg="dashboardScope === 'warehouse' ? 24 : 12">
          <el-card shadow="never" class="chart-card">
            <template #header><span class="font-600">库存结构</span></template>
            <Echart :options="inventoryChartOption" :height="300" />
          </el-card>
        </el-col>
      </el-row>

      <!-- 收款与应收趋势：老板/管理员 + 销售；毛利构成仅老板/管理员 -->
      <el-row v-if="dashboardScope === 'all' || dashboardScope === 'sales'" :gutter="16" class="mb-15px">
        <el-col :xs="24" :lg="dashboardScope === 'sales' ? 24 : 12">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="font-600">收款与应收趋势</span>
                <el-tag type="info" size="small">{{ trendLabel('RECEIPT') }}</el-tag>
              </div>
            </template>
            <Echart :options="receiptTrendOption" :height="300" />
          </el-card>
        </el-col>
        <el-col v-if="dashboardScope === 'all'" :xs="24" :lg="12">
          <el-card shadow="never" class="chart-card">
            <template #header><span class="font-600">净收入、成本与毛利构成</span></template>
            <Echart :options="marginChartOption" :height="300" />
          </el-card>
        </el-col>
      </el-row>

      <!-- 经营预警区：全宽 -->
      <el-card shadow="never">
        <template #header><span class="font-600">经营预警</span></template>
        <div v-if="(dashboardScope === 'all' || dashboardScope === 'production') && data && data.pendingBatchCount > 0" class="mb-15px">
          <div class="warn-title">
            <Icon icon="ep:warning" /> 待核算批次
            <el-tag type="warning" size="small">{{ data.pendingBatchCount }} 个</el-tag>
          </div>
          <div class="text-13px text-[var(--el-text-color-regular)]">
            原因：<span v-for="(reason, idx) in (data.pendingReasons ?? [])" :key="idx" class="pending-reason">· {{ reason }}</span>
          </div>
        </div>
        <div v-if="(dashboardScope === 'all' || dashboardScope === 'warehouse') && data && data.lowStock && data.lowStock.length" class="mb-15px">
          <div class="warn-title">
            <Icon icon="ep:warning" /> 低库存预警
            <el-tag type="danger" size="small">{{ data.lowStock.length }} 项</el-tag>
          </div>
          <div class="summary-list">
            <div v-for="item in data.lowStock" :key="item.productId" class="summary-item">
              <span class="summary-label">
                {{ item.productName }}（库存 {{ formatAmount(item.stockWeight) }} / 阈值 {{ formatAmount(item.safeStock) }} kg）
              </span>
              <span class="summary-value is-pending">缺口 {{ formatAmount(item.shortage) }} kg</span>
            </div>
          </div>
        </div>
        <div v-if="dashboardScope === 'all'" class="warn-grid">
          <div v-for="w in warnPlaceholders" :key="w.key" class="warn-item">
            <div class="warn-label"><Icon :icon="w.icon" /> {{ w.label }}</div>
            <div class="text-13px text-[var(--el-text-color-placeholder)]">待后端端点就绪</div>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 下钻弹窗（后端返回扁平数组，使用固定列定义） -->
    <Dialog v-model="drillVisible" :title="drillTitle" :width="900">
      <el-table v-if="drillData && drillData.length > 0" :data="drillData" :stripe="true" :show-overflow-tooltip="true" v-loading="drillLoading">
        <el-table-column
          v-for="col in drillColumns"
          :key="col.prop"
          :label="col.label"
          align="center"
          :prop="col.prop"
        >
          <template #default="{ row }">
            <span v-if="col.pending && row[col.prop] === null" class="is-pending-cell">待核算</span>
            <template v-else>{{ row[col.prop] ?? '—' }}</template>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!drillLoading && (!drillData || drillData.length === 0)" description="暂无下钻数据" :image-size="60" />
      <template #footer>
        <el-button @click="drillVisible = false">关 闭</el-button>
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useUserStore } from '@/store/modules/user'
import type { EChartsOption } from 'echarts'
import { DashboardApi, type StatDimension, type DashboardOverview, type DashboardDrillResult, type StatTrendMetric, type DashboardTrendBucket, type DashboardRankType, type DashboardRankItem } from '@/api/fruit/dashboard'
import { formatAmount } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import { Dialog } from '@/components/Dialog'
import Echart from '@/components/Echart/src/Echart.vue'

/** 经营总览首页（FE-驾驶舱阶段A） */
defineOptions({ name: 'CockpitOverview' })

const message = useMessage()
const userStore = useUserStore()

/** 首页视图按角色区分：老板/管理员看全部，仓管只看仓库，生产只看生产 */
type DashboardScope = 'all' | 'warehouse' | 'production' | 'sales'
const dashboardScope = computed<DashboardScope>(() => {
  const roles = userStore.getRoles || []
  if (roles.some((r) => ['super_admin', 'fruit_boss', 'fruit_admin'].includes(r))) return 'all'
  if (roles.includes('fruit_warehouse')) return 'warehouse'
  if (roles.includes('fruit_production')) return 'production'
  if (roles.includes('fruit_sales')) return 'sales'
  return 'all'
})
const scopeTitle = computed(() => ({
  all: '经营总览',
  warehouse: '仓库总览',
  production: '生产总览',
  sales: '销售总览'
}[dashboardScope.value]))
const scopeDesc = computed(() => ({
  all: '全部经营数据',
  warehouse: '仅仓库库存与预警',
  production: '仅生产投入与批次',
  sales: '仅销售订单、发货与收款'
}[dashboardScope.value]))
const defaultDimension = (): StatDimension | 'year' => (dashboardScope.value === 'all' ? 'year' : 'month')

const loading = ref(false)
const dimension = ref<StatDimension | 'year'>(defaultDimension())
/** 按维度生成默认时间值（value-format=YYYY-MM-DD，month/year 模式填首日以兼容选择器显示） */
const defaultDateFor = (dim: StatDimension | 'year'): string => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  if (dim === 'day') return `${y}-${m}-${day}`
  if (dim === 'month') return `${y}-${m}-01`
  return `${y}-01-01`
}
const statDate = ref<string>(defaultDateFor('year'))
const userTouched = ref(false)
const data = ref<DashboardOverview | null>(null)

// 金额权限分离（INV-17）
const hasAmountPermission = computed(() => checkPermi(['fruit:cost:query-amount']))
const hasSalesAmountPermission = computed(() =>
  checkPermi(['fruit:sales-delivery:query-amount', 'fruit:accounts-receivable:query-amount'])
)
const canShowAmount = (card?: { key?: string; amount?: boolean }) =>
  dashboardScope.value === 'sales' ? hasSalesAmountPermission.value : hasAmountPermission.value

const dimLabel = computed(() => (dimension.value === 'day' ? '日' : dimension.value === 'month' ? '月' : '年'))
const dimStatDesc = computed(() => (dimension.value === 'day' ? '当日发货/核销口径' : dimension.value === 'month' ? '本月发货/核销口径' : '全年发货/核销口径'))
const dateType = computed(() => (dimension.value === 'day' ? 'date' : dimension.value === 'month' ? 'month' : 'year'))
const datePlaceholder = computed(() => (dimension.value === 'day' ? '选择日期' : dimension.value === 'month' ? '选择月份' : '选择年份'))

const loadOverview = async () => {
  // 年维度与 trend/rank 本轮不接（第二块），整体占位
  if (dimension.value === 'year') {
    data.value = null
    loading.value = false
    purchaseTrend.value = []
    receiptTrend.value = []
    return
  }
  loading.value = true
  try {
    data.value = await DashboardApi.getOverview(dimension.value as StatDimension)
  } catch {
    data.value = null
  } finally {
    loading.value = false
  }
}

// trend 趋势数据（采购 + 收款应收），仅 day/month 维度后端支持
const purchaseTrend = ref<DashboardTrendBucket[]>([])
const receiptTrend = ref<DashboardTrendBucket[]>([])

const loadTrend = async () => {
  if (dimension.value === 'year') return
  const dim = dimension.value as StatDimension
  const [purchase, receipt] = await Promise.all([
    DashboardApi.getTrend({ metric: 'PURCHASE', dimension: dim }).catch(() => ({ list: [] as DashboardTrendBucket[] })),
    DashboardApi.getTrend({ metric: 'RECEIPT', dimension: dim }).catch(() => ({ list: [] as DashboardTrendBucket[] })),
  ])
  purchaseTrend.value = purchase?.list ?? []
  receiptTrend.value = receipt?.list ?? []
}

// 经营排名（BE-8.10/D43 真实数据，rank 端点仅支持 day/month）
const rankType = ref<DashboardRankType>('CUSTOMER')
const rankList = ref<DashboardRankItem[]>([])
const loadRank = async () => {
  if (dimension.value === 'year') {
    rankList.value = []
    return
  }
  const result = await DashboardApi.getRank({
    type: rankType.value,
    dimension: dimension.value as StatDimension
  }).catch(() => ({ type: rankType.value, list: [] as DashboardRankItem[] }))
  rankList.value = result?.list ?? []
}

const loadAll = () => {
  loadOverview()
  if (dashboardScope.value === 'all' || dashboardScope.value === 'sales') {
    loadTrend()
    loadRank()
  } else {
    purchaseTrend.value = []
    receiptTrend.value = []
    rankList.value = []
  }
}

const onDimensionChange = () => {
  // 用户未手动改过选择器时，跟随维度切换自动填对应默认值；已手动改过则保留
  if (!userTouched.value) {
    statDate.value = defaultDateFor(dimension.value)
  }
  loadAll()
}

// 刷新：重置回默认维度与时间，再重新加载
const handleRefresh = () => {
  dimension.value = defaultDimension()
  statDate.value = defaultDateFor(dimension.value)
  userTouched.value = false
  loadAll()
}

// 用户手动改选择器值时置位，区分"用户选择"与"默认联动"
const onStatDateChange = () => {
  userTouched.value = true
}

// 6 张核心指标卡（INV-4：PENDING 显示"待核算"不显示 0；待核算不缩字号仅切 warning 色）
interface CoreCard {
  key: string
  label: string
  drillable: boolean
  amount: boolean
  display: string
  pending: boolean
  sub: string
}

const gmVal = (v: string | null | undefined) => v !== null && v !== undefined

const coreCards = computed<CoreCard[]>(() => {
  const d = data.value
  if (!d) return []
  const m = dimension.value === 'month' ? d.month : d.day
  const gm = d.grossMargin
  if (!m) return []
  const allCards: CoreCard[] = [
    {
      key: 'sales',
      label: '销售发货金额',
      drillable: true,
      amount: true,
      display: m.salesAmount !== null ? formatAmount(m.salesAmount) : '待核算',
      pending: m.salesAmount === null,
      sub: '',
    },
    {
      key: 'netSales',
      label: '净销售收入',
      drillable: true,
      amount: true,
      display: gmVal(gm?.netSalesAmount) ? formatAmount(gm!.netSalesAmount!) : '待核算',
      pending: !gmVal(gm?.netSalesAmount),
      sub: '',
    },
    {
      key: 'margin',
      label: '估算毛利',
      drillable: false,
      amount: true,
      display: gmVal(gm?.grossMargin) ? formatAmount(gm!.grossMargin!) : '待核算',
      pending: !gmVal(gm?.grossMargin),
      sub: gmVal(gm?.estimatedCostAmount) ? `成本核算覆盖率待后端提供` : '',
    },
    {
      key: 'marginRate',
      label: '毛利率',
      drillable: false,
      amount: false,
      display: gmVal(gm?.grossMarginRate) ? `${gm!.grossMarginRate!}%` : '待核算',
      pending: !gmVal(gm?.grossMarginRate),
      sub: '',
    },
    {
      key: 'receipt',
      label: '客户收款',
      drillable: true,
      amount: true,
      display: m.receivedAmount !== null ? formatAmount(m.receivedAmount) : '待核算',
      pending: m.receivedAmount === null,
      sub: '',
    },
    {
      key: 'pendingDelivery',
      label: '待交付订单金额',
      drillable: false,
      amount: true,
      display: '待核算',
      pending: true,
      sub: '待后端待交付统计就绪',
    },
  ]
  return dashboardScope.value === 'sales'
    ? allCards.filter((c) => ['sales', 'netSales', 'receipt', 'pendingDelivery'].includes(c.key))
    : allCards
})

// 仓管视角指标卡（库存 SKU / 库存重量 / 低库存项 / 缺口）
const warehouseCards = computed(() => {
  const d = data.value
  const inv = d?.inventory || []
  const low = d?.lowStock || []
  const totalStock = inv.reduce((sum, item) => sum + Number(item.stockWeight || 0), 0)
  const totalShortage = low.reduce((sum, item) => sum + Number(item.shortage || 0), 0)
  return [
    { key: 'sku', label: '库存 SKU 数', value: String(inv.length), sub: '在库产品种类' },
    { key: 'stock', label: '库存总重量', value: `${totalStock.toFixed(2)} kg`, sub: '全部成品在库重量' },
    { key: 'low', label: '低库存项数', value: String(low.length), sub: '触发安全库存阈值' },
    { key: 'shortage', label: '补货缺口', value: `${totalShortage.toFixed(2)} kg`, sub: '需及时补货' }
  ]
})

// 生产视角指标卡（原料投入 / 生产投入 / 待核算批次）
const productionCards = computed(() => {
  const d = data.value
  const m = d && (dimension.value === 'month' ? d.month : d.day)
  const input = m?.productionInputWeight
  return [
    {
      key: 'input',
      label: '生产投入重量',
      value: input !== null && input !== undefined ? `${formatAmount(input)} kg` : '待核算',
      pending: input === null || input === undefined,
      sub: dimStatDesc.value
    },
    {
      key: 'purchase',
      label: '原料采购重量',
      value: m?.purchaseWeight !== null && m?.purchaseWeight !== undefined ? `${formatAmount(m!.purchaseWeight!)} kg` : '待核算',
      pending: m?.purchaseWeight === null || m?.purchaseWeight === undefined,
      sub: dimStatDesc.value
    },
    {
      key: 'pendingBatch',
      label: '待核算批次数',
      value: d ? `${d.pendingBatchCount} 个` : '待核算',
      pending: !d,
      sub: '成本未完整核算的批次'
    },
    {
      key: 'dimension',
      label: '统计维度',
      value: dimLabel.value,
      pending: false,
      sub: '可切换日/月查看'
    }
  ]
})

// 生产摘要（仅投入重量有值，差额/产出率/批次数占位）
const prodSummary = computed<{ label: string; value: string; pending: boolean }[]>(() => {
  const d = data.value
  if (!d) return []
  const m = dimension.value === 'month' ? d.month : d.day
  if (!m) return []
  return [
    { label: '生产投入重量', value: m.productionInputWeight !== null ? `${formatAmount(m.productionInputWeight)} kg` : '待核算', pending: m.productionInputWeight === null },
    { label: '投入与入库差额', value: '待核算', pending: true },
    { label: '入库产出率', value: '待核算', pending: true },
    { label: '待核算批次数', value: d.pendingBatchCount > 0 ? `${d.pendingBatchCount} 个` : '0', pending: false },
  ]
})

// 经营预警占位项（仅待交付订单尚未提供后端统计；低库存已接入 overview.lowStock 真实数据）
const warnPlaceholders = [
  { key: 'pending-delivery', label: '待交付订单', icon: 'ep:box' },
]

// 图表工具：null 留空不画 0（INV-4）；tooltip 显示数值+单位
const toNum = (val: string | null | undefined) => (val === null || val === undefined ? null : Number(val))

const tooltipFormatter = (unit: string) => (params: any) => {
  const arr = Array.isArray(params) ? params : [params]
  return arr.map((p) => `${p.seriesName}：${p.value ?? '—'} ${unit}`).join('<br/>')
}

// 库存结构环形图（inventory[] 按 SKU 库存占比；现有契约无原料/成品类别，按 SKU 展示）
const inventoryChartOption = computed<EChartsOption>(() => {
  const list = data.value?.inventory ?? []
  const dataArr = list.map((i) => ({ name: i.productName, value: toNum(i.stockWeight) }))
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} kg（{d}%）' },
    legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle' },
    series: [
      {
        name: '库存',
        type: 'pie',
        radius: ['40%', '65%'],
        center: ['38%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: 'var(--el-bg-color)', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
        data: dataArr,
      },
    ],
  }
})

// 净收入、成本、毛利构成（grouped bar，真实值来自 grossMargin）
const marginChartOption = computed<EChartsOption>(() => {
  const gm = data.value?.grossMargin
  return {
    tooltip: { trigger: 'axis', formatter: tooltipFormatter('元') },
    legend: { top: 0, data: ['金额'] },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: ['净销售收入', '已销售成本', '估算毛利'] },
    yAxis: { type: 'value' },
    series: [
      { name: '金额', type: 'bar', data: [toNum(gm?.netSalesAmount), toNum(gm?.estimatedCostAmount), toNum(gm?.grossMargin)] },
    ],
  }
})

// trend 维度标签（day→按日 / month→按月）
const trendLabel = (metric: StatTrendMetric) => {
  const dim = dimension.value === 'day' ? '按日' : dimension.value === 'month' ? '按月' : '—'
  return `${dim}·${metric === 'PURCHASE' ? '采购金额' : '收款金额'}`
}

// 趋势折线图 option 生成器（null 留空不画 0，INV-4）
const buildTrendOption = (list: DashboardTrendBucket[], unit: string): EChartsOption => ({
  tooltip: { trigger: 'axis', formatter: tooltipFormatter(unit) },
  grid: { left: 50, right: 20, top: 20, bottom: 40 },
  xAxis: { type: 'category', data: list.map((b) => b.label), boundaryGap: false },
  yAxis: { type: 'value' },
  series: [
    {
      name: unit === 'kg' ? '重量' : '金额',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      areaStyle: { opacity: 0.1 },
      data: list.map((b) => toNum(b.amount)),
    },
  ],
})

// 采购趋势（折线，真实值来自 trend 端点）
const purchaseTrendOption = computed<EChartsOption>(() => buildTrendOption(purchaseTrend.value, '元'))

// 收款与应收趋势（折线，真实值来自 trend 端点）
const receiptTrendOption = computed<EChartsOption>(() => buildTrendOption(receiptTrend.value, '元'))

// 下钻
const drillVisible = ref(false)
const drillLoading = ref(false)
const drillData = ref<DashboardDrillResult | null>(null)
const drillTitle = ref('')

const METRIC_LABELS: Record<string, string> = {
  sales: '销售发货下钻',
  netSales: '净销售下钻',
  margin: '毛利下钻',
  marginRate: '毛利率下钻',
  receipt: '收款下钻',
  pendingDelivery: '待交付下钻',
}

// 下钻表格固定列（后端返回扁平数组，不返回 columns；amount/weight 为 null 时 INV-4 显示"待核算"）
const drillColumns = [
  { prop: 'bizType', label: '业务类型' },
  { prop: 'bizNo', label: '单据编号' },
  { prop: 'bizTime', label: '业务时间' },
  { prop: 'amount', label: '金额', pending: true },
  { prop: 'weight', label: '重量', pending: true },
]

const handleDrill = async (metric: string) => {
  if (metric === 'pendingDelivery') {
    message.warning('待交付下钻待后端端点就绪')
    return
  }
  if (metric === 'margin' || metric === 'marginRate') {
    message.info('毛利/毛利率为汇总口径，无单据下钻')
    return
  }
  drillTitle.value = METRIC_LABELS[metric] || '下钻查询'
  drillVisible.value = true
  drillLoading.value = true
  drillData.value = null
  try {
    // netSales 为派生指标，后端 drill 端点以 NET_SALES 作为原始单据 metric 入参
    const drillMetric = metric === 'netSales' ? 'NET_SALES' : metric
    drillData.value = await DashboardApi.getDrill({ metric: drillMetric, dimension: dimension.value as StatDimension })
  } catch {
    message.warning('下钻数据加载失败，请稍后重试')
  } finally {
    drillLoading.value = false
  }
}

onMounted(() => {
  loadAll()
})
</script>

<style scoped>
.core-card {
  margin-bottom: 12px;
  cursor: pointer;
  min-height: 110px;
  display: flex;
  flex-direction: column;
}
.core-card .el-card__body {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.metric-card-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}
.drill-icon {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}
.metric-card-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  flex-shrink: 0;
}
.metric-card-value.is-pending {
  color: var(--el-color-warning);
}
.metric-card-sub {
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 16px;
  min-height: 16px;
  margin-top: auto;
}
.chart-card {
  margin-bottom: 0;
  min-height: 410px;
}
.chart-card .el-card__body {
  display: flex;
  align-items: center;
  justify-content: center;
}
.summary-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.summary-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.summary-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
}
.summary-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.summary-value.is-pending {
  color: var(--el-color-warning);
}
.warn-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}
.warn-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.warn-item {
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  padding: 12px;
}
.warn-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.pending-reason {
  margin-left: 4px;
}
.is-pending-cell {
  color: var(--el-color-warning);
}
</style>

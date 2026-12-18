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
          <el-table-column label="产品编号" align="center" prop="productId" />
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
import { DashboardApi, type StatDimension, type DashboardOverview, type DashboardDrillResult } from '@/api/fruit/dashboard'
import { formatAmount } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import { Dialog } from '@/components/Dialog'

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
// 后端扁平结构：按 dimension 取 day/month 指标组，毛利块取 d.grossMargin
const metricCards = computed(() => {
  const d = data.value
  if (!d) return []
  const m = dimension.value === 'month' ? d.month : d.day
  if (!m) return []
  const gm = d.grossMargin
  return [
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
      key: 'production',
      label: '生产投入',
      drillable: true,
      amount: false,
      display: m.productionInputWeight !== null ? `${formatAmount(m.productionInputWeight)} kg` : '待核算',
      pending: m.productionInputWeight === null,
      sub: '',
    },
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
      sub: m.pendingReceiveAmount !== null ? `待收 ${formatAmount(m.pendingReceiveAmount)}` : '',
    },
    {
      key: 'afterSale',
      label: '售后(索赔+折让)',
      drillable: true,
      amount: true,
      display:
        m.claimAmount !== null || m.discountAmount !== null
          ? formatAmount(
              (Number(m.claimAmount ?? 0) + Number(m.discountAmount ?? 0)).toFixed(2)
            )
          : '待核算',
      pending: m.claimAmount === null && m.discountAmount === null,
      sub: '',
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
      key: 'margin',
      label: '估算毛利',
      drillable: true,
      amount: true,
      display: gm?.grossMargin !== null && gm?.grossMargin !== undefined ? formatAmount(gm.grossMargin) : '待核算',
      pending: gm?.grossMargin === null || gm?.grossMargin === undefined,
      sub: gm?.grossMarginRate !== null && gm?.grossMarginRate !== undefined ? `利率 ${gm.grossMarginRate}%` : '',
    },
    {
      key: 'soldCost',
      label: '已销售成本',
      drillable: true,
      amount: true,
      display: gm?.estimatedCostAmount !== null && gm?.estimatedCostAmount !== undefined ? formatAmount(gm.estimatedCostAmount) : '待核算',
      pending: gm?.estimatedCostAmount === null || gm?.estimatedCostAmount === undefined,
      sub: '',
    },
  ]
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
  afterSale: '售后下钻',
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

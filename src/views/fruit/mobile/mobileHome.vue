<template>
  <div class="mobile-home">
    <div class="hero-card">
      <div class="hero-card__title">{{ greeting }}，{{ roleLabel }}</div>
      <div class="hero-card__sub">湛江都赢 · 水果加工企业内部管理系统</div>
      <div class="hero-card__date">{{ todayText }}</div>
    </div>

    <div v-if="metrics.length" class="metric-grid">
      <div v-for="m in metrics" :key="m.label" class="metric-card">
        <div class="metric-card__label">{{ m.label }}</div>
        <div class="metric-card__value">{{ m.value }}</div>
      </div>
    </div>

    <div class="section-head">
      <Icon icon="mdi:apps" :size="18" /> 常用业务
    </div>
    <div class="app-grid">
      <button
        v-for="item in bizItems"
        :key="item.key"
        type="button"
        class="app-item"
        @click="goBiz(item.key)"
      >
        <span class="app-item__icon"><Icon :icon="item.icon" :size="24" /></span>
        <span class="app-item__label">{{ item.title }}</span>
      </button>
    </div>

    <div v-if="alerts.length" class="section-head">
      <Icon icon="mdi:bell-outline" :size="18" /> 经营提醒
    </div>
    <div v-if="alerts.length" class="alert-list">
      <div v-for="(a, idx) in alerts" :key="idx" class="alert-item">
        <Icon icon="mdi:alert-circle-outline" :size="18" />
        <span>{{ a }}</span>
      </div>
    </div>

    <div class="section-head">
      <Icon icon="mdi:chart-box-outline" :size="18" /> 数据看板
    </div>
    <button type="button" class="board-entry" @click="router.push('/fruit/dashboard')">
      <span>
        <span class="board-entry__title">{{ boardTitle }}</span>
        <span class="board-entry__desc">{{ boardDesc }}</span>
      </span>
      <Icon icon="mdi:chevron-right" :size="20" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/store/modules/user'
import { checkPermi } from '@/utils/permission'
import { DashboardApi } from '@/api/fruit/dashboard'
import { visibleMobileBiz } from './mobileBizRegistry'

defineOptions({ name: 'MobileHome' })

const router = useRouter()
const userStore = useUserStore()

const scope = computed(() => {
  const roles = userStore.getRoles || []
  if (roles.some((r) => ['super_admin', 'fruit_boss', 'fruit_admin'].includes(r))) return 'all'
  if (roles.includes('fruit_sales')) return 'sales'
  if (roles.includes('fruit_warehouse')) return 'warehouse'
  if (roles.includes('fruit_production')) return 'production'
  return 'all'
})

const roleLabel = computed(() => {
  const roles = userStore.getRoles || []
  if (roles.includes('super_admin')) return '超级管理员'
  if (roles.includes('fruit_boss')) return '老板'
  if (roles.includes('fruit_admin')) return '管理员'
  if (roles.includes('fruit_sales')) return '销售'
  if (roles.includes('fruit_warehouse')) return '仓管'
  if (roles.includes('fruit_production')) return '生产'
  return '用户'
})

const boardTitle = computed(() => ({
  all: '经营看板',
  sales: '销售总览',
  warehouse: '仓库总览',
  production: '生产总览'
}[scope.value]))
const boardDesc = computed(() => ({
  all: '全部经营数据与趋势图表',
  sales: '销售订单、发货与收款图表',
  warehouse: '库存结构与低库存预警',
  production: '生产投入与待核算批次'
}[scope.value]))

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 11) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const todayText = computed(() =>
  new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
)

const bizItems = computed(() => visibleMobileBiz(userStore.getRoles || [], (perm) => !perm || checkPermi([perm])))
const goBiz = (key: string) => router.push({ path: '/fruit/mobile-biz', query: { key } })

const overview = ref<any>(null)
const metrics = computed(() => {
  const d = overview.value
  if (!d) return []
  const m = d.month || {}
  const fmt = (v: any, unit = '') => (v === null || v === undefined ? '待核算' : `${Number(v).toFixed(2)}${unit}`)
  if (scope.value === 'warehouse') {
    const inv = d.inventory || []
    const low = d.lowStock || []
    return [
      { label: '库存 SKU', value: String(inv.length) },
      { label: '库存总重(kg)', value: fmt(inv.reduce((s: number, x: any) => s + Number(x.stockWeight || 0), 0)) },
      { label: '低库存项', value: String(low.length) },
      { label: '补货缺口(kg)', value: fmt(low.reduce((s: number, x: any) => s + Number(x.shortage || 0), 0)) }
    ]
  }
  if (scope.value === 'production') {
    return [
      { label: '生产投入(kg)', value: fmt(m.productionInputWeight) },
      { label: '原料采购(kg)', value: fmt(m.purchaseWeight) },
      { label: '待核算批次', value: `${d.pendingBatchCount ?? 0} 个` }
    ]
  }
  if (scope.value === 'sales') {
    return [
      { label: '销售发货(元)', value: fmt(m.salesAmount) },
      { label: '客户收款(元)', value: fmt(m.receivedAmount) },
      { label: '待收款(元)', value: fmt(m.pendingReceiveAmount) }
    ]
  }
  return [
    { label: '销售发货(元)', value: fmt(m.salesAmount) },
    { label: '客户收款(元)', value: fmt(m.receivedAmount) },
    { label: '生产投入(kg)', value: fmt(m.productionInputWeight) },
    { label: '待核算批次', value: `${d.pendingBatchCount ?? 0} 个` }
  ]
})

const alerts = computed(() => {
  const d = overview.value
  if (!d) return []
  const out: string[] = []
  if ((scope.value === 'all' || scope.value === 'production') && d.pendingBatchCount > 0) {
    out.push(`有 ${d.pendingBatchCount} 个生产批次待核算成本`)
  }
  if ((scope.value === 'all' || scope.value === 'warehouse') && d.lowStock?.length) {
    out.push(`有 ${d.lowStock.length} 项产品低于安全库存，请及时补货`)
  }
  return out
})

onMounted(async () => {
  try {
    overview.value = await DashboardApi.getOverview('month')
  } catch {
    overview.value = null
  }
})
</script>

<style lang="scss" scoped>
.mobile-home {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hero-card {
  padding: 18px 16px;
  color: #fff;
  background: linear-gradient(135deg, var(--el-color-primary) 0%, #f57c00 100%);
  border-radius: 14px;
  box-shadow: 0 6px 18px rgb(245 124 0 / 22%);

  &__title { font-size: 20px; font-weight: 600; }
  &__sub { margin-top: 6px; font-size: 12px; opacity: 0.9; }
  &__date { margin-top: 10px; font-size: 11px; opacity: 0.78; }
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.metric-card {
  padding: 12px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 6px rgb(0 0 0 / 4%);

  &__label { font-size: 12px; color: #8a94a6; }
  &__value { margin-top: 6px; font-size: 18px; font-weight: 600; color: #303133; }
}

.section-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #303133;
  font-size: 14px;
  font-weight: 600;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 4px;
  padding: 12px 6px;
  background: #fff;
  border-radius: 12px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  background: transparent;
  border: none;
  cursor: pointer;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 14px;
  }

  &__label { font-size: 11px; color: #4a5568; text-align: center; line-height: 14px; }
}

.alert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 12px;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #c2410c;
}

.board-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 14px;
  color: #303133;
  background: #fff;
  border: none;
  border-radius: 12px;
  text-align: left;
  cursor: pointer;

  &__title { display: block; font-size: 14px; font-weight: 600; }
  &__desc { display: block; margin-top: 4px; font-size: 12px; color: #8a94a6; }
}
</style>

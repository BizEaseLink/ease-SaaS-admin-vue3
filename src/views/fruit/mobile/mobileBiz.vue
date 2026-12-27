<template>
  <div class="mobile-biz">
    <div class="biz-selector">
      <button
        v-for="item in bizItems"
        :key="item.key"
        type="button"
        class="biz-chip"
        :class="{ 'is-active': item.key === activeKey }"
        @click="selectBiz(item.key)"
      >
        <Icon :icon="item.icon" :size="15" />
        <span>{{ item.title }}</span>
      </button>
    </div>

    <template v-if="config">
      <div class="biz-toolbar">
        <div class="search-box">
          <Icon icon="mdi:magnify" :size="18" />
          <input v-model="keyword" type="text" placeholder="搜索单号 / 名称" />
        </div>
        <el-select v-model="status" size="small" clearable placeholder="状态" class="!w-96px" @change="loadData(true)">
          <el-option label="草稿" value="DRAFT" />
          <el-option label="已确认" value="CONFIRMED" />
          <el-option label="已取消" value="CANCELLED" />
        </el-select>
      </div>

      <div class="biz-meta">
        {{ config.title }} · 共 {{ total }} 条
      </div>

      <div v-loading="loading" class="card-list">
        <button
          v-for="row in filteredRows"
          :key="row.id"
          type="button"
          class="biz-card"
          @click="openDetail(row)"
        >
          <div class="biz-card__head">
            <span class="biz-card__no">{{ row[config.cardNo] || row[config.cardTitle || 'name'] || '#' + row.id }}</span>
            <span v-if="statusText(row)" class="biz-card__status" :class="'is-' + String(row[config.statusField!]).toLowerCase()">
              {{ statusText(row) }}
            </span>
          </div>
          <div v-if="config.cardMeta.length" class="biz-card__meta">
            <span v-for="k in config.cardMeta" :key="k">{{ formatValue(row[k]) }}</span>
          </div>
          <div class="biz-card__foot">
            <span v-if="config.cardAmount" class="biz-card__amount">
              ¥ {{ canShowAmount ? formatValue(row[config.cardAmount]) : '—' }}
            </span>
            <Icon icon="mdi:chevron-right" :size="18" />
          </div>
        </button>

        <el-empty v-if="!loading && !filteredRows.length" description="暂无数据" :image-size="64" />
      </div>

      <button v-if="rows.length < total" type="button" class="load-more" :disabled="loading" @click="loadData(false)">
        {{ loading ? '加载中...' : '加载更多' }}
      </button>
    </template>

    <el-dialog v-model="detailVisible" :title="config?.title + '详情'" width="92%" top="6vh" append-to-body>
      <div v-loading="detailLoading" class="detail-list">
        <div v-for="f in config?.detailFields || []" :key="f.key" class="detail-row">
          <span class="detail-row__label">{{ f.label }}</span>
          <span class="detail-row__value">
            {{ f.amount && !canShowAmount ? '—' : formatValue(detail[f.key]) }}
          </span>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/modules/user'
import { checkPermi } from '@/utils/permission'
import { findMobileBiz, visibleMobileBiz, type MobileBizConfig } from './mobileBizRegistry'

defineOptions({ name: 'MobileBiz' })

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const bizItems = computed(() => visibleMobileBiz(userStore.getRoles || [], (perm) => !perm || checkPermi([perm])))
const activeKey = ref<string>((route.query.key as string) || bizItems.value[0]?.key || '')
const config = computed<MobileBizConfig | undefined>(() => findMobileBiz(activeKey.value))

const amountPerms = [
  'fruit:cost:query-amount',
  'fruit:sales-delivery:query-amount',
  'fruit:accounts-receivable:query-amount',
  'fruit:raw-receipt:query-amount',
  'fruit:payroll:query-amount',
  'fruit:production-labor-detail:query-amount'
]
const canShowAmount = computed(() =>
  config.value?.amountPermission
    ? checkPermi([config.value.amountPermission])
    : checkPermi(amountPerms)
)

const rows = ref<any[]>([])
const total = ref(0)
const pageNo = ref(1)
const loading = ref(false)
const keyword = ref('')
const status = ref('')

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw || !config.value) return rows.value
  const keys = [config.value.cardNo, config.value.cardTitle || 'name', ...config.value.cardMeta]
  return rows.value.filter((r) => keys.some((k) => String(r[k] ?? '').toLowerCase().includes(kw)))
})

const formatValue = (v: any): string => {
  if (v === null || v === undefined || v === '') return '-'
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.replace('T', ' ').slice(0, 16)
  return String(v)
}
const statusText = (row: any) => {
  const s = row[config.value?.statusField || '']
  if (!s) return ''
  return ({ DRAFT: '草稿', CONFIRMED: '已确认', CANCELLED: '已取消', OPEN: '进行中', CLOSED: '已关闭' } as any)[s] || s
}

const loadData = async (reset: boolean) => {
  if (!config.value) return
  if (reset) { pageNo.value = 1; rows.value = [] }
  loading.value = true
  try {
    const params: any = { pageNo: pageNo.value, pageSize: 10 }
    if (status.value) {
      params[config.value.statusField || 'status'] = status.value
    }
    const res = await config.value.list(params)
    const list = res?.list || []
    rows.value = reset ? list : [...rows.value, ...list]
    total.value = res?.total ?? rows.value.length
    if (list.length) pageNo.value += 1
  } finally {
    loading.value = false
  }
}

const selectBiz = (key: string) => {
  activeKey.value = key
  keyword.value = ''
  status.value = ''
  router.replace({ path: '/fruit/mobile-biz', query: { key } })
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<any>({})
const openDetail = async (row: any) => {
  detail.value = row
  detailVisible.value = true
  if (!config.value?.get || !row.id) return
  detailLoading.value = true
  try {
    const res = await config.value.get(row.id)
    detail.value = { ...row, ...(res || {}) }
  } finally {
    detailLoading.value = false
  }
}

watch(activeKey, () => loadData(true))
watch(() => route.query.key, (key) => {
  if (key && key !== activeKey.value) activeKey.value = String(key)
})
onMounted(() => loadData(true))
</script>

<style lang="scss" scoped>
.mobile-biz {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.biz-selector {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

.biz-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 7px 12px;
  color: #606266;
  font-size: 12px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 999px;
  cursor: pointer;
  &.is-active {
    color: #fff;
    background: var(--el-color-primary);
    border-color: var(--el-color-primary);
  }
}

.biz-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-box {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  color: #909399;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;

  input {
    flex: 1;
    min-width: 0;
    font-size: 13px;
    color: #303133;
    background: transparent;
    border: none;
    outline: none;
  }
}

.biz-meta { font-size: 12px; color: #909399; }

.card-list { display: flex; flex-direction: column; gap: 10px; }

.biz-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 12px 14px;
  background: #fff;
  border: 1px solid #f0f2f5;
  border-radius: 12px;
  text-align: left;
  cursor: pointer;

  &__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  &__no { font-size: 14px; font-weight: 600; color: #303133; }
  &__status {
    padding: 2px 8px;
    font-size: 11px;
    color: #909399;
    background: #f4f4f5;
    border-radius: 999px;
    &.is-confirmed { color: #67c23a; background: #f0f9eb; }
    &.is-cancelled { color: #f56c6c; background: #fef0f0; }
    &.is-open { color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
  }
  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    font-size: 12px;
    color: #8a94a6;
  }
  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #c0c4cc;
  }
  &__amount { font-size: 14px; font-weight: 600; color: #e65100; }
}

.load-more {
  width: 100%;
  padding: 10px;
  color: var(--el-color-primary);
  font-size: 13px;
  background: #fff;
  border: 1px solid #f0f2f5;
  border-radius: 10px;
  cursor: pointer;
}

.detail-list { display: flex; flex-direction: column; gap: 1px; background: #ebeef5; border-radius: 8px; overflow: hidden; }
.detail-row {
  display: flex;
  padding: 10px 12px;
  background: #fff;
  font-size: 13px;
  &__label { width: 110px; flex: none; color: #909399; }
  &__value { flex: 1; color: #303133; word-break: break-word; }
}
</style>

<!--
  FE-8.1 统一打印模板组件
  渲染：公司抬头 + 单据标题 + 表头 + 明细表 + 合计 + 签字栏
  金额权限（INV-17）：后端返回 null 的金额列整列不渲染
  打印样式由 PrintPreview 页 @media print 隔离，本组件使用打印友好的纯 HTML 表格
-->
<template>
  <div class="print-document">
    <!-- 单据标题 -->
    <h2 class="print-doc-title">{{ config.title }}</h2>

    <!-- 表头字段 -->
    <div class="print-header-grid">
      <div v-for="field in config.headerFields" :key="field.prop" class="print-header-item">
        <span class="print-label">{{ field.label }}：</span>
        <span class="print-value">{{ formatValue(data[field.prop]) }}</span>
      </div>
    </div>

    <!-- 明细表 -->
    <table class="print-detail-table">
      <thead>
        <tr>
          <th
            v-for="col in visibleColumns"
            :key="col.prop"
            :class="{ 'print-th-right': col.right }"
          >
            {{ col.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, idx) in items" :key="idx">
          <td
            v-for="col in visibleColumns"
            :key="col.prop"
            :class="{ 'print-td-right': col.right }"
          >
            {{ formatValue(row[col.prop]) }}
          </td>
        </tr>
        <tr v-if="!items.length">
          <td :colspan="visibleColumns.length" class="print-empty">暂无明细</td>
        </tr>
      </tbody>
      <tfoot v-if="visibleTotals.length">
        <tr>
          <td class="print-td-label" :colspan="totalLabelColspan">合计</td>
          <td
            v-for="total in visibleTotals"
            :key="total.prop"
            :class="{ 'print-td-right': true }"
          >
            {{ formatValue(totalValue(total.prop)) }}
          </td>
        </tr>
      </tfoot>
    </table>

    <!-- 签字栏：creator 仅制单两项；confirmer 含审核四项 -->
    <div
      class="print-signature-bar"
      :style="{
        gridTemplateColumns: config.signature === 'creator' ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)'
      }"
    >
      <div class="print-signature-item">
        <div class="print-sig-label">制单人</div>
        <div class="print-sig-value">{{ formatValue(data.creator) }}</div>
      </div>
      <div class="print-signature-item">
        <div class="print-sig-label">制单日期</div>
        <div class="print-sig-value">{{ formatValue(data.createTime) }}</div>
      </div>
      <template v-if="config.signature === 'confirmer'">
        <div class="print-signature-item">
          <div class="print-sig-label">审核人</div>
          <div class="print-sig-value">{{ formatValue(data.confirmUser) }}</div>
        </div>
        <div class="print-signature-item">
          <div class="print-sig-label">审核日期</div>
          <div class="print-sig-value">{{ formatValue(data.confirmTime) }}</div>
        </div>
      </template>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import {
  type PrintDocConfig,
  shouldShowAmountColumn,
  shouldShowAmountTotal,
  calcTotalLabelColspan,
  calcTotalValue
} from './printConfig'

defineOptions({ name: 'PrintDocumentTemplate' })

const props = defineProps<{
  /** 单据类型配置 */
  config: PrintDocConfig
  /** 表头数据 */
  data: Record<string, any>
  /** 明细行数据 */
  items: Record<string, any>[]
}>()

/** 空值格式化：null/undefined/空 → '-' */
function formatValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '-'
  return String(val)
}

/**
 * 可见列：金额列（amount=true）在明细行全部为 null 时不渲染（INV-17）。
 */
const visibleColumns = computed(() => {
  return props.config.columns.filter((col) => {
    if (!col.amount) return true
    return shouldShowAmountColumn(props.items, col.prop)
  })
})

/**
 * 可见合计：金额合计在字段为 null 时不渲染（INV-17）。
 */
const visibleTotals = computed(() => {
  return props.config.totals.filter((total) => {
    if (!total.amount) return true
    return shouldShowAmountTotal(props.data[total.prop])
  })
})

/** 合计行"合计"标签跨列数（表体列数 − 合计值列数，保证 tfoot 与表体等宽） */
const totalLabelColspan = computed(() =>
  calcTotalLabelColspan(visibleColumns.value.length, visibleTotals.value.length)
)

/** 合计值：表头有合计字段时直接取，否则从明细汇总 */
function totalValue(prop: string): string {
  const total = props.config.totals.find((t) => t.prop === prop)
  if (!total) return '-'
  return calcTotalValue(props.data, props.items, total)
}
</script>

<style scoped>
.print-document {
  color: #303133;
  font-size: 13px;
  line-height: 1.6;
}
.print-doc-title {
  text-align: center;
  font-size: 16px;
  font-weight: bold;
  margin: 12px 0 16px;
}
.print-header-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px 24px;
  margin-bottom: 12px;
  font-size: 13px;
}
.print-header-item {
  white-space: nowrap;
}
.print-label {
  color: #606266;
}
.print-value {
  color: #303133;
}
.print-detail-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 16px;
}
.print-detail-table th,
.print-detail-table td {
  border: 1px solid #dcdfe6;
  padding: 6px 8px;
  font-size: 12px;
}
.print-detail-table th {
  background: #f5f7fa;
  text-align: left;
}
.print-th-right,
.print-td-right {
  text-align: right;
}
.print-td-label {
  background: #f5f7fa;
  text-align: center;
}
.print-empty {
  text-align: center;
  color: #909399;
}
.print-signature-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px 24px;
  margin-top: 32px;
  font-size: 13px;
}
.print-sig-label {
  color: #606266;
  margin-bottom: 24px;
}
.print-sig-value {
  color: #303133;
  border-bottom: 1px solid #dcdfe6;
  padding: 2px 0;
}
</style>

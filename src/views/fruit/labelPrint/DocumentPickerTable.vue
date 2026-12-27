<!-- 批量打印来源单据勾选表格（替代手输单据 ID 列表） -->
<template>
  <div class="doc-picker">
    <div class="doc-picker-toolbar">
      <span class="text-13px text-[var(--el-text-color-regular)]">
        {{ source.label }}列表 · 已勾选 <strong>{{ selectedIds.length }}</strong> 项
      </span>
      <el-button link type="primary" :disabled="!selectedIds.length" @click="clearSelection">清空勾选</el-button>
    </div>
    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="rows"
      row-key="id"
      size="small"
      border
      height="240"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="46" :reserve-selection="true" />
      <el-table-column prop="id" label="单据ID" width="90" />
      <el-table-column :prop="source.noProp" :label="source.noLabel" min-width="160" />
      <el-table-column :prop="source.dateProp" :label="source.dateLabel" width="170">
        <template #default="{ row }">{{ formatDocumentDate(row[source.dateProp]) }}</template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="documentStatusMeta(source.bizType, row.status).tag" size="small">
            {{ documentStatusMeta(source.bizType, row.status).label }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      v-model:current-page="query.pageNo"
      v-model:page-size="query.pageSize"
      :total="total"
      layout="total, prev, pager, next"
      class="mt-8px"
      @current-change="loadRows"
    />
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, watch, nextTick } from 'vue'
import type { ElTable } from 'element-plus'
import { formatDate } from '@/utils/formatTime'
import type { DocumentRow, DocumentSource } from './documentSources'
import { documentStatusMeta } from './documentStatus'

/** 兼容毫秒时间戳 / 秒级时间戳 / yyyy-MM-dd 字符串 */
function formatDocumentDate(value: unknown): string {
  if (value == null || value === '') return '-'
  if (Array.isArray(value) && value.length === 3) return value.join('-')
  if (typeof value === 'number' && value > 0) {
    return formatDate(value < 1e11 ? value * 1000 : value) || '-'
  }
  return formatDate(value as Parameters<typeof formatDate>[0]) || '-'
}

const props = defineProps<{
  source: DocumentSource
  selectedIds: number[]
}>()
const emit = defineEmits<{
  (e: 'update:selectedIds', ids: number[]): void
}>()

const tableRef = ref<InstanceType<typeof ElTable> | null>(null)
const rows = ref<DocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ pageNo: 1, pageSize: 10 })

async function loadRows() {
  loading.value = true
  try {
    const res = await props.source.fetchPage({ pageNo: query.pageNo, pageSize: query.pageSize })
    rows.value = res?.list || []
    total.value = res?.total || 0
  } finally {
    loading.value = false
  }
}

function clearSelection() {
  tableRef.value?.clearSelection()
}

function onSelectionChange(selection: DocumentRow[]) {
  emit('update:selectedIds', selection.map((r) => r.id))
}

watch(
  () => props.source,
  async () => {
    query.pageNo = 1
    await nextTick()
    tableRef.value?.clearSelection()
    emit('update:selectedIds', [])
    await loadRows()
  },
  { immediate: true }
)
</script>

<style scoped>
.doc-picker-toolbar { display: flex; align-items: center; justify-content: space-between; margin: 8px 0; }
.doc-picker-toolbar :deep(.el-button) { margin: 0; }
</style>

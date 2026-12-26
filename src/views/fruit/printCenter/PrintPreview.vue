<!--
  FE-8.1 单据打印预览页
  路由：/fruit/print-center/preview?type=<单据类型>&id=<单据ID>
  加载 detail 端点数据 → 打印模板组件渲染 → 打印按钮 window.print()
  @media print 隐藏预览工具栏，仅保留打印模板
-->
<template>
  <div class="print-preview-page">
    <!-- 预览工具栏（仅屏幕显示，打印时隐藏） -->
    <div class="print-toolbar no-print">
      <el-button @click="goBack">
        <Icon icon="ep:back" class="mr-5px" /> 返回
      </el-button>
      <el-button type="primary" :loading="printing" @click="handlePrint">
        <Icon icon="ep:printer" class="mr-5px" /> 打印
      </el-button>
      <span v-if="config" class="ml-12px text-14px text-#606266">{{ config.title }}预览</span>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="print-loading">
      <el-icon class="is-loading" :size="24"><ep:loading /></el-icon>
      <span>加载中...</span>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="error" class="print-error">
      <el-alert :title="error" type="error" :closable="false" />
      <el-button class="mt-12px" @click="goBack">返回</el-button>
    </div>

    <!-- 打印内容 -->
    <div v-else-if="docData" class="print-content">
      <PrintDocumentTemplate :config="config" :data="docData" :items="docItems" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PrintDocumentTemplate from './PrintDocumentTemplate.vue'
import {
  type PrintDocType,
  getPrintDocConfig
} from './printConfig'
import { RawMaterialReceiptApi } from '@/api/fruit/raw-receipt'
import { ProductionRecordApi, ProductionLaborDetailApi } from '@/api/fruit/production-record'
import { ProductInboundApi } from '@/api/fruit/product-inbound'
import { ProductOutboundApi } from '@/api/fruit/product-outbound'
import { DeliveryOrderApi } from '@/api/fruit/delivery-order'

defineOptions({ name: 'PrintPreview' })

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const error = ref('')
const docData = ref<Record<string, any> | null>(null)
const docItems = ref<Record<string, any>[]>([])
const printing = ref(false)

/** 单据类型（路由 query.type） */
const docType = computed<PrintDocType>(() => route.query.type as PrintDocType)
/** 单据 ID（路由 query.id） */
const docId = computed(() => Number(route.query.id))
/** 打印配置 */
const config = computed(() => getPrintDocConfig(docType.value))

/** 加载单据详情数据 */
async function loadDoc() {
  const type = docType.value
  const id = docId.value
  if (!type || !id || !Number.isFinite(id)) {
    error.value = '缺少单据类型或单据编号'
    return
  }
  if (!config.value) {
    error.value = `不支持的单据类型：${type}`
    return
  }
  loading.value = true
  error.value = ''
  try {
    let data: Record<string, any>
    switch (type) {
      case 'raw-receipt':
        data = await RawMaterialReceiptApi.getRawMaterialReceipt(id)
        docItems.value = data?.items || []
        break
      case 'production-record':
        data = await ProductionRecordApi.getProductionRecord(id)
        docItems.value = [data]
        break
      case 'production-labor-detail':
        data = await ProductionLaborDetailApi.getProductionLaborDetail(id)
        docItems.value = [data]
        break
      case 'product-inbound':
        data = await ProductInboundApi.getProductInbound(id)
        docItems.value = data?.items || []
        break
      case 'product-outbound':
        data = await ProductOutboundApi.getProductOutbound(id)
        docItems.value = data?.items || []
        break
      case 'delivery-order':
        data = await DeliveryOrderApi.getDeliveryOrder(id)
        docItems.value = data?.items || []
        break
      default:
        error.value = `不支持的单据类型：${type}`
        return
    }
    docData.value = data
  } catch (e: any) {
    error.value = e?.msg || e?.message || '加载单据详情失败'
    docData.value = null
  } finally {
    loading.value = false
  }
}

/** 打印：调用浏览器打印能力 */
function handlePrint() {
  if (!docData.value) return
  printing.value = true
  // 等待 DOM 渲染完成后触发打印
  setTimeout(() => {
    window.print()
    printing.value = false
  }, 100)
}

/** 返回上一页 */
function goBack() {
  router.back()
}

onMounted(() => {
  loadDoc()
})
</script>

<style scoped>
.print-preview-page {
  padding: 16px;
  min-height: 100vh;
  background: #f5f7fa;
}
.print-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #fff;
  border-radius: 4px;
  margin-bottom: 16px;
}
.print-loading,
.print-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 60vh;
}
.print-loading {
  color: #909399;
}
.print-content {
  background: #fff;
  padding: 32px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

/* 打印样式：隐藏工具栏与背景，仅保留打印内容（D38） */
@media print {
  .print-preview-page {
    padding: 0;
    background: #fff;
    min-height: auto;
  }
  .print-toolbar {
    display: none !important;
  }
  .print-loading,
  .print-error {
    display: none !important;
  }
  .print-content {
    padding: 0;
    box-shadow: none;
    border-radius: 0;
  }
  @page {
    size: A4;
    margin: 12mm;
  }
}
</style>

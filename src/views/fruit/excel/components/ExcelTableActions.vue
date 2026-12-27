<!--
  阶段 8 各业务表格页内嵌的 Excel 导入/导出操作（BE-8.5 / BE-8.6）
  - mode=import：下载模板 + 弹窗上传 xlsx + 错误行定位，成功后 emit('success') 刷新列表
  - mode=export：按当前表格过滤条件导出 xlsx，无金额权限时金额列由服务端整列剔除（INV-17）
  权限点与 ExcelController @PreAuthorize 逐字对齐（KP-7）
-->
<template>
  <span class="inline-flex items-center gap-8px">
    <template v-if="mode === 'import' || mode === 'both'">
      <el-button
        :loading="templateLoading"
        v-hasPermi="['fruit:excel:template']"
        @click="handleDownloadTemplate"
      >
        <Icon icon="ep:download" class="mr-5px" /> 下载模板
      </el-button>
      <el-button
        type="primary"
        plain
        v-hasPermi="['fruit:excel:import']"
        @click="openImportDialog"
      >
        <Icon icon="ep:upload" class="mr-5px" /> {{ label || '导入 Excel' }}
      </el-button>
    </template>
    <el-button
      v-if="mode === 'export' || mode === 'both'"
      type="success"
      plain
      :loading="exportLoading"
      v-hasPermi="['fruit:excel:export']"
      @click="handleExport"
    >
      <Icon icon="ep:download" class="mr-5px" /> {{ label || '导出 Excel' }}
    </el-button>

    <el-dialog
      v-if="mode === 'import' || mode === 'both'"
      v-model="dialogVisible"
      :title="`导入${typeLabels[props.type] || ''}`"
      width="640px"
      append-to-body
    >
      <div class="mb-12px text-13px text-[var(--el-text-color-secondary)]">
        仅支持 .xlsx；服务端全量校验，任一行有错则整体不写库。
      </div>
      <el-upload
        :auto-upload="false"
        :limit="1"
        accept=".xlsx"
        :file-list="fileList"
        :on-change="onFileChange"
        :on-exceed="onExceed"
        drag
      >
        <Icon icon="ep:upload-filled" class="mb-8px text-32px text-[var(--el-color-primary)]" />
        <div class="el-upload__text">将文件拖到此处，或<em>点击选择</em></div>
        <template #tip>
          <div class="el-upload__tip">请先点击「下载模板」，按模板表头填写后上传（.xlsx）</div>
        </template>
      </el-upload>
      <div v-if="importResult" class="mt-16px">
        <el-alert
          :type="importResult.failCount > 0 ? 'error' : 'success'"
          :closable="false"
          :title="`共 ${importResult.total} 行：成功 ${importResult.successCount} 行，失败 ${importResult.failCount} 行`"
        />
        <el-alert
          v-if="importResult.notice"
          type="warning"
          :closable="false"
          :title="importResult.notice"
          class="mt-8px"
        />
        <el-table
          v-if="importResult.errors?.length"
          :data="importResult.errors"
          size="small"
          class="mt-8px"
          border
        >
          <el-table-column label="行号" prop="row" width="80" align="center" />
          <el-table-column label="字段" prop="field" min-width="120" />
          <el-table-column label="错误原因" prop="message" min-width="240" show-overflow-tooltip />
        </el-table>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <el-button
          type="primary"
          :loading="importLoading"
          :disabled="!selectedFile"
          @click="handleImport"
        >
          开始导入
        </el-button>
      </template>
    </el-dialog>
  </span>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import download from '@/utils/download'
import {
  ExcelApi,
  type ExcelImportTypeName,
  type ExcelExportTypeName,
  type ExcelImportResp
} from '@/api/fruit/excel'

defineOptions({ name: 'FruitExcelTableActions' })

const props = withDefaults(
  defineProps<{
    mode: 'import' | 'export' | 'both'
    /** 导入/导出类型编码（14 类同名：6 类基础资料 + 8 类单据/报表） */
    type: ExcelImportTypeName | ExcelExportTypeName
    label?: string
    /** 导出时透传当前列表的过滤条件（与 ExcelExportTypeEnum 的 dateField/statusField 对应） */
    filters?: { startTime?: string; endTime?: string; status?: string }
  }>(),
  { label: '', filters: () => ({}) }
)

const emit = defineEmits<{
  (e: 'success', result: ExcelImportResp): void
}>()

const message = useMessage()

const typeLabels: Record<ExcelImportTypeName | ExcelExportTypeName, string> = {
  SUPPLIER: '供应商',
  CUSTOMER: '客户',
  EMPLOYEE: '员工',
  PRODUCT: '产品 SKU',
  WAREHOUSE: '仓库',
  WAREHOUSE_LOCATION: '库位',
  RAW_RECEIPT: '原料验收单',
  PRODUCTION_RECORD: '生产记录',
  LABOR_DETAIL: '计件明细',
  PRODUCT_INBOUND: '成品入库单',
  PRODUCT_OUTBOUND: '成品出库单',
  SALES_DELIVERY: '销售发货单',
  ACCOUNTS_RECEIVABLE: '应收查询',
  INVENTORY_TRANSACTION: '库存流水'
}

const templateLoading = ref(false)
const importLoading = ref(false)
const exportLoading = ref(false)
const dialogVisible = ref(false)
const fileList = ref<any[]>([])
const selectedFile = ref<File | null>(null)
const importResult = ref<ExcelImportResp | null>(null)

const openImportDialog = () => {
  fileList.value = []
  selectedFile.value = null
  importResult.value = null
  dialogVisible.value = true
}

const onFileChange = (file: any) => {
  selectedFile.value = file?.raw ?? null
}

const onExceed = () => {
  message.warning('一次只能上传一个文件')
}

const handleDownloadTemplate = async () => {
  templateLoading.value = true
  try {
    const res = await ExcelApi.downloadTemplate(props.type as ExcelImportTypeName)
    download.excel(res as any, `${typeLabels[props.type] || props.type}导入模板.xlsx`)
  } catch (e: any) {
    message.error(e?.msg || '模板下载失败，请稍后重试')
  } finally {
    templateLoading.value = false
  }
}

const handleImport = async () => {
  if (!selectedFile.value) return
  importLoading.value = true
  importResult.value = null
  try {
    const res: any = await ExcelApi.importExcel(props.type as ExcelImportTypeName, selectedFile.value)
    const resp: ExcelImportResp = res?.data ?? res
    importResult.value = resp
    if (resp?.failCount > 0) {
      message.error(`导入存在 ${resp.failCount} 行错误，整体未写库`)
    } else if (resp?.notice) {
      message.warning(resp.notice)
    } else {
      message.success(`成功导入 ${resp?.successCount ?? 0} 行`)
      emit('success', resp)
    }
  } catch (e: any) {
    message.error(e?.msg || '导入失败，请检查文件后重试')
  } finally {
    importLoading.value = false
  }
}

const handleExport = async () => {
  exportLoading.value = true
  try {
    const res = await ExcelApi.exportExcel({
      type: props.type as ExcelExportTypeName,
      ...props.filters
    })
    download.excel(res as any, `${typeLabels[props.type] || props.type}.xlsx`)
  } catch (e: any) {
    message.error(e?.msg || '导出失败，请稍后重试')
  } finally {
    exportLoading.value = false
  }
}
</script>

<!--
  FE-8.5 基础资料 Excel 导入 + 单据/报表导出（BE-8.5 / BE-8.6）
  导入：模板下载 → 上传 xlsx → 服务端全量校验（有错整体不写库，返回错误行定位）
  导出：按类型/时间/状态过滤分页导出，金额列按 INV-17 服务端剔除
-->
<template>
  <div class="excel-page">
    <el-row :gutter="16">
      <!-- 基础资料导入 -->
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="mb-16px">
          <template #header><span class="font-600">基础资料导入</span></template>
          <div class="mb-12px text-13px text-[var(--el-text-color-secondary)]">
            仅导入基础资料（供应商/客户/员工/产品SKU/仓库/库位）；单据须走界面录入，不批量导入。
            全部行校验通过才写库，任一行有错则整体不写库。
          </div>
          <div class="flex flex-wrap items-center gap-8px mb-12px">
            <el-select v-model="importType" placeholder="请选择导入类型" class="!w-200px">
              <el-option v-for="opt in IMPORT_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
            <el-button :loading="templateLoading" :disabled="!importType" v-hasPermi="['fruit:excel:template']" @click="handleDownloadTemplate">
              <Icon icon="ep:download" class="mr-5px" />下载模板
            </el-button>
          </div>
          <div class="flex flex-wrap items-center gap-8px">
            <el-upload
              :auto-upload="false"
              :limit="1"
              accept=".xlsx"
              :file-list="fileList"
              :on-change="onFileChange"
              :on-exceed="onExceed"
            >
              <el-button :disabled="!importType" type="primary" plain>
                <Icon icon="ep:upload" class="mr-5px" />选择 xlsx 文件
              </el-button>
            </el-upload>
            <el-button
              type="primary"
              :loading="importLoading"
              :disabled="!importType || !selectedFile"
              v-hasPermi="['fruit:excel:import']"
              @click="handleImport"
            >
              开始导入
            </el-button>
          </div>
          <div v-if="importResult" class="mt-16px">
            <el-alert
              :type="importResult.failCount > 0 ? 'error' : 'success'"
              :closable="false"
              :title="`共 ${importResult.total} 行：成功 ${importResult.successCount} 行，失败 ${importResult.failCount} 行`"
            />
            <el-table v-if="importResult.errors?.length" :data="importResult.errors" size="small" class="mt-8px" border>
              <el-table-column label="行号" prop="row" width="80" align="center" />
              <el-table-column label="字段" prop="field" min-width="120" />
              <el-table-column label="错误原因" prop="message" min-width="260" show-overflow-tooltip />
            </el-table>
          </div>
        </el-card>
      </el-col>

      <!-- 单据/报表导出 -->
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="mb-16px">
          <template #header><span class="font-600">单据与报表导出</span></template>
          <div class="mb-12px text-13px text-[var(--el-text-color-secondary)]">
            按当前过滤条件分页导出 xlsx；无对应金额权限时金额列由服务端整列剔除（INV-17）。
          </div>
          <div class="flex flex-wrap items-center gap-8px mb-12px">
            <el-select v-model="exportType" placeholder="请选择导出类型" class="!w-200px">
              <el-option v-for="opt in EXPORT_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
            <el-input v-model="exportStatus" placeholder="状态过滤（可选）" clearable class="!w-140px" />
          </div>
          <div class="flex flex-wrap items-center gap-8px">
            <el-date-picker
              v-model="exportRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              class="!w-260px"
            />
            <el-button
              type="primary"
              :loading="exportLoading"
              :disabled="!exportType"
              v-hasPermi="['fruit:excel:export']"
              @click="handleExport"
            >
              <Icon icon="ep:download" class="mr-5px" />导出 Excel
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  ExcelApi,
  type ExcelImportTypeName,
  type ExcelExportTypeName,
  type ExcelImportResp
} from '@/api/fruit/excel'

defineOptions({ name: 'FruitExcel' })

const message = useMessage()

const IMPORT_OPTIONS: { label: string; value: ExcelImportTypeName }[] = [
  { label: '供应商', value: 'SUPPLIER' },
  { label: '客户', value: 'CUSTOMER' },
  { label: '员工', value: 'EMPLOYEE' },
  { label: '产品 SKU', value: 'PRODUCT' },
  { label: '仓库', value: 'WAREHOUSE' },
  { label: '库位', value: 'WAREHOUSE_LOCATION' }
]

const EXPORT_OPTIONS: { label: string; value: ExcelExportTypeName }[] = [
  { label: '原料验收单', value: 'RAW_RECEIPT' },
  { label: '生产记录', value: 'PRODUCTION_RECORD' },
  { label: '计件明细', value: 'LABOR_DETAIL' },
  { label: '成品入库单', value: 'PRODUCT_INBOUND' },
  { label: '成品出库单', value: 'PRODUCT_OUTBOUND' },
  { label: '销售发货单', value: 'SALES_DELIVERY' },
  { label: '应收查询', value: 'ACCOUNTS_RECEIVABLE' },
  { label: '库存流水', value: 'INVENTORY_TRANSACTION' }
]

const importType = ref<ExcelImportTypeName>('SUPPLIER')
const templateLoading = ref(false)
const importLoading = ref(false)
const fileList = ref<any[]>([])
const selectedFile = ref<File | null>(null)
const importResult = ref<ExcelImportResp | null>(null)

const onFileChange = (file: any) => {
  selectedFile.value = file?.raw ?? null
}
const onExceed = () => {
  message.warning('一次只能上传一个文件')
}

const handleDownloadTemplate = async () => {
  templateLoading.value = true
  try {
    const res = await ExcelApi.downloadTemplate(importType.value)
    download.excel(res as any, `${importType.value}导入模板.xlsx`)
  } finally {
    templateLoading.value = false
  }
}

const handleImport = async () => {
  if (!selectedFile.value) return
  importLoading.value = true
  importResult.value = null
  try {
    const res: any = await ExcelApi.importExcel(importType.value, selectedFile.value)
    const resp: ExcelImportResp = res?.data ?? res
    importResult.value = resp
    if (resp?.failCount > 0) {
      message.error(`导入存在 ${resp.failCount} 行错误，整体未写库`)
    } else {
      message.success(`成功导入 ${resp?.successCount ?? 0} 行`)
    }
  } finally {
    importLoading.value = false
  }
}

const exportType = ref<ExcelExportTypeName>('RAW_RECEIPT')
const exportStatus = ref('')
const exportRange = ref<string[]>([])
const exportLoading = ref(false)

const handleExport = async () => {
  exportLoading.value = true
  try {
    const res = await ExcelApi.exportExcel({
      type: exportType.value,
      startTime: exportRange.value?.[0] || undefined,
      endTime: exportRange.value?.[1] || undefined,
      status: exportStatus.value || undefined
    })
    const label = EXPORT_OPTIONS.find((o) => o.value === exportType.value)?.label ?? exportType.value
    download.excel(res as any, `${label}.xlsx`)
  } finally {
    exportLoading.value = false
  }
}
</script>

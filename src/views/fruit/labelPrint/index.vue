<!--
  FE-8.3 PC 标签打印
  模板与任务分离：选择模板 → 注入动态字段 → 预览/创建打印任务 → 浏览器打印，
  支持批量打印（按单据 ID 列表）与打印记录快照查询（模板版本、数据快照）。
-->
<template>
  <div class="label-print-page">
    <el-card shadow="never" class="mb-12px">
      <template #header>标签打印</template>
      <el-form :model="form" label-width="110px" inline>
        <el-form-item label="标签模板" required>
          <el-select v-model="form.templateId" placeholder="选择启用中的模板" filterable style="width: 240px" @change="loadTemplateJson">
            <el-option v-for="t in templates" :key="t.id" :label="`${t.templateName} (${t.templateCode}) v${t.currentVersion}`" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="来源单据 ID">
          <el-input-number v-model="form.bizId" :min="1" controls-position="right" placeholder="选填" />
        </el-form-item>
        <el-form-item label="打印份数">
          <el-input-number v-model="form.printCount" :min="1" :max="1000" controls-position="right" />
        </el-form-item>
        <el-form-item label="动态字段(JSON)">
          <el-input v-model="form.dataJson" type="textarea" :rows="2" style="width: 320px" placeholder='{"productName":"冻干草莓","batchNo":"B20261226001"}' />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="printSingle">
            <Icon icon="ep:printer" /> 创建任务并打印
          </el-button>
        </el-form-item>
      </el-form>

      <el-divider content-position="left">批量打印（按来源单据 ID 列表）</el-divider>
      <el-form :model="batchForm" label-width="110px" inline>
        <el-form-item label="单据 ID 列表" required>
          <el-input v-model="batchForm.bizIdsText" placeholder="逗号分隔，如 1001,1002,1003" style="width: 360px" />
        </el-form-item>
        <el-form-item>
          <el-button :loading="submitting" @click="printBatch">批量创建打印任务</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="打印任务" name="job">
          <el-table v-loading="loading" :data="jobs" size="small" border>
            <el-table-column prop="id" label="任务ID" width="90" />
            <el-table-column prop="bizType" label="业务类型" width="100" />
            <el-table-column prop="bizId" label="来源单据" width="100" />
            <el-table-column prop="templateId" label="模板ID" width="90" />
            <el-table-column prop="templateVersion" label="模板版本" width="90" />
            <el-table-column prop="printCount" label="份数" width="70" />
            <el-table-column prop="status" label="状态" width="90" />
            <el-table-column prop="adapterType" label="适配器" width="100" />
            <el-table-column prop="operator" label="操作人" width="100" />
            <el-table-column prop="printTime" label="打印时间" width="160" />
            <el-table-column label="操作" fixed="right" width="100">
              <template #default="{ row }">
                <el-button link type="primary" @click="showJobSnapshot(row.id)">查看快照</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="jobQuery.pageNo"
            v-model:page-size="jobQuery.pageSize"
            :total="jobTotal"
            layout="total, prev, pager, next"
            class="mt-12px"
            @current-change="loadJobs"
          />
        </el-tab-pane>

        <el-tab-pane label="打印记录快照" name="record">
          <el-table v-loading="loading" :data="records" size="small" border>
            <el-table-column prop="id" label="记录ID" width="90" />
            <el-table-column prop="printJobId" label="任务ID" width="90" />
            <el-table-column prop="printCount" label="份数" width="70" />
            <el-table-column prop="printTime" label="打印时间" width="160" />
            <el-table-column prop="operator" label="操作人" width="100" />
            <el-table-column label="操作" fixed="right" width="120">
              <template #default="{ row }">
                <el-button link type="primary" @click="showSnapshotDetail(row)">快照详情</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="recordQuery.pageNo"
            v-model:page-size="recordQuery.pageSize"
            :total="recordTotal"
            layout="total, prev, pager, next"
            class="mt-12px"
            @current-change="loadRecords"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 当前注入预览（80×90mm 尺寸校准） -->
    <el-dialog v-model="previewVisible" title="标签打印预览（80×90mm）" width="420px">
      <div class="preview-stage">
        <div class="label-canvas print-target" :style="canvasStyle">
          <div v-for="el in previewElements" :key="el.id" :style="elementStyle(el)" class="canvas-element">
            <div v-if="el.type === 'TEXT'" class="el-text" :style="{ fontSize: `${el.fontSize || 10}px`, textAlign: el.align || 'left' }">
              {{ el.value ?? (el.field ? `[${el.field}]` : el.text) }}
            </div>
            <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src" alt="图片" />
            <div v-else-if="el.type === 'BARCODE'" class="el-barcode"><span class="barcode-bars" /><span class="barcode-text">{{ el.value || el.field }}</span></div>
            <div v-else class="el-qrcode"><span class="qrcode-grid" /><span class="barcode-text">{{ el.value || el.field }}</span></div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">取消</el-button>
        <el-button type="primary" @click="handlePrint">打印</el-button>
      </template>
    </el-dialog>

    <!-- 历史快照详情 -->
    <el-dialog v-model="snapshotVisible" title="打印记录快照（历史不被改写，INV-9）" width="720px">
      <el-descriptions :column="2" border size="small" class="mb-12px">
        <el-descriptions-item label="记录ID">{{ snapshot?.id }}</el-descriptions-item>
        <el-descriptions-item label="任务ID">{{ snapshot?.printJobId }}</el-descriptions-item>
        <el-descriptions-item label="打印份数">{{ snapshot?.printCount }}</el-descriptions-item>
        <el-descriptions-item label="操作人">{{ snapshot?.operator }}</el-descriptions-item>
        <el-descriptions-item label="打印时间">{{ snapshot?.printTime }}</el-descriptions-item>
      </el-descriptions>
      <div class="text-13px font-bold mb-4px">模板 JSON 快照</div>
      <el-input :model-value="snapshot?.templateSnapshot" type="textarea" :rows="5" readonly />
      <div class="text-13px font-bold mt-12px mb-4px">注入后数据快照</div>
      <el-input :model-value="snapshot?.dataSnapshot" type="textarea" :rows="6" readonly />
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { LabelTemplateApi, LABEL_WIDTH_MM, LABEL_HEIGHT_MM, type LabelTemplateResp, type LabelTemplateJson } from '@/api/fruit/labelTemplate'
import { LabelPrintApi, type FruitPrintJobResp, type FruitPrintRecordResp } from '@/api/fruit/labelPrint'
import { PX_PER_MM } from '../labelDesigner/labelDesignerUtils'

defineOptions({ name: 'FruitLabelPrint' })

const templates = ref<LabelTemplateResp[]>([])
const form = reactive({
  templateId: undefined as number | undefined,
  bizId: undefined as number | undefined,
  printCount: 1,
  dataJson: '{}'
})
const batchForm = reactive({ bizIdsText: '' })
const submitting = ref(false)
const loading = ref(false)
const activeTab = ref('job')
const jobs = ref<FruitPrintJobResp[]>([])
const jobTotal = ref(0)
const jobQuery = reactive({ pageNo: 1, pageSize: 20 })
const records = ref<FruitPrintRecordResp[]>([])
const recordTotal = ref(0)
const recordQuery = reactive({ pageNo: 1, pageSize: 20 })
const previewVisible = ref(false)
const previewElements = ref<any[]>([])
const snapshotVisible = ref(false)
const snapshot = ref<FruitPrintRecordResp | null>(null)

const canvasStyle = {
  width: `${LABEL_WIDTH_MM * PX_PER_MM}px`,
  height: `${LABEL_HEIGHT_MM * PX_PER_MM}px`
}
function elementStyle(el: any) {
  return {
    left: `${el.x * PX_PER_MM}px`,
    top: `${el.y * PX_PER_MM}px`,
    width: `${el.w * PX_PER_MM}px`,
    height: `${el.h * PX_PER_MM}px`
  }
}

function parseData(): Record<string, any> {
  if (!form.dataJson.trim()) return {}
  return JSON.parse(form.dataJson)
}

async function loadTemplates() {
  const res = await LabelTemplateApi.getPage({ pageNo: 1, pageSize: 100, status: 'ENABLED' })
  templates.value = res?.list || []
}

async function loadTemplateJson() {
  if (!form.templateId) return
  const res = await LabelTemplateApi.getTemplate(form.templateId)
  const parsed = JSON.parse(res.templateJson || '{}') as LabelTemplateJson
  const data = parseData()
  previewElements.value = (parsed.elements || []).map((el) => ({ ...el, value: el.field ? data[el.field] : undefined }))
}

function validateForm() {
  if (!form.templateId) {
    ElMessage.warning('请选择标签模板')
    return false
  }
  try {
    parseData()
  } catch {
    ElMessage.error('动态字段 JSON 格式错误')
    return false
  }
  return true
}

async function printSingle() {
  if (!validateForm()) return
  submitting.value = true
  try {
    await loadTemplateJson()
    const job = await LabelPrintApi.createJob({
      templateId: form.templateId,
      bizId: form.bizId,
      printCount: form.printCount,
      data: parseData()
    })
    ElMessage.success(`打印任务已创建（模板 v${job.templateVersion}，快照已冻结）`)
    previewVisible.value = true
    await loadJobs()
  } finally {
    submitting.value = false
  }
}

async function printBatch() {
  if (!validateForm()) return
  const bizIds = batchForm.bizIdsText.split(/[,，\s]+/).map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0)
  if (!bizIds.length) {
    ElMessage.warning('请输入有效的单据 ID 列表')
    return
  }
  submitting.value = true
  try {
    const jobsCreated = await LabelPrintApi.batchCreateJob({
      templateId: form.templateId,
      bizIds,
      printCount: form.printCount,
      data: parseData()
    })
    ElMessage.success(`已批量创建 ${jobsCreated?.length || bizIds.length} 个打印任务`)
    await loadJobs()
  } finally {
    submitting.value = false
  }
}

async function loadJobs() {
  loading.value = true
  try {
    const res = await LabelPrintApi.pageJob(jobQuery)
    jobs.value = res?.list || []
    jobTotal.value = res?.total || 0
  } finally {
    loading.value = false
  }
}

async function loadRecords() {
  loading.value = true
  try {
    const res = await LabelPrintApi.pageRecord(recordQuery)
    records.value = res?.list || []
    recordTotal.value = res?.total || 0
  } finally {
    loading.value = false
  }
}

function handlePrint() {
  window.print()
}

async function showJobSnapshot(jobId: number) {
  const res = await LabelPrintApi.pageRecord({ printJobId: jobId, pageNo: 1, pageSize: 10 })
  const first = res?.list?.[0]
  if (!first) {
    ElMessage.warning('该任务暂无快照记录')
    return
  }
  await showSnapshotDetail(first)
}

async function showSnapshotDetail(row: FruitPrintRecordResp) {
  snapshot.value = await LabelPrintApi.getRecord(row.id)
  snapshotVisible.value = true
}

onMounted(async () => {
  await loadTemplates()
  if (templates.value.length > 0) {
    form.templateId = templates.value[0].id
    await loadTemplateJson()
  }
  await loadJobs()
  await loadRecords()
})
</script>

<style scoped>
.label-print-page { padding: 12px; }
.preview-stage { display: flex; justify-content: center; padding: 16px; background: #eef0f3; }
.label-canvas { position: relative; background: #fff; border: 1px solid #909399; }
.canvas-element { position: absolute; box-sizing: border-box; overflow: hidden; border: 1px solid transparent; }
.el-text { width: 100%; height: 100%; display: flex; align-items: center; white-space: nowrap; color: #000; }
.el-image { width: 100%; height: 100%; object-fit: contain; }
.el-barcode, .el-qrcode { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #333; }
.barcode-bars { flex: 1; width: 80%; background: repeating-linear-gradient(90deg, #000 0 2px, #fff 2px 4px, #000 4px 5px, #fff 5px 8px); }
.qrcode-grid { flex: 1; width: 70%; margin: 2px; background: repeating-conic-gradient(#000 0 25%, #fff 0 50%) 50% / 6px 6px; }
.barcode-text { font-size: 9px; line-height: 12px; }
</style>

<style>
@media print {
  body * { visibility: hidden !important; }
  .label-canvas.print-target, .label-canvas.print-target * { visibility: visible !important; }
  .label-canvas.print-target { position: absolute; left: 0; top: 0; border: none; }
  @page { size: 80mm 90mm; margin: 0; }
}
</style>

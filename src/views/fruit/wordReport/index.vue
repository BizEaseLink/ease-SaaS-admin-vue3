<!--
  FE-8.4 PC Word 检验报告页
  选择报告对象 → 调用后端生成 .docx 下载（INV-17 金额权限由服务端分离），
  报告内容预览/打印复用浏览器打印。
-->
<template>
  <div class="word-report-page">
    <el-card shadow="never" class="mb-12px">
      <template #header>检验报告字段填充</template>
      <el-form label-width="120px">
        <el-row :gutter="12">
          <el-col v-for="field in fields" :key="field" :span="8">
            <el-form-item :label="FIELD_LABELS[field] || field">
              <el-input v-model="formData[field]" :placeholder="field === 'amount' ? '无金额权限时自动留空' : `请输入 ${field}`" clearable />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item>
          <el-button type="primary" :loading="generating" @click="handleGenerate">
            <Icon icon="ep:download" /> 生成并下载 .docx
          </el-button>
          <el-button @click="showPreview">预览 / 打印</el-button>
          <span class="ml-12px text-12px text-#909399">
            报告模板可通过后端 fruit.word-report.template-path 替换为既有 .docx，占位符格式 {{ placeholderHint }}
          </span>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card v-if="previewVisible" shadow="never" class="report-preview print-target">
      <template #header>
        <div class="flex justify-between items-center">
          <span>成品检验报告（预览）</span>
          <el-button @click="handlePrint">打印</el-button>
        </div>
      </template>
      <h2 class="report-title">成品检验报告</h2>
      <p class="report-meta">报告编号：{{ formData.reportNo || '生成时自动编号' }}　检验日期：{{ formData.reportDate || today }}</p>
      <el-table :data="previewRows" border size="small" class="report-table">
        <el-table-column prop="label" label="项目" width="160" />
        <el-table-column prop="value" label="内容" />
      </el-table>
      <p class="report-footer">本报告由食品加工企业内部管理系统生成</p>
    </el-card>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { WordReportApi } from '@/api/fruit/wordReport'

defineOptions({ name: 'FruitWordReport' })

const FIELD_LABELS: Record<string, string> = {
  reportNo: '报告编号', reportDate: '检验日期', companyName: '企业名称',
  productName: '产品名称', productSku: '产品编码', batchNo: '生产批次',
  productionDate: '生产日期', expiryDate: '保质期至', sampleWeight: '抽样重量(kg)',
  inspectionResult: '检验结论', inspector: '检验员', reviewer: '审核人',
  remark: '备注', amount: '金额(内部)', unitPrice: '单价', totalAmount: '总金额'
}

const fields = ref<string[]>([])
const formData = reactive<Record<string, string>>({})
const generating = ref(false)
const previewVisible = ref(false)
const today = new Date().toISOString().slice(0, 10)
const placeholderHint = '{{field}}'

const previewRows = computed(() =>
  fields.value.map((f) => ({ label: FIELD_LABELS[f] || f, value: formData[f] || '-' }))
)

async function loadFields() {
  fields.value = (await WordReportApi.getTemplateFields()) || []
  fields.value.forEach((f) => {
    if (formData[f] === undefined) formData[f] = ''
  })
}

async function handleGenerate() {
  generating.value = true
  try {
    const payload: Record<string, any> = {}
    Object.entries(formData).forEach(([k, v]) => {
      if (v !== '' && v !== undefined && v !== null) payload[k] = v
    })
    await WordReportApi.generateReport(payload)
    ElMessage.success('检验报告已生成并下载')
  } catch (e: any) {
    ElMessage.error(e?.msg || e?.message || '生成检验报告失败')
  } finally {
    generating.value = false
  }
}

function showPreview() {
  previewVisible.value = true
}

function handlePrint() {
  window.print()
}

onMounted(() => {
  loadFields()
})
</script>

<style scoped>
.word-report-page { padding: 12px; }
.report-preview { max-width: 800px; margin: 0 auto; }
.report-title { text-align: center; font-size: 20px; font-weight: 600; margin: 8px 0 16px; }
.report-meta { font-size: 13px; color: #606266; margin-bottom: 12px; }
.report-table { margin-bottom: 16px; }
.report-footer { text-align: right; font-size: 12px; color: #909399; }
@media print {
  .word-report-page > .el-card:first-child { display: none !important; }
  .report-preview { border: none; box-shadow: none; }
  .report-preview :deep(.el-card__header) { display: none !important; }
  @page { size: A4; margin: 14mm; }
}
</style>

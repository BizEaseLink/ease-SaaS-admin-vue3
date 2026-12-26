<!--
  FE-8.2 PC 标签设计器
  80×90mm 热敏标签画布：元素拖拽/移动/缩放/对齐、文字/图片/条码/二维码、动态字段绑定、
  模板新建/复制/保存/版本追溯/预览（所见即所得 + 物理尺寸校准）。
  采用原生 Pointer Events + Vue3 响应式实现画布交互（KP-8：零新增画布库依赖，vite build 验证）。
-->
<template>
  <div class="label-designer-page">
    <el-card shadow="never" class="toolbar-card">
      <div class="toolbar">
        <el-select v-model="currentTemplateId" placeholder="选择标签模板" clearable filterable style="width: 220px" @change="onTemplateChange">
          <el-option v-for="t in templates" :key="t.id" :label="`${t.templateName} (${t.templateCode})`" :value="t.id" />
        </el-select>
        <el-button @click="newTemplate"><Icon icon="ep:plus" /> 新建空白</el-button>
        <el-button :disabled="!currentTemplateId" @click="copyTemplate"><Icon icon="ep:copy-document" /> 复制模板</el-button>
        <el-button type="primary" :loading="saving" @click="saveTemplate"><Icon icon="ep:check" /> 保存为新版本</el-button>
        <el-button :disabled="!currentTemplateId" @click="toggleStatus">
          {{ currentTemplate?.status === 'ENABLED' ? '停用' : '启用' }}
        </el-button>
        <el-button type="danger" plain :disabled="!currentTemplateId" @click="deleteTemplate">删除</el-button>
        <el-divider direction="vertical" />
        <span class="text-13px text-#606266">缩放</span>
        <el-select v-model="zoom" style="width: 90px">
          <el-option v-for="z in [0.75, 1, 1.25, 1.5]" :key="z" :label="`${Math.round(z * 100)}%`" :value="z" />
        </el-select>
        <el-button @click="openPreview">预览 80×90mm</el-button>
      </div>
    </el-card>

    <div class="designer-body">
      <!-- 左侧：元素与动态字段 -->
      <el-card shadow="never" class="side-card">
        <template #header>元素类型</template>
        <div class="palette">
          <el-button v-for="t in elementTypes" :key="t.type" size="small" @click="addElement(t.type)">
            <Icon :icon="t.icon" /> {{ t.label }}
          </el-button>
        </div>
        <el-divider />
        <div class="text-13px font-bold mb-8px">对齐（选中元素）</div>
        <div class="align-grid">
          <el-button v-for="a in alignActions" :key="a.action" size="small" :disabled="!selectedElement" @click="applyAlign(a.action)">
            {{ a.label }}
          </el-button>
        </div>
        <el-divider />
        <div class="text-13px font-bold mb-8px">可用动态字段</div>
        <div class="field-list">
          <span v-for="f in ALLOWED_LABEL_FIELDS" :key="f" class="field-chip" :title="FIELD_LABELS[f]">
            {{ FIELD_LABELS[f] || f }} <code>{{ fieldToken(f) }}</code>
          </span>
        </div>
      </el-card>

      <!-- 中间：80×90mm 画布 -->
      <el-card shadow="never" class="canvas-card">
        <template #header>
          <div class="canvas-header">
            <span>标签画布（80×90mm 热敏）</span>
            <span v-if="viewingHistoryVersion" class="text-12px text-#e6a23c">
              正在查看历史版本 v{{ viewingHistoryVersion }}（只读）
            </span>
            <span v-else class="text-12px text-#909399">拖拽移动 · 右下角缩放 · 点击选中</span>
          </div>
        </template>
        <div class="canvas-scroll">
          <div
            class="label-canvas"
            :style="canvasStyle"
            @pointerdown.self="clearSelection"
          >
            <div
              v-for="el in templateJson.elements"
              :key="el.id"
              class="canvas-element"
              :class="{ selected: selectedId === el.id, readonly: !!viewingHistoryVersion }"
              :style="elementStyle(el)"
              @pointerdown.stop="startDrag($event, el)"
            >
              <div v-if="el.type === 'TEXT'" class="el-text" :style="textStyle(el)">
                {{ el.field ? (FIELD_LABELS[el.field] || el.field) : el.text }}
              </div>
              <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src || placeholderImage" alt="图片" />
              <div v-else-if="el.type === 'BARCODE'" class="el-barcode">
                <span class="barcode-bars" />
                <span class="barcode-text">{{ el.field ? (FIELD_LABELS[el.field] || el.field) : '条码' }}</span>
              </div>
              <div v-else class="el-qrcode">
                <span class="qrcode-grid" />
                <span class="barcode-text">{{ el.field ? (FIELD_LABELS[el.field] || el.field) : '二维码' }}</span>
              </div>
              <span
                v-if="selectedId === el.id && !viewingHistoryVersion"
                class="resize-handle"
                @pointerdown.stop="startResize($event, el)"
              />
            </div>
          </div>
        </div>
      </el-card>

      <!-- 右侧：模板信息与属性面板 -->
      <el-card shadow="never" class="side-card">
        <template #header>模板与属性</template>
        <el-form label-width="80px" size="small">
          <el-form-item label="模板名称">
            <el-input v-model="form.templateName" :disabled="!!viewingHistoryVersion" />
          </el-form-item>
          <el-form-item label="模板编码">
            <el-input v-model="form.templateCode" :disabled="!!viewingHistoryVersion" />
          </el-form-item>
          <el-form-item label="变更说明">
            <el-input v-model="form.changeLog" placeholder="保存新版本时记录" :disabled="!!viewingHistoryVersion" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="form.remark" :disabled="!!viewingHistoryVersion" />
          </el-form-item>
        </el-form>

        <el-divider content-position="left">元素属性</el-divider>
        <div v-if="!selectedElement" class="text-13px text-#909399">请在画布中选中一个元素</div>
        <el-form v-else label-width="68px" size="small">
          <el-form-item label="类型">{{ selectedElement.type }}</el-form-item>
          <el-form-item label="X / Y (mm)">
            <div class="inline-fields">
              <el-input-number v-model="selectedElement.x" :min="0" :max="LABEL_WIDTH_MM" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
              <el-input-number v-model="selectedElement.y" :min="0" :max="LABEL_HEIGHT_MM" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
            </div>
          </el-form-item>
          <el-form-item label="宽 / 高 (mm)">
            <div class="inline-fields">
              <el-input-number v-model="selectedElement.w" :min="1" :max="LABEL_WIDTH_MM" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
              <el-input-number v-model="selectedElement.h" :min="1" :max="LABEL_HEIGHT_MM" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
            </div>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'TEXT'" label="固定文本">
            <el-input v-model="selectedElement.text" :disabled="!!selectedElement.field" @change="onPropChange" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'IMAGE'" label="图片地址">
            <el-input v-model="selectedElement.src" placeholder="/logo.png" @change="onPropChange" />
          </el-form-item>
          <el-form-item label="绑定字段">
            <el-select v-model="selectedElement.field" clearable placeholder="不绑定（固定内容）" @change="onPropChange">
              <el-option v-for="f in ALLOWED_LABEL_FIELDS" :key="f" :label="FIELD_LABELS[f] || f" :value="f" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'TEXT'" label="字号">
            <el-input-number v-model="selectedElement.fontSize" :min="6" :max="32" size="small" />
          </el-form-item>
          <el-form-item>
            <el-button type="danger" plain size="small" @click="removeElement">删除元素</el-button>
          </el-form-item>
        </el-form>

        <el-divider content-position="left">版本历史</el-divider>
        <el-table :data="versions" size="small" max-height="200" @row-click="onVersionClick">
          <el-table-column prop="version" label="版本" width="60" />
          <el-table-column prop="changeLog" label="变更说明" show-overflow-tooltip />
          <el-table-column prop="createTime" label="时间" width="140" show-overflow-tooltip />
        </el-table>
        <el-button v-if="viewingHistoryVersion" size="small" class="mt-8px" @click="backToCurrentVersion">返回当前版本</el-button>
      </el-card>
    </div>

    <!-- 80×90mm 所见即所得预览 -->
    <el-dialog v-model="previewVisible" title="标签预览（80×90mm 物理尺寸校准）" width="460px">
      <div class="preview-stage">
        <div class="label-canvas preview-canvas print-target" :style="{ width: `${LABEL_WIDTH_MM * PX_PER_MM}px`, height: `${LABEL_HEIGHT_MM * PX_PER_MM}px` }">
          <div v-for="el in templateJson.elements" :key="el.id" :style="elementStyle(el, 1)" class="canvas-element readonly">
            <div v-if="el.type === 'TEXT'" class="el-text" :style="textStyle(el)">
              {{ el.field ? `[${FIELD_LABELS[el.field] || el.field}]` : el.text }}
            </div>
            <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src || placeholderImage" alt="图片" />
            <div v-else-if="el.type === 'BARCODE'" class="el-barcode"><span class="barcode-bars" /><span class="barcode-text">{{ el.field ? FIELD_LABELS[el.field] || el.field : '条码' }}</span></div>
            <div v-else class="el-qrcode"><span class="qrcode-grid" /><span class="barcode-text">{{ el.field ? FIELD_LABELS[el.field] || el.field : '二维码' }}</span></div>
          </div>
        </div>
      </div>
      <p class="text-12px text-#909399 mt-8px">
        打印时请使用 80×90mm 热敏标签纸，浏览器打印缩放选择 100%、关闭页眉页脚。
      </p>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button type="primary" @click="printPreview">打印预览</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  LabelTemplateApi,
  LABEL_WIDTH_MM,
  LABEL_HEIGHT_MM,
  type LabelElement,
  type LabelElementType,
  type LabelTemplateJson,
  type LabelTemplateResp,
  type LabelTemplateVersionResp
} from '@/api/fruit/labelTemplate'
import {
  ALLOWED_LABEL_FIELDS,
  FIELD_LABELS,
  PX_PER_MM,
  alignElement,
  clampElement,
  cloneTemplateJson,
  createBlankTemplate,
  createElement,
  validateTemplateJson,
  type AlignAction
} from './labelDesignerUtils'

defineOptions({ name: 'FruitLabelDesigner' })

const placeholderImage =
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="#f0f2f5"/><text x="30" y="24" text-anchor="middle" fill="#909399" font-size="10">LOGO</text></svg>')

const elementTypes: { type: LabelElementType; label: string; icon: string }[] = [
  { type: 'TEXT', label: '文字', icon: 'ep:edit' },
  { type: 'IMAGE', label: '图片', icon: 'ep:picture' },
  { type: 'BARCODE', label: '条码', icon: 'ep:menu' },
  { type: 'QRCODE', label: '二维码', icon: 'ep:grid' }
]

const alignActions: { action: AlignAction; label: string }[] = [
  { action: 'left', label: '左对齐' },
  { action: 'center-h', label: '水平居中' },
  { action: 'right', label: '右对齐' },
  { action: 'top', label: '顶对齐' },
  { action: 'center-v', label: '垂直居中' },
  { action: 'bottom', label: '底对齐' }
]

const templates = ref<LabelTemplateResp[]>([])
const versions = ref<LabelTemplateVersionResp[]>([])
const currentTemplateId = ref<number | undefined>(undefined)
const currentTemplate = computed(() => templates.value.find((t) => t.id === currentTemplateId.value))
const viewingHistoryVersion = ref<number | null>(null)
const form = reactive({
  templateName: '',
  templateCode: '',
  changeLog: '',
  remark: ''
})
const templateJson = reactive<LabelTemplateJson>(createBlankTemplate())
const selectedId = ref<string | null>(null)
const selectedElement = computed(() => templateJson.elements.find((e) => e.id === selectedId.value) || null)
const zoom = ref(1)
const saving = ref(false)
const previewVisible = ref(false)

function fieldToken(field: string): string {
  return '{' + '{' + field + '}' + '}'
}

const canvasStyle = computed(() => ({
  width: `${LABEL_WIDTH_MM * PX_PER_MM * zoom.value}px`,
  height: `${LABEL_HEIGHT_MM * PX_PER_MM * zoom.value}px`
}))

function elementStyle(el: LabelElement, scale = zoom.value) {
  return {
    left: `${el.x * PX_PER_MM * scale}px`,
    top: `${el.y * PX_PER_MM * scale}px`,
    width: `${el.w * PX_PER_MM * scale}px`,
    height: `${el.h * PX_PER_MM * scale}px`
  }
}

function textStyle(el: LabelElement) {
  return {
    fontSize: `${(el.fontSize || 10) * zoom.value}px`,
    textAlign: el.align || 'left',
    fontWeight: el.fontWeight || 'normal'
  }
}

async function loadTemplates() {
  const res = await LabelTemplateApi.getPage({ pageNo: 1, pageSize: 100 })
  templates.value = res?.list || []
}

async function loadVersions(templateId: number) {
  versions.value = (await LabelTemplateApi.getVersionList(templateId)) || []
}

function applyTemplateJson(jsonStr?: string) {
  const parsed = jsonStr ? (JSON.parse(jsonStr) as LabelTemplateJson) : createBlankTemplate()
  templateJson.width = parsed.width ?? LABEL_WIDTH_MM
  templateJson.height = parsed.height ?? LABEL_HEIGHT_MM
  templateJson.elements = (parsed.elements || []).map((e) => ({ ...e }))
  selectedId.value = null
}

async function onTemplateChange(id?: number) {
  viewingHistoryVersion.value = null
  if (!id) {
    Object.assign(form, { templateName: '', templateCode: '', changeLog: '', remark: '' })
    applyTemplateJson()
    versions.value = []
    return
  }
  const res = await LabelTemplateApi.getTemplate(id)
  Object.assign(form, {
    templateName: res.templateName,
    templateCode: res.templateCode,
    changeLog: '',
    remark: res.remark || ''
  })
  applyTemplateJson(res.templateJson)
  await loadVersions(id)
}

function onVersionClick(row: LabelTemplateVersionResp) {
  if (!currentTemplate.value) return
  viewingHistoryVersion.value = row.version === currentTemplate.value.currentVersion ? null : row.version
  applyTemplateJson(row.templateJson)
}

function backToCurrentVersion() {
  viewingHistoryVersion.value = null
  onTemplateChange(currentTemplateId.value)
}

function newTemplate() {
  currentTemplateId.value = undefined
  viewingHistoryVersion.value = null
  Object.assign(form, { templateName: '', templateCode: '', changeLog: '初始版本', remark: '' })
  applyTemplateJson()
  versions.value = []
}

async function copyTemplate() {
  if (!currentTemplate.value) return
  const name = await ElMessageBox.prompt('请输入新模板名称', '复制标签模板', {
    inputValue: `${currentTemplate.value.templateName} - 副本`
  }).then((r) => r.value).catch(() => null)
  if (!name) return
  const code = await ElMessageBox.prompt('请输入新模板编码（唯一）', '复制标签模板', {
    inputValue: `${currentTemplate.value.templateCode}_COPY`
  }).then((r) => r.value).catch(() => null)
  if (!code) return
  const newId = await LabelTemplateApi.copyTemplate({
    sourceId: currentTemplate.value.id,
    templateName: name,
    templateCode: code
  })
  await loadTemplates()
  currentTemplateId.value = newId
  await onTemplateChange(newId)
  ElMessage.success('复制成功')
}

function addElement(type: LabelElementType) {
  if (viewingHistoryVersion.value) return
  const el = createElement(type, templateJson.elements.length)
  templateJson.elements.push(el)
  selectedId.value = el.id
}

function clearSelection() {
  selectedId.value = null
}

function removeElement() {
  if (!selectedId.value || viewingHistoryVersion.value) return
  templateJson.elements = templateJson.elements.filter((e) => e.id !== selectedId.value)
  selectedId.value = null
}

function onPropChange() {
  if (!selectedElement.value || viewingHistoryVersion.value) return
  Object.assign(selectedElement.value, clampElement(selectedElement.value, templateJson.width, templateJson.height))
}

function applyAlign(action: AlignAction) {
  if (!selectedElement.value || viewingHistoryVersion.value) return
  Object.assign(selectedElement.value, alignElement(selectedElement.value, action, templateJson.width, templateJson.height))
}

/** 拖拽移动（Pointer Events，按 0.1mm 吸附） */
function startDrag(event: PointerEvent, el: LabelElement) {
  if (viewingHistoryVersion.value) return
  selectedId.value = el.id
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  const startX = event.clientX
  const startY = event.clientY
  const originX = el.x
  const originY = el.y
  const scale = PX_PER_MM * zoom.value
  const onMove = (ev: PointerEvent) => {
    const dx = (ev.clientX - startX) / scale
    const dy = (ev.clientY - startY) / scale
    Object.assign(el, clampElement({ ...el, x: originX + dx, y: originY + dy }, templateJson.width, templateJson.height))
  }
  const onUp = () => {
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', onUp)
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', onUp)
}

/** 右下角缩放 */
function startResize(event: PointerEvent, el: LabelElement) {
  if (viewingHistoryVersion.value) return
  const target = (event.currentTarget as HTMLElement).parentElement as HTMLElement
  target.setPointerCapture(event.pointerId)
  const startX = event.clientX
  const startY = event.clientY
  const originW = el.w
  const originH = el.h
  const scale = PX_PER_MM * zoom.value
  const onMove = (ev: PointerEvent) => {
    const dw = (ev.clientX - startX) / scale
    const dh = (ev.clientY - startY) / scale
    Object.assign(el, clampElement({ ...el, w: originW + dw, h: originH + dh }, templateJson.width, templateJson.height))
  }
  const onUp = () => {
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', onUp)
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', onUp)
}

async function saveTemplate() {
  if (!form.templateName || !form.templateCode) {
    ElMessage.warning('请填写模板名称与编码')
    return
  }
  const jsonStr = cloneTemplateJson(JSON.stringify(templateJson))
  const localError = validateTemplateJson(templateJson)
  if (localError) {
    ElMessage.error(localError)
    return
  }
  saving.value = true
  try {
    await LabelTemplateApi.validateJson(jsonStr)
    const payload = {
      id: currentTemplateId.value,
      templateName: form.templateName,
      templateCode: form.templateCode,
      sizeWidth: templateJson.width,
      sizeHeight: templateJson.height,
      remark: form.remark,
      changeLog: form.changeLog || '模板设计变更',
      templateJson: jsonStr
    }
    if (currentTemplateId.value) {
      await LabelTemplateApi.updateTemplate(payload)
    } else {
      currentTemplateId.value = await LabelTemplateApi.createTemplate(payload)
    }
    await loadTemplates()
    await onTemplateChange(currentTemplateId.value)
    ElMessage.success('保存成功，已生成新版本')
  } finally {
    saving.value = false
  }
}

async function toggleStatus() {
  if (!currentTemplate.value) return
  const next = currentTemplate.value.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'
  await LabelTemplateApi.updateStatus({ id: currentTemplate.value.id, status: next })
  await loadTemplates()
  await onTemplateChange(currentTemplate.value.id)
  ElMessage.success(next === 'ENABLED' ? '已启用' : '已停用')
}

async function deleteTemplate() {
  if (!currentTemplate.value) return
  await ElMessageBox.confirm(`确认删除标签模板「${currentTemplate.value.templateName}」？`, '提示', { type: 'warning' })
  await LabelTemplateApi.deleteTemplate(currentTemplate.value.id)
  currentTemplateId.value = undefined
  await loadTemplates()
  newTemplate()
  ElMessage.success('删除成功')
}

function openPreview() {
  const err = validateTemplateJson(templateJson)
  if (err) {
    ElMessage.error(err)
    return
  }
  previewVisible.value = true
}

function printPreview() {
  window.print()
}

onMounted(async () => {
  await loadTemplates()
  if (templates.value.length > 0) {
    currentTemplateId.value = templates.value[0].id
    await onTemplateChange(currentTemplateId.value)
  } else {
    newTemplate()
  }
})
</script>

<style scoped>
.label-designer-page { padding: 12px; }
.toolbar-card { margin-bottom: 12px; }
.toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.designer-body { display: grid; grid-template-columns: 240px minmax(420px, 1fr) 300px; gap: 12px; align-items: start; }
.canvas-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.canvas-scroll { display: flex; justify-content: center; padding: 20px; overflow: auto; background: #eef0f3; }
.label-canvas { position: relative; background: #fff; border: 1px dashed #909399; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12); flex-shrink: 0; }
.canvas-element { position: absolute; box-sizing: border-box; border: 1px solid transparent; cursor: move; user-select: none; overflow: hidden; }
.canvas-element:hover { border-color: #409eff; }
.canvas-element.selected { border: 1px solid #409eff; background: rgba(64, 158, 255, 0.05); }
.canvas-element.readonly { cursor: default; }
.resize-handle { position: absolute; right: -4px; bottom: -4px; width: 9px; height: 9px; background: #409eff; border: 1px solid #fff; cursor: nwse-resize; }
.el-text { width: 100%; height: 100%; display: flex; align-items: center; white-space: nowrap; color: #000; }
.el-image { width: 100%; height: 100%; object-fit: contain; }
.el-barcode, .el-qrcode { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #333; }
.barcode-bars { flex: 1; width: 80%; background: repeating-linear-gradient(90deg, #000 0 2px, #fff 2px 4px, #000 4px 5px, #fff 5px 8px); }
.qrcode-grid { flex: 1; width: 70%; margin: 2px; background: repeating-conic-gradient(#000 0 25%, #fff 0 50%) 50% / 6px 6px; }
.barcode-text { font-size: 9px; color: #000; line-height: 12px; }
.palette, .align-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.field-list { display: flex; flex-wrap: wrap; gap: 4px; max-height: 220px; overflow: auto; }
.field-chip { font-size: 11px; padding: 2px 5px; background: #f4f4f5; border-radius: 2px; }
.field-chip code { font-size: 10px; color: #909399; }
.inline-fields { display: flex; gap: 6px; }
.inline-fields :deep(.el-input-number) { width: 100px; }
.preview-stage { display: flex; justify-content: center; padding: 16px; background: #eef0f3; }
.preview-canvas { border-style: solid; }
</style>

<!-- 打印样式需命中 teleport 到 body 的预览对话框，使用全局作用域 -->
<style>
@media print {
  body * { visibility: hidden !important; }
  .label-canvas.print-target, .label-canvas.print-target * { visibility: visible !important; }
  .label-canvas.print-target { position: absolute; left: 0; top: 0; border: none; box-shadow: none; }
  .label-canvas.print-target .canvas-element { border-color: transparent !important; }
  @page { size: 80mm 90mm; margin: 0; }
}
</style>

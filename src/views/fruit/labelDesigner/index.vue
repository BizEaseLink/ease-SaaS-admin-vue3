<!--
  FE-8.2 PC 标签设计器
  80×90mm 热敏标签画布：元素拖拽/移动/缩放/对齐/旋转/翻转/图层、文字/图片/条码/二维码/线段/形状、
  动态字段拖入绑定、本地图片直选、模板新建/复制/保存/版本追溯/预览（所见即所得 + 物理尺寸校准）。
  采用原生 Pointer Events + Vue3 响应式实现画布交互（KP-8：零新增画布库依赖，vite build 验证）。
-->
<template>
  <div class="label-designer-page">
    <!-- 顶部 PS 式两层导航：一级/二级菜单 + 纯图标工具栏（悬停提示） -->
    <el-card shadow="never" class="toolbar-card" body-style="padding: 0">
      <DesignerMenuBar
        :biz-type="form.bizType"
        :current-template-id="currentTemplateId"
        :current-template="currentTemplate"
        :templates="templates"
        :is-dirty="isDirty"
        :is-read-only="!!viewingHistoryVersion"
        :has-selection="selectedIds.length > 0"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :has-clipboard="elementClipboard.length > 0"
        :can-paste="elementClipboard.length > 0"
        @new="newTemplate"
        @save="saveTemplate"
        @copy-template="copyTemplate"
        @toggle-status="toggleStatus"
        @delete-template="deleteTemplate"
        @close="closeDesigner"
        @undo="undo"
        @redo="redo"
        @copy-elements="copyElements"
        @paste-elements="pasteElements"
        @select-all="selectAll"
        @delete-selected="removeSelected"
        @preview="openPreview"
        @set-size="onMenuSizeChange"
        @set-zoom="(z: number) => (userZoom = z)"
        @biz-type="onBizTypeChange"
        @select-template="onTemplateSelect"
        @back-current="backToCurrentVersion"
        @shortcuts="showShortcuts"
      />
      <DesignerIconToolbar
        :disabled="!!viewingHistoryVersion"
        :has-template="!!currentTemplateId"
        :has-selection="selectedIds.length > 0"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :can-paste="elementClipboard.length > 0"
        :width="templateJson.width"
        :height="templateJson.height"
        :zoom="zoom"
        :size-preset="sizePreset"
        @new="newTemplate"
        @save="saveTemplate"
        @copy-template="copyTemplate"
        @undo="undo"
        @redo="redo"
        @copy-elements="copyElements"
        @paste-elements="pasteElements"
        @select-all="selectAll"
        @delete-selected="removeSelected"
        @set-size="onMenuSizeChange"
        @set-zoom="(z: number) => (userZoom = z)"
        @preview="openPreview"
      />
      <div v-if="sizePreset === 'custom'" class="custom-size-row">
        <span class="text-12px text-[var(--el-text-color-secondary)]">自定义画布</span>
        <el-input-number v-model="customWidth" :min="20" :max="MAX_LABEL_WIDTH_MM" :step="10" size="small" controls-position="right" :disabled="!!viewingHistoryVersion" @change="applyCanvasSize(); recordSnapshot()" />
        <span>×</span>
        <el-input-number v-model="customHeight" :min="20" :max="MAX_LABEL_HEIGHT_MM" :step="10" size="small" controls-position="right" :disabled="!!viewingHistoryVersion" @change="applyCanvasSize(); recordSnapshot()" />
        <span class="text-12px text-[var(--el-text-color-secondary)]">mm</span>
      </div>
    </el-card>

    <div class="designer-body">
      <!-- 左侧：元素、布局与动态字段（独立滚动，不弹窗以免丢失选中） -->
      <el-card shadow="never" class="side-card left-editor">
        <template #header>元素类型</template>
        <div class="palette">
          <el-button
            v-for="t in ELEMENT_TYPES"
            :key="t.type"
            size="small"
            :disabled="!!viewingHistoryVersion"
            :title="`添加${t.label}`"
            @click="addElement(t.type, $event)"
          >
            <Icon :icon="t.icon" /> {{ t.label }}
          </el-button>
        </div>
        <el-divider />
        <QuickLayoutPanel
          :disabled="!selectedIds.length || !!viewingHistoryVersion"
          :can-select-all="!!templateJson.elements.length"
          :active-layout="activeLayout"
          @action="applyLayout"
          @transform="onTransform"
          @select-all="selectAll"
          @delete="removeSelected"
        />
        <el-divider />
        <div class="text-13px font-bold mb-8px">可用动态字段</div>
        <div class="text-12px text-[var(--el-text-color-secondary)] mb-8px">
          {{ form.bizType ? `${getBizTypeLabel(form.bizType)}字段 · 拖入画布或点击添加` : '请先在顶部选择单据类型' }}
        </div>
        <div v-if="!form.bizType" class="field-empty">选择单据类型后显示该单据可用字段</div>
        <div v-else>
          <div v-for="group in fieldGroups" :key="group.title" class="field-group">
            <div class="field-group-title">{{ group.title }}</div>
            <div class="field-list">
              <span
                v-for="f in group.fields"
                :key="f"
                class="field-chip"
                :class="{ 'field-chip-disabled': !!viewingHistoryVersion }"
                draggable="true"
                :title="`拖拽到画布添加，或点击快速添加：${getFieldLabel(f, form.bizType)}`"
                @dragstart="onFieldDragStart($event, f)"
                @click="addFieldElement(f)"
              >
                {{ getFieldLabel(f, form.bizType) }}：<code>{{ fieldToken(f) }}</code>
              </span>
            </div>
          </div>
        </div>
      </el-card>

      <!-- 中间：默认自适应不滚动，仅手动放大或大尺寸画布时按需滚动 -->
      <el-card shadow="never" class="canvas-card" body-style="padding: 0">
        <template #header>
          <div class="canvas-header">
            <span>标签画布（{{ templateJson.width }}×{{ templateJson.height }}mm）</span>
            <span v-if="viewingHistoryVersion" class="text-12px text-#e6a23c">
              正在查看历史版本 v{{ viewingHistoryVersion }}（只读）
            </span>
            <span v-else class="text-12px text-[var(--el-text-color-secondary)]">
              拖拽移动 · 右下角缩放 · 点击选中 · 字段可拖入
            </span>
          </div>
        </template>
        <div ref="canvasContainerRef" class="canvas-scroll" :class="{ 'canvas-overflow': canvasOverflow }" @pointerdown="blurActiveFormControl">
          <div
            class="label-canvas"
            :class="{ 'canvas-drag-over': dragOver }"
            :style="canvasStyle"
            @pointerdown.self="clearSelection"
            @dragover.prevent="dragOver = !viewingHistoryVersion"
            @dragleave="dragOver = false"
            @drop.prevent="onCanvasDrop"
          >
            <div
              v-for="(el, index) in templateJson.elements"
              :key="el.id"
              class="canvas-element"
              :class="{
                selected: selectedIds.includes(el.id),
                readonly: !!viewingHistoryVersion,
                editing: editingId === el.id
              }"
              :style="elementStyle(el, index)"
              @pointerdown.stop="startDrag($event, el, $event.shiftKey || $event.metaKey || $event.ctrlKey)"
              @dblclick.stop="onElementDblClick(el)"
            >
              <div
                v-if="el.type === 'TEXT' && editingId === el.id"
                :ref="(node) => setTextEditorRef(el.id, node)"
                class="el-text el-text-editor"
                :style="textStyle(el)"
                contenteditable="true"
                spellcheck="false"
                @pointerdown.stop
                @keydown.stop="onTextEditorKeydown($event)"
                @blur="commitTextEdit(true)"
              ></div>
              <div v-else-if="el.type === 'TEXT'" class="el-text" :style="textStyle(el)">
                {{ el.field ? (resolveFieldLabel(el.field, templateJson.manualFields, form.bizType)) : el.text }}
              </div>
              <div v-else-if="el.type === 'FORM'" class="el-form-field">
                <span class="el-form-label" :style="formLabelStyle(el)">{{ resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) }}</span>
                <span class="el-form-colon" :style="formLabelStyle(el)">：</span>
                <span class="el-form-value" :style="formValueStyle(el)">待填写</span>
              </div>
              <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src || placeholderImage" alt="图片" />
              <div v-else-if="el.type === 'BARCODE'" class="el-barcode">
                <LabelCodeGraphic
                  type="BARCODE"
                  :value="el.value || ''"
                  :caption="el.field ? resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) : (el.value || '条码')"
                />
              </div>
              <div v-else-if="el.type === 'QRCODE'" class="el-qrcode">
                <LabelCodeGraphic
                  type="QRCODE"
                  :value="el.value || ''"
                  :caption="el.field ? resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) : (el.value || '二维码')"
                />
              </div>
              <div v-else-if="el.type === 'LINE'" class="el-line-hit">
                <div class="el-line" :style="lineStyle(el)"></div>
              </div>
              <div v-else :class="el.type === 'ELLIPSE' ? 'el-ellipse' : 'el-rect'" :style="shapeStyle(el)"></div>

              <span
                v-if="selectedIds.includes(el.id) && selectedIds.length === 1 && !viewingHistoryVersion"
                class="resize-handle"
                @pointerdown.stop="startResize($event, el)"
              ></span>
            </div>
          </div>
        </div>
      </el-card>

      <!-- 右侧：模板信息与属性面板 -->
      <el-card shadow="never" class="side-card">
        <template #header>模板与属性</template>
        <el-form label-width="80px" size="small">
          <el-form-item label="单据类型">
            <el-input :model-value="getBizTypeLabel(form.bizType)" readonly />
          </el-form-item>
          <el-form-item label="模板名称">
            <el-input v-model="form.templateName" :disabled="!!viewingHistoryVersion" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item label="模板编码">
            <el-input v-model="form.templateCode" placeholder="不填则按编码规则自动生成" :disabled="!!viewingHistoryVersion" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item label="变更说明">
            <el-input v-model="form.changeLog" placeholder="保存新版本时记录" :disabled="!!viewingHistoryVersion" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="form.remark" :disabled="!!viewingHistoryVersion" @change="recordSnapshot" />
          </el-form-item>
        </el-form>

        <!-- 仅选中表单元素时显示表单修改，且只显示当前绑定的那一项 -->
        <template v-if="selectedElement?.type === 'FORM'">
          <el-divider content-position="left">表单修改</el-divider>
          <div v-if="!activeManualField" class="text-13px text-[var(--el-text-color-secondary)]">
            请为该表单元素选择表单项
          </div>
          <div v-else :key="activeManualField.id" class="manual-edit-card manual-edit-card-active">
            <div class="mf-header">
              <span class="mf-title">表单项：{{ activeManualField.label || '未命名' }}</span>
              <el-button
                link
                type="danger"
                size="small"
                :disabled="!!viewingHistoryVersion"
                title="删除该表单项"
                @click="onManualFieldRemove(activeManualField.id)"
              >
                <Icon icon="mdi:trash-can-outline" />
              </el-button>
            </div>
            <el-form label-width="68px" size="small">
              <el-form-item label="切换表单项">
                <el-select
                  :model-value="selectedElement.field"
                  :disabled="!!viewingHistoryVersion"
                  @update:model-value="onSelectedFormFieldChange"
                >
                  <el-option
                    v-for="mf in templateJson.manualFields || []"
                    :key="MANUAL_FIELD_PREFIX + mf.id"
                    :label="mf.label"
                    :value="MANUAL_FIELD_PREFIX + mf.id"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="label">
                <el-input
                  :model-value="activeManualField.label"
                  :disabled="!!viewingHistoryVersion"
                  placeholder="打印表单左侧标题"
                  @update:model-value="(v: string) => onManualFieldUpdate(activeManualField.id, { label: v })"
                  @change="recordSnapshot"
                />
              </el-form-item>
              <el-form-item label="输入类型">
                <el-select
                  :model-value="activeManualField.control"
                  :disabled="!!viewingHistoryVersion"
                  @update:model-value="(v: ManualControlType) => onManualFieldUpdate(activeManualField.id, { control: v })"
                  @change="recordSnapshot"
                >
                  <el-option v-for="c in MANUAL_CONTROL_TYPES" :key="c" :label="MANUAL_CONTROL_LABELS[c]" :value="c" />
                </el-select>
              </el-form-item>
              <el-form-item v-if="activeManualField.control === 'select'" label="选项">
                <el-input
                  :model-value="(activeManualField.options || []).join('，')"
                  :disabled="!!viewingHistoryVersion"
                  placeholder="用逗号分隔多个选项"
                  @update:model-value="(v: string) => onManualFieldUpdate(activeManualField.id, { options: v.split(/[,，]/).map((s) => s.trim()).filter(Boolean) })"
                  @change="recordSnapshot"
                />
              </el-form-item>
            </el-form>
          </div>
        </template>

        <el-divider content-position="left">元素属性</el-divider>
        <div v-if="!selectedIds.length" class="text-13px text-[var(--el-text-color-secondary)]">请在画布中选中一个元素</div>
        <div v-else-if="selectedIds.length > 1" class="multi-selection">
          <div class="text-13px mb-8px">已选中 {{ selectedIds.length }} 个元素</div>
          <div class="inline-fields mb-8px">
            <el-button size="small" @click="rotateBy(90)">+90°</el-button>
            <el-button size="small" @click="rotateBy(-90)">-90°</el-button>
            <el-button size="small" @click="toggleFlip('flipH')">水平翻转</el-button>
            <el-button size="small" @click="toggleFlip('flipV')">垂直翻转</el-button>
          </div>
          <el-button type="danger" plain size="small" :disabled="!!viewingHistoryVersion" @click="removeSelected">删除选中元素</el-button>
        </div>
        <el-form v-else-if="selectedElement" label-width="68px" size="small">
          <el-form-item label="类型">{{ selectedElement.type }}</el-form-item>
          <el-form-item label="X / Y (mm)">
            <div class="inline-fields">
              <el-input-number v-model="selectedElement.x" :min="0" :max="templateJson.width" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
              <el-input-number v-model="selectedElement.y" :min="0" :max="templateJson.height" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
            </div>
          </el-form-item>
          <el-form-item label="宽 / 高 (mm)">
            <div class="inline-fields">
              <el-input-number v-model="selectedElement.w" :min="1" :max="templateJson.width" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
              <el-input-number v-model="selectedElement.h" :min="0.2" :max="templateJson.height" :step="0.5" :precision="1" size="small" controls-position="right" @change="onPropChange" />
            </div>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'TEXT'" label="固定文本">
            <el-input v-model="selectedElement.text" :disabled="!!selectedElement.field" @change="onPropChange" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'IMAGE'" label="图片选择">
            <input ref="imageFileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden-file-input" @change="onImageFileChange" />
            <el-button size="small" :disabled="!!viewingHistoryVersion" @click="imageFileInput?.click()">
              <Icon icon="mdi:image-plus" class="mr-5px" /> 选择本地图片
            </el-button>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'IMAGE'" label="图片地址">
            <el-input v-model="selectedElement.src" placeholder="/logo.png 或选择本地图片" @change="onPropChange" />
          </el-form-item>
          <el-form-item v-if="isCodeElement" label="内容模式">
            <el-radio-group
              :model-value="selectedElement.field ? 'field' : 'fixed'"
              size="small"
              :disabled="!!viewingHistoryVersion"
              @change="onCodeModeChange"
            >
              <el-radio-button value="field">绑定字段</el-radio-button>
              <el-radio-button value="fixed">固定内容</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="isCodeElement && !selectedElement.field" label="固定内容">
            <el-input v-model="selectedElement.value" placeholder="输入写死的条码/二维码内容" @change="onPropChange" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type !== 'LINE' && selectedElement.type !== 'RECT' && selectedElement.type !== 'ELLIPSE' && selectedElement.type !== 'FORM' && !(isCodeElement && !selectedElement.field)" label="绑定字段">
            <el-select v-model="selectedElement.field" clearable placeholder="不绑定（固定内容）" @change="onPropChange">
              <el-option-group v-if="templateJson.manualFields?.length" label="手动表单字段">
                <el-option
                  v-for="mf in templateJson.manualFields"
                  :key="MANUAL_FIELD_PREFIX + mf.id"
                  :label="mf.label"
                  :value="MANUAL_FIELD_PREFIX + mf.id"
                />
              </el-option-group>
              <el-option-group label="单据动态字段">
                <el-option v-for="f in allowedFields" :key="f" :label="getFieldLabel(f, form.bizType)" :value="f" />
              </el-option-group>
            </el-select>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'FORM'" label="字号模式">
            <el-radio-group
              :model-value="selectedElement.labelFontSize == null ? 'unified' : 'split'"
              size="small"
              :disabled="!!viewingHistoryVersion"
              @change="onFormFontModeChange"
            >
              <el-radio-button value="unified">整体</el-radio-button>
              <el-radio-button value="split">分开</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'FORM' && selectedElement.labelFontSize == null" label="字号">
            <el-input-number v-model="selectedElement.fontSize" :min="6" :max="32" size="small" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'FORM' && selectedElement.labelFontSize != null" label="标签字号">
            <el-input-number v-model="selectedElement.labelFontSize" :min="6" :max="32" size="small" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'FORM' && selectedElement.labelFontSize != null" label="内容字号">
            <el-input-number v-model="selectedElement.fontSize" :min="6" :max="32" size="small" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item v-if="selectedElement.type === 'TEXT'" label="字号">
            <el-input-number v-model="selectedElement.fontSize" :min="6" :max="32" size="small" @change="recordSnapshot" />
          </el-form-item>
          <el-form-item v-if="isShapeOrLine" label="线宽(mm)">
            <el-input-number v-model="selectedElement.strokeWidth" :min="0.2" :max="5" :step="0.2" :precision="1" size="small" @change="onPropChange" />
          </el-form-item>
          <el-form-item v-if="isShapeOrLine" label="线条颜色">
            <el-color-picker v-model="selectedElement.color" @change="onPropChange" />
          </el-form-item>
          <el-form-item label="旋转角度">
            <div class="inline-fields">
              <el-input-number v-model="selectedElement.rotation" :min="0" :max="360" :step="90" size="small" controls-position="right" @change="onPropChange" />
              <el-button size="small" @click="rotateBy(90)">+90°</el-button>
              <el-button size="small" @click="rotateBy(-90)">-90°</el-button>
            </div>
          </el-form-item>
          <el-form-item label="翻转">
            <el-checkbox v-model="selectedElement.flipH" @change="onPropChange">水平</el-checkbox>
            <el-checkbox v-model="selectedElement.flipV" @change="onPropChange">垂直</el-checkbox>
          </el-form-item>
          <el-form-item>
            <el-button type="danger" plain size="small" :disabled="!!viewingHistoryVersion" @click="removeSelected">删除元素</el-button>
          </el-form-item>
        </el-form>

        <el-divider content-position="left">版本历史</el-divider>
        <el-table :data="versions" size="small" max-height="200" @row-click="onVersionClick">
          <el-table-column prop="version" label="版本" width="60" />
          <el-table-column prop="changeLog" label="变更说明" show-overflow-tooltip />
          <el-table-column label="时间" width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ formatDate(row.createTime) || '-' }}</template>
          </el-table-column>
        </el-table>
        <el-button v-if="viewingHistoryVersion" size="small" class="mt-8px" @click="backToCurrentVersion">返回当前版本</el-button>
      </el-card>
    </div>

    <!-- 所见即所得预览（尺寸与当前画布一致） -->
    <el-dialog v-model="previewVisible" :title="`标签预览（${templateJson.width}×${templateJson.height}mm 物理尺寸校准）`" width="80vw">
      <div class="preview-stage">
        <div class="label-canvas preview-canvas print-target" :style="{ width: `${templateJson.width * PX_PER_MM}px`, height: `${templateJson.height * PX_PER_MM}px` }">
          <div v-for="(el, index) in templateJson.elements" :key="el.id" :style="elementStyle(el, index, 1)" class="canvas-element readonly">
            <div v-if="el.type === 'TEXT'" class="el-text" :style="textStyle(el, 1)">
              {{ el.field ? `[${resolveFieldLabel(el.field, templateJson.manualFields, form.bizType)}]` : el.text }}
            </div>
            <div v-else-if="el.type === 'FORM'" class="el-form-field">
              <span class="el-form-label" :style="formLabelStyle(el, 1)">{{ resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) }}</span>
              <span class="el-form-colon" :style="formLabelStyle(el, 1)">：</span>
              <span class="el-form-value" :style="formValueStyle(el, 1)">[填写值]</span>
            </div>
            <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src || placeholderImage" alt="图片" />
            <div v-else-if="el.type === 'BARCODE'" class="el-barcode">
              <LabelCodeGraphic type="BARCODE" :value="el.value || ''" :caption="el.field ? resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) : (el.value || '条码')" />
            </div>
            <div v-else-if="el.type === 'QRCODE'" class="el-qrcode">
              <LabelCodeGraphic type="QRCODE" :value="el.value || ''" :caption="el.field ? resolveFieldLabel(el.field, templateJson.manualFields, form.bizType) : (el.value || '二维码')" />
            </div>
            <div v-else-if="el.type === 'LINE'" class="el-line-hit"><div class="el-line" :style="lineStyle(el, 1)"></div></div>
            <div v-else :class="el.type === 'ELLIPSE' ? 'el-ellipse' : 'el-rect'" :style="shapeStyle(el, 1)"></div>
          </div>
        </div>
      </div>
      <p class="text-12px text-[var(--el-text-color-secondary)] mt-8px">
        打印时请使用 {{ templateJson.width }}×{{ templateJson.height }}mm 标签纸，浏览器打印缩放选择 100%、关闭页眉页脚。
      </p>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button type="primary" @click="printPreview">确认打印</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  LabelTemplateApi,
  LABEL_WIDTH_MM,
  LABEL_HEIGHT_MM,
  LABEL_SIZE_PRESETS,
  MAX_LABEL_WIDTH_MM,
  MAX_LABEL_HEIGHT_MM,
  MANUAL_FIELD_PREFIX,
  type LabelElement,
  type LabelElementType,
  type LabelTemplateJson,
  type LabelTemplateResp,
  type LabelTemplateVersionResp,
  type ManualControlType,
  type ManualFormField
} from '@/api/fruit/labelTemplate'
import {
  MANUAL_CONTROL_LABELS,
  MANUAL_CONTROL_TYPES,
  getFieldLabel,
  MAX_LOCAL_IMAGE_BYTES,
  PX_PER_MM,
  applyLayoutAction,
  clampElement,
  cloneTemplateJson,
  createBlankTemplate,
  createElement,
  resolveFieldLabel,
  validateTemplateJson,
  type LayoutAction
} from './labelDesignerUtils'
import {
  LABEL_BIZ_TYPES,
  getAllowedFieldsForBizType,
  getBizTypeLabel,
  getFieldGroupsForBizType
} from './labelBizFields'
import { formatDate } from '@/utils/formatTime'
import LabelCodeGraphic from './LabelCodeGraphic.vue'
import QuickLayoutPanel from './QuickLayoutPanel.vue'
import DesignerMenuBar from './DesignerMenuBar.vue'
import DesignerIconToolbar from './DesignerIconToolbar.vue'
import { ELEMENT_TYPES, type TransformAction } from './labelDesignerIcons'
import { useCanvasSizing } from './useCanvasSizing'
import {
  blurActiveFormControl,
  useDeleteShortcut,
  useUndoRedoShortcuts,
  useDesignerActionShortcuts
} from './useDesignerShortcuts'
import { useDesignerHistory, type DesignerSnapshot } from './useDesignerHistory'

defineOptions({ name: 'FruitLabelDesigner' })

const FIELD_DRAG_MIME = 'application/x-fruit-label-field'

const placeholderImage =
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="#f0f2f5"/><text x="30" y="24" text-anchor="middle" fill="#909399" font-size="10">LOGO</text></svg>')

const route = useRoute()
const router = useRouter()
const templates = ref<LabelTemplateResp[]>([])
const versions = ref<LabelTemplateVersionResp[]>([])
const currentTemplateId = ref<number | undefined>(undefined)
const loadedTemplateId = ref<number | undefined>(undefined)
const currentTemplate = computed(() => templates.value.find((t) => t.id === currentTemplateId.value))
const viewingHistoryVersion = ref<number | null>(null)
const appliedBizType = ref('')
const form = reactive({
  bizType: '',
  templateName: '',
  templateCode: '',
  changeLog: '',
  remark: ''
})
const allowedFields = computed(() => getAllowedFieldsForBizType(form.bizType))
const fieldGroups = computed(() => getFieldGroupsForBizType(form.bizType))
const history = useDesignerHistory()
const templateJson = reactive<LabelTemplateJson>(createBlankTemplate())
const selectedIds = ref<string[]>([])
const selectedElement = computed(() => selectedIds.value.length === 1
  ? templateJson.elements.find((e) => e.id === selectedIds.value[0]) || null
  : null)
const isShapeOrLine = computed(() => !!selectedElement.value
  && ['LINE', 'RECT', 'ELLIPSE'].includes(selectedElement.value.type))
const isCodeElement = computed(() => !!selectedElement.value
  && ['BARCODE', 'QRCODE'].includes(selectedElement.value.type))
/** 当前选中 FORM 元素对应的表单项配置 */
const activeManualField = computed(() => {
  const field = selectedElement.value?.field
  if (!field?.startsWith(MANUAL_FIELD_PREFIX)) return null
  return templateJson.manualFields?.find((mf) => MANUAL_FIELD_PREFIX + mf.id === field) || null
})
const canvasContainerRef = ref<HTMLElement | null>(null)
const {
  zoom, fitZoom, userZoom, sizePreset, customWidth, customHeight,
  onSizePresetChange, applyCanvasSize, syncSizePreset
} = useCanvasSizing(templateJson, canvasContainerRef)
/** 仅当用户放大超过自适应比例时才允许滚动，默认不出现滚动条 */
const canvasOverflow = computed(() => zoom.value > fitZoom.value + 0.01)
const saving = ref(false)
const previewVisible = ref(false)
const activeLayout = ref<LayoutAction | null>(null)
const dragOver = ref(false)
const imageFileInput = ref<HTMLInputElement | null>(null)
/** 双击文字原地编辑：当前编辑元素 id 与 contenteditable 节点 */
const editingId = ref<string | null>(null)
const textEditorRef = ref<HTMLElement | null>(null)
/** 元素级复制粘贴剪贴板（仅当前编辑会话有效） */
const elementClipboard = ref<LabelElement[]>([])

function setTextEditorRef(id: string, node: unknown) {
  if (editingId.value === id) {
    textEditorRef.value = node instanceof HTMLElement ? node : null
  }
}

/** 双击：文字进入原地编辑；图片单选后直接唤起本地选图替换 */
function onElementDblClick(el: LabelElement) {
  if (viewingHistoryVersion.value) return
  selectedIds.value = [el.id]
  if (el.type === 'TEXT') {
    if (editingId.value === el.id) return
    commitTextEdit(true)
    editingId.value = el.id
    void nextTick(() => {
      const editor = textEditorRef.value
      if (!editor) return
      editor.innerText = el.field ? '' : (el.text || '')
      editor.focus()
      const range = document.createRange()
      range.selectNodeContents(editor)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    })
  } else if (el.type === 'IMAGE') {
    imageFileInput.value?.click()
  }
}

function onTextEditorKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    commitTextEdit(true)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    commitTextEdit(false)
  }
}

/** 保存文字编辑；Esc 取消时直接丢弃内容 */
function commitTextEdit(save: boolean) {
  const id = editingId.value
  editingId.value = null
  const editor = textEditorRef.value
  textEditorRef.value = null
  if (!id || !save || !editor) return
  const el = templateJson.elements.find((item) => item.id === id)
  if (!el || el.type !== 'TEXT') return
  const nextText = editor.innerText.replace(/\r?\n/g, ' ').trim()
  const hadField = !!el.field
  if (hadField) delete el.field
  if (el.text !== nextText || hadField) {
    el.text = nextText
    recordSnapshot()
    if (hadField) ElMessage.info('已取消动态字段绑定，改为固定文字')
  }
}

function onTransform(action: TransformAction) {
  if (action === 'rotate-90') rotateBy(-90)
  else if (action === 'rotate+90') rotateBy(90)
  else toggleFlip(action === 'flipH' ? 'flipH' : 'flipV')
}

function fieldToken(field: string): string {
  return '{' + '{' + field + '}' + '}'
}

const canvasStyle = computed(() => ({
  width: `${templateJson.width * PX_PER_MM * zoom.value}px`,
  height: `${templateJson.height * PX_PER_MM * zoom.value}px`
}))

function transformStyle(el: LabelElement): string {
  const rotate = `rotate(${el.rotation || 0}deg)`
  const sx = el.flipH ? -1 : 1
  const sy = el.flipV ? -1 : 1
  return `${rotate} scale(${sx}, ${sy})`
}

function elementStyle(el: LabelElement, index: number, scale = zoom.value) {
  return {
    left: `${el.x * PX_PER_MM * scale}px`,
    top: `${el.y * PX_PER_MM * scale}px`,
    width: `${el.w * PX_PER_MM * scale}px`,
    height: `${el.h * PX_PER_MM * scale}px`,
    transform: transformStyle(el),
    zIndex: index + 1
  }
}

function textStyle(el: LabelElement, scale = zoom.value) {
  return {
    fontSize: `${(el.fontSize || 10) * scale}px`,
    textAlign: el.align || 'left',
    fontWeight: el.fontWeight || 'normal'
  }
}

function formLabelStyle(el: LabelElement, scale = zoom.value) {
  return {
    fontSize: `${(el.labelFontSize ?? el.fontSize ?? 10) * scale}px`,
    fontWeight: el.fontWeight || 'normal'
  }
}

function formValueStyle(el: LabelElement, scale = zoom.value) {
  return {
    fontSize: `${(el.fontSize ?? 10) * scale}px`,
    fontWeight: el.fontWeight || 'normal'
  }
}

function lineStyle(el: LabelElement, scale = zoom.value) {
  return {
    backgroundColor: el.color || '#000000',
    height: `${Math.max(0.5, (el.strokeWidth || 0.4) * PX_PER_MM * scale)}px`
  }
}

function shapeStyle(el: LabelElement, scale = zoom.value) {
  return {
    border: `${Math.max(0.5, (el.strokeWidth || 0.4) * PX_PER_MM * scale)}px solid ${el.color || '#000000'}`
  }
}

const currentSnapshot = computed<DesignerSnapshot>(() => ({
  bizType: form.bizType,
  templateJson: JSON.parse(JSON.stringify(templateJson)) as LabelTemplateJson,
  form: { ...form }
}))
const isDirty = computed(() => history.isDirty(currentSnapshot.value))
const canUndo = computed(() => history.canUndo.value)
const canRedo = computed(() => history.canRedo.value)

/** 提交一次编辑到撤销/重做栈 */
function recordSnapshot() {
  if (viewingHistoryVersion.value) return
  history.record(currentSnapshot.value)
}

function applySnapshot(snap: DesignerSnapshot) {
  form.bizType = snap.bizType
  form.templateName = snap.form.templateName
  form.templateCode = snap.form.templateCode
  form.changeLog = snap.form.changeLog
  form.remark = snap.form.remark
  appliedBizType.value = snap.bizType
  applyTemplateJson(JSON.stringify(snap.templateJson))
  const validIds = new Set(templateJson.elements.map((e) => e.id))
  selectedIds.value = selectedIds.value.filter((id) => validIds.has(id))
}

function undo() {
  const snap = history.undo()
  if (snap) {
    applySnapshot(snap)
    ElMessage.info('已回到上一步')
  }
}

function redo() {
  const snap = history.redo()
  if (snap) {
    applySnapshot(snap)
    ElMessage.info('已前进一步')
  }
}

/**
 * 未保存改动三选一提示：保存并继续 / 不保存继续 / 取消
 * @returns 'save' | 'discard' | 'cancel'
 */
async function confirmUnsaved(): Promise<'save' | 'discard' | 'cancel'> {
  if (!isDirty.value) return 'discard'
  try {
    await ElMessageBox.confirm('当前模板有未保存的修改，直接切换或关闭会丢失这些修改，是否先保存？', '未保存提示', {
      distinguishCancelAndClose: true,
      confirmButtonText: '保存并继续',
      cancelButtonText: '不保存继续',
      type: 'warning'
    })
    return 'save'
  } catch (action) {
    return action === 'cancel' ? 'discard' : 'cancel'
  }
}

/** 离开当前编辑态前的守卫，返回 false 表示用户取消 */
async function guardUnsaved(): Promise<boolean> {
  const choice = await confirmUnsaved()
  if (choice === 'cancel') return false
  if (choice === 'save') return await saveTemplate()
  return true
}

async function loadTemplates(bizType: string | null = form.bizType) {
  const res = await LabelTemplateApi.getPage({
    pageNo: 1,
    pageSize: 100,
    ...(bizType ? { bizType } : {})
  })
  templates.value = res?.list || []
}

/** 同步二级路由中的模板 ID，刷新页面仍停留在当前模板 */
function syncRouteTemplateId(id?: number) {
  if (route.name !== 'FruitLabelDesigner') return
  void router.replace({
    name: 'FruitLabelDesigner',
    params: id ? { templateId: String(id) } : {}
  }).catch(() => {})
}

async function loadVersions(templateId: number) {
  versions.value = (await LabelTemplateApi.getVersionList(templateId)) || []
}

function applyTemplateJson(jsonStr?: string) {
  commitTextEdit(true)
  const parsed = jsonStr ? (JSON.parse(jsonStr) as LabelTemplateJson) : createBlankTemplate()
  templateJson.width = parsed.width ?? LABEL_WIDTH_MM
  templateJson.height = parsed.height ?? LABEL_HEIGHT_MM
  templateJson.elements = (parsed.elements || []).map((e) => ({ ...e }))
  templateJson.manualFields = (parsed.manualFields || []).map((f) => ({ ...f, options: f.options ? [...f.options] : undefined }))
  selectedIds.value = []
  activeLayout.value = null
  syncSizePreset()
}

/** 载入模板到编辑器并重置历史基线 */
async function loadTemplateIntoEditor(id?: number) {
  viewingHistoryVersion.value = null
  loadedTemplateId.value = id
  if (!id) {
    Object.assign(form, {
      bizType: appliedBizType.value,
      templateName: '',
      templateCode: '',
      changeLog: '',
      remark: ''
    })
    applyTemplateJson()
    versions.value = []
  } else {
    const res = await LabelTemplateApi.getTemplate(id)
    Object.assign(form, {
      bizType: res.bizType || appliedBizType.value,
      templateName: res.templateName,
      templateCode: res.templateCode,
      changeLog: '',
      remark: res.remark || ''
    })
    appliedBizType.value = form.bizType
    applyTemplateJson(res.templateJson)
    await loadVersions(id)
  }
  history.reset(currentSnapshot.value)
}

/** 顶部选择单据类型：先做未保存守卫，再切换可用字段与模板列表 */
async function onBizTypeChange(next?: string) {
  const prev = appliedBizType.value
  const target = next || ''
  if (target === prev) return
  form.bizType = prev
  if (!(await guardUnsaved())) {
    form.bizType = prev
    return
  }
  form.bizType = target
  appliedBizType.value = target
  await loadTemplates()
  const first = templates.value[0]?.id
  currentTemplateId.value = first
  syncRouteTemplateId(first)
  await loadTemplateIntoEditor(first)
  ElMessage.success(`已切换为「${getBizTypeLabel(target)}」，动态字段已按单据类型更新`)
}

/** 顶部选择模板：未保存时提示 */
async function onTemplateSelect(id?: number) {
  if (id === loadedTemplateId.value) return
  const target = id
  // 先还原选中项，避免「保存并继续」时把旧内容写到新选中的模板上
  currentTemplateId.value = loadedTemplateId.value
  if (!(await guardUnsaved())) return
  currentTemplateId.value = target
  syncRouteTemplateId(target)
  await loadTemplateIntoEditor(target)
}

async function onVersionClick(row: LabelTemplateVersionResp) {
  if (!loadedTemplateId.value) return
  const nextVersion = row.version === currentTemplate.value?.currentVersion ? null : row.version
  if (nextVersion === viewingHistoryVersion.value) return
  if (!(await guardUnsaved())) return
  viewingHistoryVersion.value = nextVersion
  applyTemplateJson(row.templateJson)
  history.reset(currentSnapshot.value)
}

async function backToCurrentVersion() {
  if (!(await guardUnsaved())) return
  viewingHistoryVersion.value = null
  await loadTemplateIntoEditor(loadedTemplateId.value)
}

async function newTemplate() {
  if (!(await guardUnsaved())) return
  syncRouteTemplateId(undefined)
  currentTemplateId.value = undefined
  Object.assign(form, { bizType: appliedBizType.value, templateName: '', templateCode: '', changeLog: '初始版本', remark: '' })
  applyTemplateJson()
  versions.value = []
  history.reset(currentSnapshot.value)
}

async function copyTemplate() {
  if (!currentTemplate.value) return
  if (!(await guardUnsaved())) return
  const name = await ElMessageBox.prompt('请输入新模板名称', '复制标签模板', {
    inputValue: `${currentTemplate.value.templateName} - 副本`
  }).then((r) => r.value).catch(() => null)
  if (!name) return
  const code = await ElMessageBox.prompt('请输入新模板编码（留空则按编码规则自动生成）', '复制标签模板', {
    inputValue: ''
  }).then((r) => r.value).catch(() => null)
  if (code === null) return
  const newId = await LabelTemplateApi.copyTemplate({
    sourceId: currentTemplate.value.id,
    templateName: name,
    templateCode: code
  })
  await loadTemplates()
  currentTemplateId.value = newId
  syncRouteTemplateId(newId)
  await loadTemplateIntoEditor(newId)
  ElMessage.success('复制成功')
}

function addElement(type: LabelElementType, event?: MouseEvent) {
  if (viewingHistoryVersion.value) return
  if (type === 'FORM') {
    addManualField()
    return
  }
  const el = createElement(type, templateJson.elements.length)
  // 按住 Shift 添加矩形/椭圆直接生成 20×20mm 正方形/正圆
  if (event?.shiftKey && (type === 'RECT' || type === 'ELLIPSE')) {
    el.w = 20
    el.h = 20
  }
  templateJson.elements.push(clampElement(el, templateJson.width, templateJson.height))
  selectedIds.value = [el.id]
  recordSnapshot()
}

function clearSelection() {
  blurActiveFormControl()
  commitTextEdit(true)
  selectedIds.value = []
}

/** 点击动态字段快捷添加为绑定 TEXT 元素 */
function addFieldElement(field: string, dropX?: number, dropY?: number) {
  if (viewingHistoryVersion.value) return
  const el = createElement('TEXT', templateJson.elements.length)
  el.field = field
  el.text = ''
  el.w = Math.min(40, templateJson.width - 4)
  el.h = 10
  if (dropX != null && dropY != null) {
    el.x = dropX - el.w / 2
    el.y = dropY - el.h / 2
  } else {
    el.x = 4
    el.y = 4 + (templateJson.elements.length % 8) * 10
  }
  templateJson.elements.push(clampElement(el, templateJson.width, templateJson.height))
  selectedIds.value = [el.id]
  recordSnapshot()
}

/** 添加绑定手动表单字段的 FORM 元素（标签与内容字号可分别设置） */
function addFormElement(field: string, dropX?: number, dropY?: number) {
  if (viewingHistoryVersion.value) return
  const el = createElement('FORM', templateJson.elements.length)
  el.field = field
  el.w = Math.min(48, templateJson.width - 4)
  el.h = 10
  if (dropX != null && dropY != null) {
    el.x = dropX - el.w / 2
    el.y = dropY - el.h / 2
  } else {
    el.x = 4
    el.y = 4 + (templateJson.elements.length % 8) * 10
  }
  templateJson.elements.push(clampElement(el, templateJson.width, templateJson.height))
  selectedIds.value = [el.id]
  recordSnapshot()
}

function onFieldDragStart(event: DragEvent, field: string) {
  if (viewingHistoryVersion.value) {
    event.preventDefault()
    return
  }
  event.dataTransfer?.setData(FIELD_DRAG_MIME, field)
  event.dataTransfer?.setData('text/plain', field)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}

function onCanvasDrop(event: DragEvent) {
  dragOver.value = false
  if (viewingHistoryVersion.value) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const scale = PX_PER_MM * zoom.value
  const x = (event.clientX - rect.left) / scale
  const y = (event.clientY - rect.top) / scale
  const field = event.dataTransfer?.getData(FIELD_DRAG_MIME)
    || event.dataTransfer?.getData('text/plain')
  if (!field || !allowedFields.value.includes(field)) return
  if (field.startsWith(MANUAL_FIELD_PREFIX) && templateJson.manualFields?.some((mf) => MANUAL_FIELD_PREFIX + mf.id === field)) {
    addFormElement(field, x, y)
  } else {
    addFieldElement(field, x, y)
  }
}

/** 新增一条手动表单字段配置，并在画布放置 FORM 元素 */
function addManualField(dropX?: number, dropY?: number) {
  if (viewingHistoryVersion.value) return
  const manualFields = templateJson.manualFields || (templateJson.manualFields = [])
  if (manualFields.length >= 20) {
    ElMessage.warning('自定义表单字段最多 20 项')
    return
  }
  const id = `mf_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000)}`
  manualFields.push({
    id,
    label: `表单字段${manualFields.length + 1}`,
    control: 'input',
    options: []
  })
  addFormElement(MANUAL_FIELD_PREFIX + id, dropX, dropY)
}

/** FORM 元素字号模式：整体=统一用 fontSize；分开=额外设置 labelFontSize */
function onFormFontModeChange(mode: string | number | boolean | undefined) {
  if (!selectedElement.value || viewingHistoryVersion.value) return
  if (mode === 'split') {
    selectedElement.value.labelFontSize = selectedElement.value.fontSize ?? 10
  } else {
    selectedElement.value.labelFontSize = undefined
  }
  recordSnapshot()
}

function onManualFieldUpdate(id: string, patch: Partial<ManualFormField>) {
  const mf = templateJson.manualFields?.find((f) => f.id === id)
  if (!mf || viewingHistoryVersion.value) return
  Object.assign(mf, patch)
}

function onSelectedFormFieldChange(field: string) {
  if (!selectedElement.value || viewingHistoryVersion.value) return
  selectedElement.value.field = field
  onPropChange()
}

/** 条码/二维码切换「绑定字段 / 固定内容」 */
function onCodeModeChange(mode: string) {
  const el = selectedElement.value
  if (!el || viewingHistoryVersion.value) return
  if (mode === 'field') {
    el.value = undefined
    el.field = el.type === 'QRCODE' ? 'orderNo' : 'batchNo'
  } else {
    el.field = undefined
    el.value = el.value || 'FIXED-CODE'
  }
  onPropChange()
}

function onManualFieldRemove(id: string) {
  if (viewingHistoryVersion.value) return
  const manualFields = templateJson.manualFields || []
  const target = manualFields.find((f) => f.id === id)
  templateJson.manualFields = manualFields.filter((f) => f.id !== id)
  const field = MANUAL_FIELD_PREFIX + id
  const bound = templateJson.elements.filter((el) => el.field === field)
  templateJson.elements = templateJson.elements.filter((el) => {
    if (el.field !== field) return true
    // 条码/二维码必须绑定字段，随表单项一并移除；文字元素转为固定文字保留排版
    return el.type === 'TEXT'
  }).map((el) => (el.field === field ? { ...el, field: undefined, text: target?.label || '表单字段' } : el))
  if (bound.length) {
    ElMessage.info(bound.some((el) => el.type !== 'TEXT')
      ? '已移除表单项，关联的条码/二维码元素一并删除'
      : '已移除表单项，相关文字元素转为固定文字')
  }
  selectedIds.value = selectedIds.value.filter((eid) => templateJson.elements.some((el) => el.id === eid))
  recordSnapshot()
}

function removeSelected() {
  if (!selectedIds.value.length || viewingHistoryVersion.value) return
  const set = new Set(selectedIds.value)
  // 删除 FORM 元素时同步移除右侧表单项，与垃圾桶删除行为保持一致
  const removedFieldIds = new Set(
    templateJson.elements
      .filter((e) => set.has(e.id) && e.type === 'FORM' && e.field?.startsWith(MANUAL_FIELD_PREFIX))
      .map((e) => e.field!.slice(MANUAL_FIELD_PREFIX.length))
  )
  templateJson.elements = templateJson.elements.filter((e) => !set.has(e.id))
  if (removedFieldIds.size) {
    templateJson.manualFields = (templateJson.manualFields || []).filter((mf) => !removedFieldIds.has(mf.id))
    templateJson.elements = templateJson.elements.filter((e) => {
      const fid = e.field?.startsWith(MANUAL_FIELD_PREFIX) ? e.field.slice(MANUAL_FIELD_PREFIX.length) : ''
      return !removedFieldIds.has(fid) || e.type === 'TEXT'
    }).map((e) => {
      const fid = e.field?.startsWith(MANUAL_FIELD_PREFIX) ? e.field.slice(MANUAL_FIELD_PREFIX.length) : ''
      return removedFieldIds.has(fid) ? { ...e, field: undefined, text: e.text || '表单字段' } : e
    })
  }
  selectedIds.value = []
  recordSnapshot()
}

/** 复制选中元素到设计器内部剪贴板（同时尽力写入系统剪贴板） */
function copyElements(): boolean {
  if (!selectedIds.value.length || viewingHistoryVersion.value) return false
  const picked = templateJson.elements.filter((e) => selectedIds.value.includes(e.id))
  if (!picked.length) return false
  elementClipboard.value = JSON.parse(JSON.stringify(picked)) as LabelElement[]
  try {
    void navigator.clipboard?.writeText(JSON.stringify(elementClipboard.value)).catch(() => {})
  } catch {
    // 非安全上下文或剪贴板权限受限时仅保留设计器内部剪贴板
  }
  ElMessage.success(`已复制 ${picked.length} 个元素`)
  return true
}

/** 粘贴元素：整体偏移 2mm 并生成新 id；保持多选相对位置 */
function pasteElements(): boolean {
  if (!elementClipboard.value.length || viewingHistoryVersion.value) return false
  const newIds: string[] = []
  for (const source of elementClipboard.value) {
    const el = createElement(source.type, templateJson.elements.length)
    Object.assign(el, JSON.parse(JSON.stringify(source)), { id: el.id })
    templateJson.elements.push(clampElement(
      { ...el, x: el.x + 2, y: el.y + 2 }, templateJson.width, templateJson.height))
    newIds.push(el.id)
  }
  selectedIds.value = newIds
  recordSnapshot()
  ElMessage.success(`已粘贴 ${newIds.length} 个元素`)
  return true
}

function onMenuSizeChange(preset: string) {
  if (viewingHistoryVersion.value) return
  onSizePresetChange(preset)
  recordSnapshot()
}

function onPropChange() {
  if (!selectedElement.value || viewingHistoryVersion.value) return
  Object.assign(selectedElement.value, clampElement(selectedElement.value, templateJson.width, templateJson.height))
  recordSnapshot()
}

/** 选中元素后按钮带高亮态；单选对齐到画布，多选对齐到选中包围盒 */
function applyLayout(action: LayoutAction) {
  if (!selectedIds.value.length || viewingHistoryVersion.value) return
  if ((action === 'distribute-h' || action === 'distribute-v') && selectedIds.value.length < 3) {
    ElMessage.info('水平/垂直分布需选中至少 3 个元素')
    return
  }
  templateJson.elements = applyLayoutAction(
    templateJson.elements, selectedIds.value, action, templateJson.width, templateJson.height)
  activeLayout.value = action
  recordSnapshot()
}

function selectAll() {
  selectedIds.value = templateJson.elements.map((e) => e.id)
}

function rotateBy(delta: number) {
  if (viewingHistoryVersion.value) return
  for (const el of templateJson.elements) {
    if (!selectedIds.value.includes(el.id)) continue
    const next = ((el.rotation || 0) + delta) % 360
    el.rotation = next < 0 ? next + 360 : next
  }
  recordSnapshot()
}

function toggleFlip(key: 'flipH' | 'flipV') {
  if (viewingHistoryVersion.value) return
  for (const el of templateJson.elements) {
    if (selectedIds.value.includes(el.id)) el[key] = !el[key]
  }
  recordSnapshot()
}

/** 本地图片直选：读取为 base64 dataURL 随模板保存 */
function onImageFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const target = selectedElement.value
  if (!file || !target || target.type !== 'IMAGE') return
  if (file.size > MAX_LOCAL_IMAGE_BYTES) {
    ElMessage.error('图片不能超过 2MB，请压缩后再试')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string' && target) {
      target.src = reader.result
      recordSnapshot()
      ElMessage.success('图片已载入')
    }
  }
  reader.readAsDataURL(file)
}

/**
 * 拖拽移动（window 级 Pointer Events，不依赖 setPointerCapture，
 * 规避 Mac Safari 指针捕获差异；细线元素通过透明热区扩大命中范围）
 */
function startDrag(event: PointerEvent, el: LabelElement, additive: boolean) {
  blurActiveFormControl()
  if (viewingHistoryVersion.value || editingId.value === el.id) return
  if (additive) {
    selectedIds.value = selectedIds.value.includes(el.id)
      ? selectedIds.value.filter((id) => id !== el.id)
      : [...selectedIds.value, el.id]
  } else if (!selectedIds.value.includes(el.id)) {
    selectedIds.value = [el.id]
  }
  const origin = templateJson.elements
    .filter((e) => selectedIds.value.includes(e.id))
    .map((e) => ({ el: e, x: e.x, y: e.y }))
  const startX = event.clientX
  const startY = event.clientY
  const scale = PX_PER_MM * zoom.value
  let moved = false
  const onMove = (ev: PointerEvent) => {
    const dx = (ev.clientX - startX) / scale
    const dy = (ev.clientY - startY) / scale
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return
    moved = true
    for (const item of origin) {
      Object.assign(item.el, clampElement(
        { ...item.el, x: item.x + dx, y: item.y + dy }, templateJson.width, templateJson.height))
    }
  }
  const cleanup = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', cleanup)
    window.removeEventListener('pointercancel', cleanup)
    if (moved) recordSnapshot()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', cleanup)
  window.addEventListener('pointercancel', cleanup)
}

/** 右下角缩放（window 级 Pointer Events；按住 Shift 矩形/椭圆等比缩放为正方形/正圆） */
function startResize(event: PointerEvent, el: LabelElement) {
  if (viewingHistoryVersion.value) return
  const startX = event.clientX
  const startY = event.clientY
  const originW = el.w
  const originH = el.h
  const scale = PX_PER_MM * zoom.value
  let resized = false
  const onMove = (ev: PointerEvent) => {
    const dw = (ev.clientX - startX) / scale
    const dh = (ev.clientY - startY) / scale
    if (Math.abs(dw) < 0.05 && Math.abs(dh) < 0.05) return
    resized = true
    let w = originW + dw
    let h = originH + dh
    if (ev.shiftKey && (el.type === 'RECT' || el.type === 'ELLIPSE')) {
      const maxSize = Math.min(templateJson.width - el.x, templateJson.height - el.y)
      const size = Math.min(Math.max(1, Math.max(w, h)), maxSize)
      w = size
      h = size
    }
    Object.assign(el, clampElement({ ...el, w, h }, templateJson.width, templateJson.height))
  }
  const cleanup = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', cleanup)
    window.removeEventListener('pointercancel', cleanup)
    if (resized) recordSnapshot()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', cleanup)
  window.addEventListener('pointercancel', cleanup)
}

async function saveTemplate(): Promise<boolean> {
  if (!form.bizType) {
    ElMessage.warning('请先选择单据类型')
    return false
  }
  if (!form.templateName) {
    ElMessage.warning('请填写模板名称')
    return false
  }
  const jsonStr = cloneTemplateJson(JSON.stringify(templateJson))
  const localError = validateTemplateJson(templateJson, form.bizType)
  if (localError) {
    ElMessage.error(localError)
    return false
  }
  saving.value = true
  try {
    await LabelTemplateApi.validateJson(jsonStr, form.bizType)
    const payload = {
      id: currentTemplateId.value,
      templateName: form.templateName,
      templateCode: form.templateCode,
      bizType: form.bizType,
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
      syncRouteTemplateId(currentTemplateId.value)
    }
    await loadTemplates()
    await loadTemplateIntoEditor(currentTemplateId.value)
    ElMessage.success('保存成功，已生成新版本')
    return true
  } catch {
    ElMessage.error('保存失败，请检查模板编码或字段绑定')
    return false
  } finally {
    saving.value = false
  }
}

async function toggleStatus() {
  if (!currentTemplate.value) return
  if (!(await guardUnsaved())) return
  const next = currentTemplate.value.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'
  await LabelTemplateApi.updateStatus({ id: currentTemplate.value.id, status: next })
  await loadTemplates()
  await loadTemplateIntoEditor(currentTemplate.value.id)
  ElMessage.success(next === 'ENABLED' ? '已启用' : '已停用')
}

async function deleteTemplate() {
  if (!currentTemplate.value) return
  if (!(await guardUnsaved())) return
  await ElMessageBox.confirm(`确认删除标签模板「${currentTemplate.value.templateName}」？`, '提示', { type: 'warning' })
  await LabelTemplateApi.deleteTemplate(currentTemplate.value.id)
  currentTemplateId.value = undefined
  syncRouteTemplateId(undefined)
  await loadTemplates()
  await loadTemplateIntoEditor(undefined)
  ElMessage.success('删除成功')
}

function openPreview() {
  const err = validateTemplateJson(templateJson, form.bizType)
  if (err) {
    ElMessage.error(err)
    return
  }
  let style = document.getElementById('fruit-label-designer-page-style') as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = 'fruit-label-designer-page-style'
    document.head.appendChild(style)
  }
  style.textContent = `@media print { @page { size: ${templateJson.width}mm ${templateJson.height}mm; margin: 0; } }`
  previewVisible.value = true
}

function printPreview() {
  window.print()
}

async function closeDesigner() {
  if (!(await guardUnsaved())) return
  await router.push('/fruit/label-templates')
}

function showShortcuts() {
  ElMessageBox.alert(
    'Ctrl+S 保存为新版本<br/>Ctrl+Z 上一步（撤销） / Ctrl+Shift+Z 或 Ctrl+Y 下一步（重做）<br/>' +
    'Ctrl+C 复制选中元素 / Ctrl+V 粘贴元素 / Ctrl+A 全选 / Delete 删除选中<br/>' +
    '按住 Shift 添加或缩放矩形/椭圆可保持正方形/正圆',
    '快捷键说明',
    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }
  ).catch(() => {})
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

useDeleteShortcut({
  enabled: () => !viewingHistoryVersion.value,
  hasSelection: () => selectedIds.value.length > 0,
  isDialogOpen: () => previewVisible.value,
  onDelete: removeSelected
})

useUndoRedoShortcuts({
  enabled: () => !viewingHistoryVersion.value,
  isDialogOpen: () => previewVisible.value,
  onUndo: undo,
  onRedo: redo
})

useDesignerActionShortcuts({
  enabled: () => !viewingHistoryVersion.value,
  isDialogOpen: () => previewVisible.value,
  onSave: () => { void saveTemplate() },
  onCopy: copyElements,
  onPaste: pasteElements,
  onSelectAll: selectAll
})

onBeforeRouteLeave(async () => {
  const choice = await confirmUnsaved()
  if (choice === 'cancel') return false
  if (choice === 'save') return await saveTemplate()
  return true
})

onMounted(async () => {
  window.addEventListener('beforeunload', onBeforeUnload)
  appliedBizType.value = LABEL_BIZ_TYPES[0].bizType
  form.bizType = appliedBizType.value
  await loadTemplates('')
  const paramId = Number(route.params.templateId)
  const target = Number.isFinite(paramId) && paramId > 0
    ? templates.value.find((t) => t.id === paramId)
    : undefined
  if (target) {
    form.bizType = target.bizType || appliedBizType.value
    appliedBizType.value = form.bizType
  }
  await loadTemplates()
  const first = target?.id || templates.value[0]?.id
  currentTemplateId.value = first
  await loadTemplateIntoEditor(first)
})

onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
</script>

<style scoped>
.label-designer-page { padding: 8px; }
.toolbar-card { margin-bottom: 8px; }
.custom-size-row { display: flex; align-items: center; gap: 6px; padding: 5px 10px; background: var(--el-fill-color-lighter); border-top: 1px solid var(--el-border-color-lighter); }
.nav-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.nav-row-primary { padding-bottom: 4px; }
.nav-row-tool { padding-top: 4px; }
.nav-breadcrumb { display: flex; align-items: center; gap: 5px; font-size: 13px; color: var(--el-text-color-regular); }
.nav-breadcrumb :deep(svg) { width: 16px; height: 16px; color: var(--el-color-primary); }
.nav-sep { color: var(--el-text-color-placeholder); }
.nav-step { font-size: 12px; font-weight: 600; color: var(--el-color-primary); white-space: nowrap; }
.designer-body { display: grid; grid-template-columns: 240px minmax(420px, 1fr) 300px; gap: 8px; align-items: stretch; }
.canvas-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.canvas-scroll { height: calc(100vh - 205px); min-height: 260px; display: flex; padding: 8px; overflow: hidden; background: var(--el-fill-color-lighter); }
.canvas-scroll.canvas-overflow { overflow: auto; }
.canvas-scroll.canvas-overflow::-webkit-scrollbar { width: 6px; height: 6px; }
.canvas-scroll.canvas-overflow::-webkit-scrollbar-thumb { background: var(--el-border-color); border-radius: 3px; }
.left-editor, .side-card { max-height: calc(100vh - 155px); overflow-y: auto; }
.label-canvas { position: relative; margin: auto; background: #fff; border: 1px dashed var(--el-border-color); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12); flex-shrink: 0; }
.label-canvas.canvas-drag-over { border: 2px dashed var(--el-color-primary); }
.canvas-element { position: absolute; box-sizing: border-box; border: 1px solid transparent; cursor: move; user-select: none; overflow: visible; touch-action: none; }
.canvas-element:hover { outline: 1px dashed var(--el-color-primary); }
.canvas-element.selected { outline: 2px solid var(--el-color-primary); background: rgba(64, 158, 255, 0.05); }
.canvas-element.editing { outline: 2px solid var(--el-color-primary); background: rgba(64, 158, 255, 0.08); cursor: text; }
.canvas-element.readonly { cursor: default; }
.resize-handle { position: absolute; right: -5px; bottom: -5px; width: 10px; height: 10px; background: var(--el-color-primary); border: 1px solid #fff; cursor: nwse-resize; }
.el-text { width: 100%; height: 100%; display: flex; align-items: center; white-space: nowrap; color: #000; }
.el-form-field { width: 100%; height: 100%; display: flex; align-items: center; white-space: nowrap; color: #000; overflow: hidden; }
.el-form-label, .el-form-colon { flex-shrink: 0; }
.el-form-value { flex: 1; min-width: 0; opacity: 0.65; overflow: hidden; text-overflow: ellipsis; }
.manual-edit-card { padding: 8px; margin-bottom: 8px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; background: var(--el-fill-color-lighter); }
.manual-edit-card-active { border-color: var(--el-color-primary); }
.manual-edit-card :deep(.el-form-item) { margin-bottom: 6px; }
.manual-edit-card :deep(.el-form-item:last-child) { margin-bottom: 0; }
.mf-header { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
.mf-title { font-size: 12px; font-weight: 600; color: var(--el-text-color-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.el-text-editor { outline: none; cursor: text; overflow: hidden; user-select: text; touch-action: auto; }
.el-image { width: 100%; height: 100%; object-fit: contain; }
.el-barcode, .el-qrcode { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #333; }
.barcode-bars { flex: 1; width: 80%; background: repeating-linear-gradient(90deg, #000 0 2px, #fff 2px 4px, #000 4px 5px, #fff 5px 8px); }
.qrcode-grid { flex: 1; width: 70%; margin: 2px; background: repeating-conic-gradient(#000 0 25%, #fff 0 50%) 50% / 6px 6px; }
.barcode-text { font-size: 9px; color: #000; line-height: 12px; }
/* 细线透明命中热区：上下各扩 8px，解决 Mac 高 DPI 下细线点不中的问题 */
.el-line-hit { width: 100%; height: 100%; display: flex; align-items: center; position: relative; cursor: move; }
.el-line-hit::before { content: ''; position: absolute; left: 0; right: 0; top: -8px; bottom: -8px; }
.el-line { width: 100%; } .el-rect, .el-ellipse { width: 100%; height: 100%; box-sizing: border-box; } .el-ellipse { border-radius: 50%; }
.palette { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.palette .el-button { margin: 0 !important; }
.field-group + .field-group { margin-top: 10px; }
.field-group-title { font-size: 12px; font-weight: 700; color: var(--el-color-primary); padding: 8px 6px 4px; margin-bottom: 6px; }
.field-list { display: flex; flex-wrap: wrap; gap: 4px; max-height: 220px; overflow: auto; }
.field-chip { font-size: 11px; padding: 2px 5px; background: var(--el-fill-color-light); color: var(--el-text-color-regular); border: 1px solid var(--el-border-color-lighter); border-radius: 3px; cursor: grab; user-select: none; }
.field-chip:hover { border-color: var(--el-color-primary); color: var(--el-color-primary); }
.field-chip:active { cursor: grabbing; }
.field-chip-disabled { opacity: 0.5; cursor: not-allowed; } .field-chip code { font-size: 10px; color: var(--el-text-color-secondary); }
.field-empty { font-size: 12px; color: var(--el-text-color-placeholder); padding: 8px; border: 1px dashed var(--el-border-color); border-radius: 4px; }
.inline-fields { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } .inline-fields :deep(.el-input-number) { width: 100px; }
.hidden-file-input { display: none; } .multi-selection { padding: 8px; background: var(--el-fill-color-light); border-radius: 4px; }
.preview-stage { display: flex; justify-content: center; padding: 16px; max-height: 65vh; overflow: auto; background: var(--el-fill-color-lighter); } .preview-canvas { border-style: solid; }
</style>

<!-- 打印样式需命中 teleport 到 body 的预览对话框，使用全局作用域；@page 尺寸由 printPageStyle 动态注入 -->
<style>
@media print {
  body * { visibility: hidden !important; }
  .el-overlay, .el-dialog, .el-dialog__body, .preview-stage {
    position: static !important; display: block !important; overflow: visible !important;
    max-height: none !important; height: auto !important; padding: 0 !important; margin: 0 !important;
  }
  .el-dialog__header, .el-dialog__footer { display: none !important; }
  .label-canvas.print-target, .label-canvas.print-target * { visibility: visible !important; }
  .label-canvas.print-target { position: relative; left: 0; top: 0; border: none; box-shadow: none; }
  .label-canvas.print-target .canvas-element { outline-color: transparent !important; }
}
</style>

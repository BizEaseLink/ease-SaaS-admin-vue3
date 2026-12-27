<!--
  FE-8.3 PC 标签打印
  流程：勾选来源单据 → 点击打印 → 创建待打印任务并进入「当前打印任务列表」
  → 列表中可改份数、分别「编辑表单」（填表单字段）或「编辑页面」（所见即所得直接改页面文字）
  → 打印前强制预览确认 → 按设置走普通浏览器打印或蓝牙热敏打印（203/300dpi，TSPL/CPCL/ESC/ZPL/PPLB）
  → 冻结模板与数据快照并写入打印方式/分辨率/指令/设备。
-->
<template>
  <div class="label-print-page">
    <el-card shadow="never" class="mb-12px">
      <template #header>标签打印 · 创建打印任务</template>
      <el-form :model="form" label-width="110px" inline>
        <el-form-item label="单据类型" required>
          <el-select v-model="selectedBizType" placeholder="选择单据类型" style="width: 170px" @change="onBizTypeChange">
            <el-option v-for="s in DOCUMENT_SOURCES" :key="s.bizType" :label="s.label" :value="s.bizType" />
          </el-select>
        </el-form-item>
        <el-form-item label="标签模板" required>
          <el-select v-model="form.templateId" placeholder="选择该单据类型的启用模板" filterable style="width: 250px" @change="onTemplateChange">
            <el-option
              v-for="t in filteredTemplates"
              :key="t.id"
              :label="`${t.templateName} (${t.templateCode}) v${t.currentVersion}${t.bizType ? '' : ' · 通用'}`"
              :value="t.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="默认份数">
          <el-input-number v-model="form.printCount" :min="1" :max="1000" controls-position="right" />
        </el-form-item>
      </el-form>

      <el-divider content-position="left">勾选来源单据并创建打印任务</el-divider>
      <el-form :model="form" label-width="110px" inline>
        <el-form-item label="单据类型">
          <span class="text-13px text-[var(--el-text-color-regular)]">{{ currentDocSource.label }}</span>
        </el-form-item>
        <el-form-item label="已勾选单据">
          <span class="text-13px text-[var(--el-text-color-regular)]">共 {{ batchSelectedIds.length }} 项</span>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="openCreateTasks">
            <Icon icon="mdi:printer" /> 打印
          </el-button>
        </el-form-item>
      </el-form>
      <DocumentPickerTable :source="currentDocSource" v-model:selected-ids="batchSelectedIds" />
    </el-card>

    <el-card shadow="never" class="mb-12px">
      <template #header>打印设置 · 普通打印 / 蓝牙热敏打印</template>
      <el-form label-width="110px" inline>
        <el-form-item label="打印方式">
          <el-radio-group v-model="thermalSettings.channel" @change="onChannelChange">
            <el-radio-button value="BROWSER">普通打印</el-radio-button>
            <el-radio-button value="BLUETOOTH">蓝牙热敏打印</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <template v-if="thermalSettings.channel === 'BLUETOOTH'">
          <el-form-item label="分辨率">
            <el-select v-model="thermalSettings.dpi" style="width: 215px">
              <el-option v-for="o in DPI_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="打印指令">
            <el-select v-model="thermalSettings.command" style="width: 215px">
              <el-option v-for="o in COMMAND_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="蓝牙设备">
            <span class="text-13px mr-8px text-[var(--el-text-color-regular)]">{{ thermalDevice?.name || '未选择' }}</span>
            <el-button size="small" type="primary" plain :loading="scanningBluetooth" @click="onSearchBluetooth">
              <Icon icon="mdi:bluetooth-connect" /> 搜索附近蓝牙
            </el-button>
            <el-button size="small" :loading="testingPrint" :disabled="!thermalDevice" @click="onTestBluetoothPrint">测试打印</el-button>
          </el-form-item>
        </template>
      </el-form>
      <div v-if="thermalSettings.channel === 'BLUETOOTH' && !bluetoothSupported" class="text-12px text-[var(--el-color-warning)]">
        当前浏览器不支持 Web Bluetooth（需 Chrome / Edge 且 HTTPS 或 localhost）；手机端需原生 App 打印桥。
      </div>
      <div v-else-if="thermalSettings.channel === 'BLUETOOTH' && thermalSettings.command === 'ESC'" class="text-12px text-[var(--el-text-color-secondary)]">
        ESC 走 58mm 连续小票纸，标签内容会按纸宽等比缩放打印。
      </div>
    </el-card>

    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <!-- 当前打印任务列表：可改份数、编辑表单/页面、开始打印（强制预览后执行） -->
        <el-tab-pane label="当前打印任务列表" name="current">
          <el-form :model="currentQuery" inline size="small" class="query-form">
            <el-form-item label="单据类型">
              <el-select v-model="currentQuery.bizType" clearable placeholder="全部单据类型" style="width: 160px">
                <el-option v-for="d in getStrDictOptions('FRUIT_PRINT_BIZ_TYPE')" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="创建时间">
              <el-date-picker
                v-model="currentQuery.createTimeRange"
                type="datetimerange"
                value-format="YYYY-MM-DD HH:mm:ss"
                :default-time="DEFAULT_RANGE_TIME"
                range-separator="至"
                start-placeholder="开始时间"
                end-placeholder="结束时间"
                style="width: 340px"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleCurrentQuery"><Icon icon="mdi:magnify" /> 查询</el-button>
              <el-button @click="resetCurrentQuery"><Icon icon="mdi:refresh" /> 重置</el-button>
            </el-form-item>
          </el-form>
          <div class="batch-bar">
            <span class="text-12px text-[var(--el-text-color-secondary)]">已勾选 {{ selectedCurrentJobs.length }} 条任务</span>
            <el-input-number v-model="batchCopies" :min="1" :max="1000" size="small" controls-position="right" style="width: 100px" />
            <el-button size="small" :disabled="!selectedCurrentJobs.length" @click="applyBatchCopies">应用份数</el-button>
            <el-button size="small" type="primary" :disabled="!selectedCurrentJobs.length" @click="openCards('print', selectedCurrentJobs)">
              <Icon icon="mdi:printer" /> 开始打印勾选任务
            </el-button>
          </div>
          <el-table v-loading="loading" :data="currentJobs" size="small" border @selection-change="onCurrentSelectionChange">
            <el-table-column type="selection" width="42" />
            <el-table-column prop="id" label="任务ID" width="90" />
            <el-table-column label="单据类型" width="130">
              <template #default="{ row }"><dict-tag type="FRUIT_PRINT_BIZ_TYPE" :value="row.bizType" /></template>
            </el-table-column>
            <el-table-column prop="bizId" label="来源单据" width="95" />
            <el-table-column prop="labelTitle" label="标签 / 明细" min-width="180" show-overflow-tooltip />
            <el-table-column prop="templateId" label="模板ID" width="80" />
            <el-table-column label="份数（页数）" width="130">
              <template #default="{ row }">
                <el-input-number v-model="row.printCount" :min="1" :max="1000" size="small" controls-position="right" style="width: 96px" @change="onJobCountChange(row)" />
              </template>
            </el-table-column>
            <el-table-column label="表单" width="90">
              <template #default="{ row }">
                <el-tag :type="formStatusType(row)" size="small">{{ formStatusLabel(row) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><dict-tag type="FRUIT_PRINT_STATUS" :value="row.status" /></template>
            </el-table-column>
            <el-table-column prop="operator" label="创建人" width="100" />
            <el-table-column label="创建时间" width="160">
              <template #default="{ row }">{{ fmtTime(row.createTime) }}</template>
            </el-table-column>
            <el-table-column label="操作" fixed="right" width="300">
              <template #default="{ row }">
                <el-button link type="primary" @click="openCards('form', [row])">编辑表单</el-button>
                <el-button link type="primary" @click="openCards('page', [row])">编辑页面</el-button>
                <el-button link type="success" @click="openCards('print', [row])">开始打印</el-button>
                <el-button link type="danger" @click="removeJob(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="currentQuery.pageNo"
            v-model:page-size="currentQuery.pageSize"
            :total="currentTotal"
            layout="total, prev, pager, next"
            class="mt-12px"
            @current-change="loadCurrentJobs"
          />
        </el-tab-pane>

        <!-- 历史打印任务 -->
        <el-tab-pane label="打印任务" name="job">
          <el-form :model="jobQuery" inline size="small" class="query-form">
            <el-form-item label="单据类型">
              <el-select v-model="jobQuery.bizType" clearable placeholder="全部单据类型" style="width: 160px">
                <el-option v-for="d in getStrDictOptions('FRUIT_PRINT_BIZ_TYPE')" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="打印状态">
              <el-select v-model="jobQuery.status" clearable placeholder="全部打印状态" style="width: 140px">
                <el-option v-for="d in getStrDictOptions('FRUIT_PRINT_STATUS')" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="操作人">
              <el-input v-model="jobQuery.operator" clearable placeholder="操作人" style="width: 130px" @keyup.enter="handleJobQuery" />
            </el-form-item>
            <el-form-item label="打印时间">
              <el-date-picker
                v-model="jobQuery.printTimeRange"
                type="datetimerange"
                value-format="YYYY-MM-DD HH:mm:ss"
                :default-time="DEFAULT_RANGE_TIME"
                range-separator="至"
                start-placeholder="开始时间"
                end-placeholder="结束时间"
                style="width: 340px"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleJobQuery"><Icon icon="mdi:magnify" /> 查询</el-button>
              <el-button @click="resetJobQuery"><Icon icon="mdi:refresh" /> 重置</el-button>
            </el-form-item>
          </el-form>
          <el-table v-loading="loading" :data="jobs" size="small" border>
            <el-table-column prop="id" label="任务ID" width="90" />
            <el-table-column label="单据类型" width="130">
              <template #default="{ row }"><dict-tag type="FRUIT_PRINT_BIZ_TYPE" :value="row.bizType" /></template>
            </el-table-column>
            <el-table-column prop="bizId" label="来源单据" width="100" />
            <el-table-column prop="labelTitle" label="标签 / 明细" min-width="160" show-overflow-tooltip />
            <el-table-column prop="templateId" label="模板ID" width="90" />
            <el-table-column prop="templateVersion" label="模板版本" width="90" />
            <el-table-column prop="printCount" label="份数" width="70" />
            <el-table-column label="打印状态" width="100">
              <template #default="{ row }"><dict-tag type="FRUIT_PRINT_STATUS" :value="row.status" /></template>
            </el-table-column>
            <el-table-column label="打印方式" width="120">
              <template #default="{ row }">
                <div>{{ row.adapterType === 'BLUETOOTH' ? '蓝牙热敏' : '普通打印' }}</div>
                <div v-if="row.deviceName" class="text-11px text-[var(--el-text-color-secondary)]">{{ row.deviceName }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="operator" label="操作人" width="100" />
            <el-table-column label="打印时间" width="160">
              <template #default="{ row }">{{ fmtTime(row.printTime) }}</template>
            </el-table-column>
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
          <el-form :model="recordQuery" inline size="small" class="query-form">
            <el-form-item label="操作人">
              <el-input v-model="recordQuery.operator" clearable placeholder="操作人" style="width: 130px" @keyup.enter="handleRecordQuery" />
            </el-form-item>
            <el-form-item label="打印时间">
              <el-date-picker
                v-model="recordQuery.printTimeRange"
                type="datetimerange"
                value-format="YYYY-MM-DD HH:mm:ss"
                :default-time="DEFAULT_RANGE_TIME"
                range-separator="至"
                start-placeholder="开始时间"
                end-placeholder="结束时间"
                style="width: 340px"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleRecordQuery"><Icon icon="mdi:magnify" /> 查询</el-button>
              <el-button @click="resetRecordQuery"><Icon icon="mdi:refresh" /> 重置</el-button>
            </el-form-item>
          </el-form>
          <el-table v-loading="loading" :data="records" size="small" border>
            <el-table-column prop="id" label="记录ID" width="90" />
            <el-table-column prop="printJobId" label="任务ID" width="90" />
            <el-table-column prop="printCount" label="份数" width="70" />
            <el-table-column label="打印时间" width="160">
              <template #default="{ row }">{{ fmtTime(row.printTime) }}</template>
            </el-table-column>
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

    <!-- 编辑表单 / 编辑页面 / 强制打印预览 -->
    <el-dialog
      v-model="previewVisible"
      :title="`${previewAction === 'form' ? '编辑表单' : previewAction === 'page' ? '编辑页面' : '打印预览'}（共 ${previewCards.length} 张标签 · ${previewSize.width}×${previewSize.height}mm${previewAction === 'print' ? ' · 请先核对再打印' : ''}）`"
      width="80vw"
      :close-on-click-modal="false"
    >
      <!-- 编辑表单：只展示模板配置的表单字段，按标签逐张填写 -->
      <div v-if="previewAction === 'form'" class="form-edit-stage">
        <el-card v-for="(card, cardIndex) in previewCards" :key="card.jobId" shadow="never" class="form-edit-card">
          <template #header>
            <div class="form-edit-card-header">
              <span>{{ card.title }}</span>
              <span class="preview-copies">
                份数（页数）
                <el-input-number v-model="card.copies" :min="1" :max="1000" size="small" controls-position="right" />
              </span>
            </div>
          </template>
          <el-form label-width="120px" size="small">
            <el-form-item v-for="item in formFieldsOf(card)" :key="item.field" :label="item.label">
              <FormFieldControl :item="item" v-model="previewCards[cardIndex].data[item.field]" />
            </el-form-item>
            <el-empty v-if="!formFieldsOf(card).length" description="该模板未配置表单字段，可点「编辑页面」直接修改页面内容" :image-size="60" />
          </el-form>
        </el-card>
      </div>
      <!-- 编辑页面 / 打印预览：所见即所得标签画布，全部文字类元素均可直接改 -->
      <div v-else class="preview-stage">
        <div v-for="(card, cardIndex) in previewCards" :key="card.jobId" class="preview-card">
          <div class="preview-card-title">
            <span>{{ card.title }}</span>
            <span class="preview-copies">
              份数（页数）
              <el-input-number v-model="card.copies" :min="1" :max="1000" size="small" controls-position="right" />
            </span>
          </div>
          <div
            v-for="copyIndex in Math.min(card.copies, 20)"
            :key="copyIndex"
            class="label-canvas print-target"
            :style="canvasStyle"
          >
            <div v-for="(el, index) in card.elements" :key="el.id" :style="elementStyle(el, index)" class="canvas-element">
              <div v-if="el.type === 'TEXT' || el.type === 'FORM'" class="el-form-field">
                <template v-if="el.type === 'FORM'">
                  <span class="el-form-label" :style="{ fontSize: `${el.labelFontSize ?? el.fontSize ?? 10}px` }">{{ resolveFieldLabel(el.field, templateJsonOf(card).manualFields, bizTypeOf(card)) }}</span>
                  <span class="el-form-colon" :style="{ fontSize: `${el.labelFontSize ?? el.fontSize ?? 10}px` }">：</span>
                </template>
                <el-input
                  v-model="previewCards[cardIndex].data[el.field || el.id]"
                  size="small"
                  class="el-form-input"
                  placeholder="点击输入"
                  :style="{ fontSize: `${el.fontSize ?? 10}px`, textAlign: el.align || 'left' }"
                />
              </div>
              <img v-else-if="el.type === 'IMAGE'" class="el-image" :src="el.src" alt="图片" />
              <div v-else-if="el.type === 'BARCODE' || el.type === 'QRCODE'" :class="el.type === 'BARCODE' ? 'el-barcode' : 'el-qrcode'">
                <LabelCodeGraphic
                  :type="el.type"
                  :value="String(card.data[el.field || el.id] ?? el.value ?? '')"
                  :caption="String(card.data[el.field || el.id] ?? el.value ?? '')"
                  :show-caption="previewAction !== 'page'"
                />
                <el-input
                  v-if="previewAction === 'page'"
                  v-model="previewCards[cardIndex].data[el.field || el.id]"
                  size="small"
                  class="code-edit-input"
                  placeholder="输入编码内容"
                />
              </div>
              <div v-else-if="el.type === 'LINE'" class="el-line-hit">
                <div class="el-line" :style="{ backgroundColor: el.color || '#000000', height: `${Math.max(0.5, (el.strokeWidth || 0.4) * PX_PER_MM)}px` }"></div>
              </div>
              <div v-else :class="el.type === 'ELLIPSE' ? 'el-ellipse' : 'el-rect'" :style="{ border: `${Math.max(0.5, (el.strokeWidth || 0.4) * PX_PER_MM)}px solid ${el.color || '#000000'}` }"></div>
            </div>
          </div>
        </div>
      </div>
      <p class="text-12px text-[var(--el-text-color-secondary)] mt-8px">
        <template v-if="previewAction === 'form'">按标签逐张填写表单字段与份数（页数）；普通字段、单据动态字段与页面样式可在「编辑页面」中修改。</template>
        <template v-else>普通字段、表单与单据动态字段均可直接在页面修改，样式 / 图形 / 图片保持模板设定；每张标签可单独调整份数（页数）。</template>
        <template v-if="previewAction === 'print' && thermalSettings.channel === 'BLUETOOTH'">
          将按 {{ thermalSettings.dpi === 'DEFAULT' ? '默认' : thermalSettings.dpi + 'dpi' }} / {{ resolvedThermalCommand }} 发送到蓝牙打印机{{ thermalDevice ? '（' + thermalDevice.name + '）' : '（请先搜索并选择设备）' }}，确认无误后点击「确认打印」。
        </template>
        <template v-else-if="previewAction === 'print'">请使用 {{ previewSize.width }}×{{ previewSize.height }}mm 标签纸，打印缩放 100%、关闭页眉页脚，确认无误后点击「确认打印」。</template>
      </p>
      <template #footer>
        <el-button @click="previewVisible = false">{{ previewAction === 'print' ? '返回修改' : '取消' }}</el-button>
        <el-button v-if="previewAction !== 'print'" type="primary" :loading="submitting" @click="saveEditedCards">
          <Icon icon="mdi:content-save-outline" /> 保存修改
        </el-button>
        <el-button v-else type="primary" :loading="submitting" @click="confirmPrint">
          <Icon icon="mdi:printer" /> 确认打印
        </el-button>
      </template>
    </el-dialog>

    <!-- 历史快照详情 -->
    <el-dialog v-model="snapshotVisible" title="打印记录快照（历史不被改写，INV-9）" width="720px">
      <el-descriptions :column="2" border size="small" class="mb-12px">
        <el-descriptions-item label="记录ID">{{ snapshot?.id }}</el-descriptions-item>
        <el-descriptions-item label="任务ID">{{ snapshot?.printJobId }}</el-descriptions-item>
        <el-descriptions-item label="打印份数">{{ snapshot?.printCount }}</el-descriptions-item>
        <el-descriptions-item label="打印方式">{{ snapshot?.adapterType === 'BLUETOOTH' ? '蓝牙热敏打印' : '普通打印' }}</el-descriptions-item>
        <el-descriptions-item label="分辨率">{{ snapshot?.printDpi ? (snapshot.printDpi === 'DEFAULT' ? '默认' : snapshot.printDpi + 'dpi') : '-' }}</el-descriptions-item>
        <el-descriptions-item label="打印指令">{{ snapshot?.printCommand || '-' }}</el-descriptions-item>
        <el-descriptions-item label="蓝牙设备">{{ snapshot?.deviceName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="操作人">{{ snapshot?.operator }}</el-descriptions-item>
        <el-descriptions-item label="打印时间">{{ fmtTime(snapshot?.printTime) }}</el-descriptions-item>
      </el-descriptions>
      <div class="text-13px font-bold mb-4px">模板 JSON 快照</div>
      <el-input :model-value="snapshot?.templateSnapshot" type="textarea" :rows="5" readonly />
      <div class="text-13px font-bold mt-12px mb-4px">注入后数据快照</div>
      <el-input :model-value="snapshot?.dataSnapshot" type="textarea" :rows="6" readonly />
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
  MANUAL_FIELD_PREFIX,
  type LabelTemplateResp,
  type LabelTemplateJson,
  type ManualControlType
} from '@/api/fruit/labelTemplate'
import { LabelPrintApi, type FruitPrintJobResp, type FruitPrintRecordResp } from '@/api/fruit/labelPrint'
import FormFieldControl, { type PrintFormItem } from './FormFieldControl.vue'
import { RawMaterialReceiptApi } from '@/api/fruit/raw-receipt'
import { DeliveryOrderApi } from '@/api/fruit/delivery-order'
import { getStrDictOptions } from '@/utils/dict'
import { formatDate } from '@/utils/formatTime'
import { PX_PER_MM, resolveFieldLabel } from '../labelDesigner/labelDesignerUtils'
import LabelCodeGraphic from '../labelDesigner/LabelCodeGraphic.vue'
import DocumentPickerTable from './DocumentPickerTable.vue'
import { DOCUMENT_SOURCES, DEFAULT_DOCUMENT_BIZ_TYPE, getDocumentSource } from './documentSources'
import {
  COMMAND_OPTIONS,
  DPI_OPTIONS,
  discoverAndSelectPrinter,
  isThermalBluetoothSupported,
  printThermalLabels,
  resolveCommand,
  restoreLastPrinter,
  type ThermalLabelInput,
  type ThermalPrintDevice,
  type ThermalPrintSettings
} from './thermal'

defineOptions({ name: 'FruitLabelPrint' })

const PRINT_PAGE_STYLE_ID = 'fruit-label-print-page-style'

/** Element Plus 的 default-time 必须用 Date 对象，传 '00:00:00' 字符串会被 dayjs 解析为 Invalid Date */
const DEFAULT_RANGE_TIME = [
  new Date(2000, 0, 1, 0, 0, 0),
  new Date(2000, 0, 1, 23, 59, 59)
]

interface LabelRow {
  bizId?: number
  title: string
  data: Record<string, any>
}
interface PreviewCard {
  jobId: number
  title: string
  copies: number
  data: Record<string, any>
  elements: any[]
  templateId: number
  bizType: string
}

const selectedBizType = ref<string>(DEFAULT_DOCUMENT_BIZ_TYPE)
const templates = ref<LabelTemplateResp[]>([])
const filteredTemplates = computed(() => templates.value.filter((t) => !t.bizType || t.bizType === selectedBizType.value))
const form = reactive({
  templateId: undefined as number | undefined,
  printCount: 1
})
const batchSelectedIds = ref<number[]>([])
const currentDocSource = computed(() => getDocumentSource(selectedBizType.value))
const submitting = ref(false)
const loading = ref(false)
const activeTab = ref('current')
const templateJsonCache = new Map<number, LabelTemplateJson>()

const bluetoothSupported = isThermalBluetoothSupported()
const thermalSettings = reactive<ThermalPrintSettings>({
  channel: 'BROWSER',
  dpi: 'DEFAULT',
  command: 'DEFAULT'
})
const thermalDevice = ref<ThermalPrintDevice | null>(null)
const scanningBluetooth = ref(false)
const testingPrint = ref(false)
const resolvedThermalCommand = computed(() => resolveCommand(thermalSettings.command, thermalDevice.value?.serviceUuid))

const currentJobs = ref<FruitPrintJobResp[]>([])
const currentTotal = ref(0)
const selectedCurrentJobs = ref<FruitPrintJobResp[]>([])
const batchCopies = ref(1)
const currentQuery = reactive({
  pageNo: 1,
  pageSize: 20,
  bizType: undefined as string | undefined,
  createTimeRange: undefined as string[] | null | undefined
})
const jobs = ref<FruitPrintJobResp[]>([])
const jobTotal = ref(0)
const jobQuery = reactive({
  pageNo: 1,
  pageSize: 20,
  bizType: undefined as string | undefined,
  status: undefined as string | undefined,
  operator: undefined as string | undefined,
  printTimeRange: undefined as string[] | null | undefined
})
const records = ref<FruitPrintRecordResp[]>([])
const recordTotal = ref(0)
const recordQuery = reactive({
  pageNo: 1,
  pageSize: 20,
  operator: undefined as string | undefined,
  printTimeRange: undefined as string[] | null | undefined
})

const previewVisible = ref(false)
const previewAction = ref<'form' | 'page' | 'print'>('print')
const previewCards = ref<PreviewCard[]>([])
const previewSize = reactive({ width: LABEL_WIDTH_MM, height: LABEL_HEIGHT_MM })
const snapshotVisible = ref(false)
const snapshot = ref<FruitPrintRecordResp | null>(null)

const canvasStyle = computed(() => ({
  width: `${previewSize.width * PX_PER_MM}px`,
  height: `${previewSize.height * PX_PER_MM}px`
}))

/** 兼容后端毫秒时间戳 / 秒级时间戳 / 时间字符串，避免直接渲染出 NaN 或长数字 */
function fmtTime(value: unknown): string {
  if (value == null || value === '') return '-'
  if (typeof value === 'number' && value > 0 && value < 1e11) return formatDate(value * 1000) || '-'
  return formatDate(value as Parameters<typeof formatDate>[0]) || '-'
}

function elementStyle(el: any, index: number) {
  const sx = el.flipH ? -1 : 1
  const sy = el.flipV ? -1 : 1
  return {
    left: `${el.x * PX_PER_MM}px`,
    top: `${el.y * PX_PER_MM}px`,
    width: `${el.w * PX_PER_MM}px`,
    height: `${el.h * PX_PER_MM}px`,
    transform: `rotate(${el.rotation || 0}deg) scale(${sx}, ${sy})`,
    zIndex: index + 1
  }
}

function buildPreviewElements(parsed: LabelTemplateJson) {
  // 保留模板写死的条码/二维码 value，绑定字段的最终取值由 card.data 提供
  return (parsed.elements || []).map((el) => ({ ...el }))
}

/** 创建待打印任务时：单据动态字段自动带出，表单字段留空，固定文字以元素 id 存初值 */
function buildInitialData(parsed: LabelTemplateJson, row: LabelRow): Record<string, any> {
  const data: Record<string, any> = { ...row.data }
  for (const mf of parsed.manualFields || []) {
    data[MANUAL_FIELD_PREFIX + mf.id] = ''
  }
  for (const el of parsed.elements || []) {
    if (el.type === 'TEXT' && !el.field) {
      data[el.id] = el.text ?? ''
    }
  }
  return data
}

function parseDataJson(json?: string): Record<string, any> {
  if (!json) return {}
  try {
    const parsed = JSON.parse(json)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function formStatusLabel(row: FruitPrintJobResp): string {
  const data = parseDataJson(row.dataJson)
  const fields = Object.keys(data).filter((k) => k.startsWith(MANUAL_FIELD_PREFIX))
  if (!fields.length) return '无需填写'
  return fields.every((k) => String(data[k] ?? '').trim() !== '') ? '已填写' : '待填写'
}

function formStatusType(row: FruitPrintJobResp): 'success' | 'warning' | 'info' {
  const label = formStatusLabel(row)
  return label === '已填写' ? 'success' : label === '待填写' ? 'warning' : 'info'
}

function templateJsonOf(card: PreviewCard): LabelTemplateJson {
  return templateJsonCache.get(card.templateId) || { width: LABEL_WIDTH_MM, height: LABEL_HEIGHT_MM, elements: [] }
}

function bizTypeOf(card: PreviewCard): string {
  return card.bizType
}

/** 编辑表单时展示的字段：优先取模板表单配置，兼容仅放了 FORM 元素的老模板 */
function formFieldsOf(card: PreviewCard): PrintFormItem[] {
  const parsed = templateJsonOf(card)
  const fromManual = (parsed.manualFields || []).map((mf) => ({
    field: MANUAL_FIELD_PREFIX + mf.id,
    label: mf.label,
    control: mf.control,
    options: mf.options
  }))
  if (fromManual.length) return fromManual
  return (parsed.elements || [])
    .filter((el) => el.type === 'FORM' && el.field)
    .map((el) => ({
      field: el.field as string,
      label: resolveFieldLabel(el.field, parsed.manualFields, card.bizType),
      control: 'input' as ManualControlType
    }))
}

/** 原料验收单表头 + 明细行数据组装（明细字段以 item. 前缀区分） */
function buildRawReceiptRowData(detail: any, item?: any): Record<string, any> {
  return {
    receiptNo: detail?.receiptNo,
    supplierName: detail?.supplierName,
    receiptDate: detail?.receiptDate,
    status: detail?.status,
    totalSupplierWeight: detail?.totalSupplierWeight,
    totalDeductionWeight: detail?.totalDeductionWeight,
    totalAcceptedWeight: detail?.totalAcceptedWeight,
    totalAmount: detail?.totalAmount,
    remark: detail?.remark,
    createTime: detail?.createTime,
    productName: item?.productName,
    weight: item?.acceptedWeight,
    'item.fruitTypeName': item?.fruitTypeName,
    'item.productName': item?.productName,
    'item.supplierWeight': item?.supplierWeight,
    'item.deductionRate': item?.deductionRate,
    'item.deductionWeight': item?.deductionWeight,
    'item.acceptedWeight': item?.acceptedWeight,
    'item.deductionReason': item?.deductionReason,
    'item.unitPrice': item?.unitPrice,
    'item.settlementAmount': item?.settlementAmount,
    'item.remark': item?.remark
  }
}

/** 发货单表头 + 明细行数据组装（明细字段以 item. 前缀区分） */
function buildDeliveryRowData(detail: any, item?: any): Record<string, any> {
  return {
    deliveryNo: detail?.deliveryNo,
    customerName: detail?.customerName,
    warehouseName: detail?.warehouseName,
    deliveryTime: detail?.deliveryTime,
    totalAmount: detail?.totalAmount,
    status: detail?.status,
    confirmUser: detail?.confirmUser,
    confirmTime: detail?.confirmTime,
    cancelReason: detail?.cancelReason,
    remark: detail?.remark,
    createTime: detail?.createTime,
    'item.productName': item?.productName,
    'item.quantity': item?.quantity,
    'item.unitPrice': item?.unitPrice,
    'item.amount': item?.amount,
    'item.batchId': item?.batchId,
    orderNo: detail?.orderId,
    productName: item?.productName,
    batchNo: item?.batchId,
    weight: item?.quantity,
    unit: 'kg'
  }
}

/** 按单据 ID 加载真实数据，原料验收单/发货单每条明细展开一张标签 */
async function buildPrintRows(bizIds: number[]): Promise<LabelRow[]> {
  if (selectedBizType.value === 'SALES_DELIVERY') {
    const rows: LabelRow[] = []
    for (const id of bizIds) {
      const detail = await DeliveryOrderApi.getDeliveryOrder(id)
      const items = detail?.items || []
      if (items.length) {
        items.forEach((item: any, idx: number) => {
          rows.push({
            bizId: id,
            title: `${detail?.deliveryNo || `#${id}`} · 明细 ${idx + 1}（${item.productName || ''}）`,
            data: buildDeliveryRowData(detail, item)
          })
        })
      } else {
        rows.push({ bizId: id, title: `${detail?.deliveryNo || `#${id}`}`, data: buildDeliveryRowData(detail) })
      }
    }
    return rows
  }
  if (selectedBizType.value === 'RAW_RECEIPT') {
    const rows: LabelRow[] = []
    for (const id of bizIds) {
      const detail = await RawMaterialReceiptApi.getRawMaterialReceipt(id)
      const items = detail?.items || []
      if (items.length) {
        items.forEach((item: any, idx: number) => {
          rows.push({
            bizId: id,
            title: `${detail?.receiptNo || `#${id}`} · 明细 ${idx + 1}（${item.productName || item.fruitTypeName || ''}）`,
            data: buildRawReceiptRowData(detail, item)
          })
        })
      } else {
        rows.push({ bizId: id, title: `${detail?.receiptNo || `#${id}`}`, data: buildRawReceiptRowData(detail) })
      }
    }
    return rows
  }
  return bizIds.map((id) => ({ bizId: id, title: `${currentDocSource.value.label} #${id}`, data: {} }))
}

async function loadTemplateJsonById(templateId: number): Promise<LabelTemplateJson> {
  const cached = templateJsonCache.get(templateId)
  if (cached) return cached
  const res = await LabelTemplateApi.getTemplate(templateId)
  const parsed = JSON.parse(res.templateJson || '{}') as LabelTemplateJson
  templateJsonCache.set(templateId, parsed)
  return parsed
}

async function loadTemplates() {
  const res = await LabelTemplateApi.getPage({ pageNo: 1, pageSize: 100, status: 'ENABLED', bizType: selectedBizType.value })
  templates.value = res?.list || []
  if (form.templateId && !filteredTemplates.value.some((t) => t.id === form.templateId)) {
    form.templateId = undefined
  }
  if (!form.templateId && filteredTemplates.value.length > 0) {
    form.templateId = filteredTemplates.value[0].id
  }
}

async function onTemplateChange() {
  if (form.templateId) await loadTemplateJsonById(form.templateId)
}

async function onBizTypeChange() {
  batchSelectedIds.value = []
  form.templateId = undefined
  await loadTemplates()
}

function validateForm(): boolean {
  if (!form.templateId) {
    ElMessage.warning('请选择当前单据类型下的标签模板')
    return false
  }
  return true
}

/** 点击打印：按勾选单据展开标签行，创建待打印任务并进入当前任务列表（不直接打印） */
async function openCreateTasks() {
  if (!validateForm()) return
  const bizIds = batchSelectedIds.value
  if (!bizIds.length) {
    ElMessage.warning('请勾选要打印的单据')
    return
  }
  submitting.value = true
  try {
    const parsed = await loadTemplateJsonById(form.templateId!)
    const rows = await buildPrintRows(bizIds)
    if ((selectedBizType.value === 'RAW_RECEIPT' || selectedBizType.value === 'SALES_DELIVERY') && !rows.length) {
      ElMessage.warning('未查询到单据数据')
      return
    }
    const tpl = filteredTemplates.value.find((t) => t.id === form.templateId)
    const items = rows.map((row) => ({
      bizType: selectedBizType.value,
      bizId: row.bizId,
      labelTitle: row.title,
      templateId: form.templateId!,
      templateVersion: tpl?.currentVersion,
      printCount: form.printCount,
      data: buildInitialData(parsed, row)
    }))
    await LabelPrintApi.draftCreateJob(items)
    ElMessage.success(`已创建 ${items.length} 条待打印任务，可在当前任务列表编辑表单、份数并预览打印`)
    activeTab.value = 'current'
    currentQuery.pageNo = 1
    await loadCurrentJobs()
  } finally {
    submitting.value = false
  }
}

function buildPrintTimeParams(query: { printTimeRange?: string[] | null }) {
  return {
    printTimeStart: query.printTimeRange?.[0] || undefined,
    printTimeEnd: query.printTimeRange?.[1] || undefined
  }
}
function buildCreateTimeParams(query: { createTimeRange?: string[] | null }) {
  return {
    createTimeStart: query.createTimeRange?.[0] || undefined,
    createTimeEnd: query.createTimeRange?.[1] || undefined
  }
}

async function loadCurrentJobs() {
  loading.value = true
  try {
    const res = await LabelPrintApi.pageJob({
      pageNo: currentQuery.pageNo,
      pageSize: currentQuery.pageSize,
      status: 'PENDING',
      bizType: currentQuery.bizType,
      ...buildCreateTimeParams(currentQuery)
    })
    currentJobs.value = res?.list || []
    currentTotal.value = res?.total || 0
  } finally {
    loading.value = false
  }
}
function handleCurrentQuery() {
  currentQuery.pageNo = 1
  void loadCurrentJobs()
}
function resetCurrentQuery() {
  currentQuery.bizType = undefined
  currentQuery.createTimeRange = null
  handleCurrentQuery()
}
function onCurrentSelectionChange(rows: FruitPrintJobResp[]) {
  selectedCurrentJobs.value = rows
}

async function onJobCountChange(row: FruitPrintJobResp) {
  try {
    await LabelPrintApi.updateJob({ id: row.id, printCount: row.printCount })
  } catch {
    await loadCurrentJobs()
  }
}

async function applyBatchCopies() {
  if (!selectedCurrentJobs.value.length) return
  submitting.value = true
  try {
    for (const row of selectedCurrentJobs.value) {
      await LabelPrintApi.updateJob({ id: row.id, printCount: batchCopies.value })
    }
    ElMessage.success(`已将 ${selectedCurrentJobs.value.length} 条任务份数设为 ${batchCopies.value}`)
    await loadCurrentJobs()
  } finally {
    submitting.value = false
  }
}

async function removeJob(row: FruitPrintJobResp) {
  try {
    await ElMessageBox.confirm(`确定删除待打印任务 #${row.id}（${row.labelTitle || '标签'}）吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await LabelPrintApi.deleteJob(row.id)
  ElMessage.success('已删除待打印任务')
  await loadCurrentJobs()
}

/** 打开编辑表单 / 编辑页面 / 强制打印预览：表单与页面共用同一份任务数据 */
async function openCards(action: 'form' | 'page' | 'print', rows: FruitPrintJobResp[]) {
  if (!rows.length) {
    ElMessage.warning('请先勾选任务')
    return
  }
  submitting.value = true
  try {
    const cards: PreviewCard[] = []
    for (const job of rows) {
      const parsed = await loadTemplateJsonById(job.templateId)
      const data = parseDataJson(job.dataJson)
      for (const [index, el] of (parsed.elements || []).entries()) {
        // 兼容老模板缺少 id 的元素，保证编辑页面每一处内容都有独立绑定键
        if (!el.id) el.id = `el_${index}`
        if (!el.field && data[el.id] === undefined) {
          if (el.type === 'TEXT') data[el.id] = el.text ?? ''
          else if (el.type === 'BARCODE' || el.type === 'QRCODE') data[el.id] = el.value ?? ''
        }
      }
      cards.push({
        jobId: job.id,
        title: job.labelTitle || `任务 #${job.id}`,
        copies: job.printCount || 1,
        data,
        elements: buildPreviewElements(parsed),
        templateId: job.templateId,
        bizType: job.bizType
      })
    }
    const firstParsed = await loadTemplateJsonById(rows[0].templateId)
    previewSize.width = firstParsed.width || LABEL_WIDTH_MM
    previewSize.height = firstParsed.height || LABEL_HEIGHT_MM
    previewCards.value = cards
    previewAction.value = action
    injectPrintPageStyle()
    previewVisible.value = true
  } finally {
    submitting.value = false
  }
}

/** 编辑表单/编辑页面保存：份数与最终数据写回待打印任务，不冻结快照 */
async function saveEditedCards() {
  submitting.value = true
  try {
    for (const card of previewCards.value) {
      await LabelPrintApi.updateJob({ id: card.jobId, printCount: card.copies, data: card.data })
    }
    ElMessage.success('已保存表单、页面与份数修改')
    previewVisible.value = false
    await loadCurrentJobs()
  } finally {
    submitting.value = false
  }
}

/** 动态注入 @page 物理尺寸，确保浏览器打印与画布尺寸一致 */
function injectPrintPageStyle() {
  let style = document.getElementById(PRINT_PAGE_STYLE_ID) as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = PRINT_PAGE_STYLE_ID
    document.head.appendChild(style)
  }
  style.textContent = `@media print { @page { size: ${previewSize.width}mm ${previewSize.height}mm; margin: 0; } }`
}

async function onChannelChange() {
  if (thermalSettings.channel === 'BLUETOOTH' && !thermalDevice.value) {
    thermalDevice.value = await restoreLastPrinter()
  }
}

async function onSearchBluetooth(): Promise<ThermalPrintDevice> {
  if (!bluetoothSupported) {
    ElMessage.warning('当前浏览器不支持蓝牙打印，请使用 Chrome / Edge（HTTPS 或 localhost）')
    throw new Error('当前环境不支持蓝牙打印')
  }
  scanningBluetooth.value = true
  try {
    const device = await discoverAndSelectPrinter()
    thermalDevice.value = device
    ElMessage.success(`已连接蓝牙打印机：${device.name}`)
    return device
  } catch (e: any) {
    if (e?.name !== 'NotFoundError') {
      ElMessage.error(`蓝牙搜索/连接失败：${e?.message || '未知错误'}`)
    }
    throw e
  } finally {
    scanningBluetooth.value = false
  }
}

async function ensureThermalDevice(): Promise<ThermalPrintDevice> {
  if (thermalDevice.value) return thermalDevice.value
  const restored = await restoreLastPrinter()
  if (restored) {
    thermalDevice.value = restored
    return restored
  }
  return await onSearchBluetooth()
}

function buildThermalInputs(): ThermalLabelInput[] {
  return previewCards.value.map((card) => ({
    title: card.title,
    template: templateJsonOf(card),
    data: card.data,
    copies: card.copies
  }))
}

/** 测试打印：用当前模板发一张空白测试标签，验证设备、分辨率与指令是否匹配 */
async function onTestBluetoothPrint() {
  const device = thermalDevice.value
  if (!device) return
  const tplId = form.templateId || filteredTemplates.value[0]?.id
  if (!tplId) {
    ElMessage.warning('请先选择标签模板')
    return
  }
  const parsed = await loadTemplateJsonById(tplId)
  const data: Record<string, any> = {}
  for (const el of parsed.elements || []) {
    if (el.type === 'TEXT' && !el.field && el.id) data[el.id] = el.text ?? ''
  }
  testingPrint.value = true
  try {
    const result = await printThermalLabels(
      [{ title: '蓝牙测试打印', template: parsed, data, copies: 1 }],
      device,
      thermalSettings
    )
    ElMessage.success(`测试打印已发送：${result.command} / ${result.dpi}dpi`)
  } catch (e: any) {
    ElMessage.error(`测试打印失败：${e?.message || '未知错误'}`)
  } finally {
    testingPrint.value = false
  }
}

/** 仅在强制预览确认后执行：蓝牙发送成功或普通打印冻结快照后才置「已打印」 */
async function confirmPrint() {
  if (!previewVisible.value || previewAction.value !== 'print') return
  submitting.value = true
  try {
    const isBluetooth = thermalSettings.channel === 'BLUETOOTH'
    const device = isBluetooth ? await ensureThermalDevice() : null
    if (isBluetooth && device) {
      // 蓝牙出纸失败时任务仍为 PENDING，可重试，避免假报「已打印」
      const result = await printThermalLabels(buildThermalInputs(), device, thermalSettings)
      for (const card of previewCards.value) {
        await LabelPrintApi.executeJob({
          id: card.jobId,
          printCount: card.copies,
          data: card.data,
          adapterType: 'BLUETOOTH',
          dpi: thermalSettings.dpi,
          command: result.command,
          deviceName: device.name
        })
      }
      ElMessage.success(`已通过蓝牙发送 ${result.labels} 张标签 / ${result.copies} 份（${result.command} · ${result.dpi}dpi），快照已冻结`)
    } else {
      for (const card of previewCards.value) {
        await LabelPrintApi.executeJob({
          id: card.jobId,
          printCount: card.copies,
          data: card.data,
          adapterType: 'BROWSER'
        })
      }
      ElMessage.success(`已完成 ${previewCards.value.length} 张标签打印，状态已更新为「已打印」，快照已冻结`)
    }
    previewVisible.value = false
    await Promise.all([loadCurrentJobs(), loadJobs(), loadRecords()])
    if (!isBluetooth) window.print()
  } finally {
    submitting.value = false
  }
}

async function loadJobs() {
  loading.value = true
  try {
    const res = await LabelPrintApi.pageJob({
      pageNo: jobQuery.pageNo,
      pageSize: jobQuery.pageSize,
      bizType: jobQuery.bizType,
      status: jobQuery.status,
      operator: jobQuery.operator,
      ...buildPrintTimeParams(jobQuery)
    })
    jobs.value = res?.list || []
    jobTotal.value = res?.total || 0
  } finally {
    loading.value = false
  }
}
function handleJobQuery() {
  jobQuery.pageNo = 1
  void loadJobs()
}
function resetJobQuery() {
  Object.assign(jobQuery, { bizType: undefined, status: undefined, operator: undefined })
  jobQuery.printTimeRange = null
  handleJobQuery()
}

async function loadRecords() {
  loading.value = true
  try {
    const res = await LabelPrintApi.pageRecord({
      pageNo: recordQuery.pageNo,
      pageSize: recordQuery.pageSize,
      operator: recordQuery.operator,
      ...buildPrintTimeParams(recordQuery)
    })
    records.value = res?.list || []
    recordTotal.value = res?.total || 0
  } finally {
    loading.value = false
  }
}
function handleRecordQuery() {
  recordQuery.pageNo = 1
  void loadRecords()
}
function resetRecordQuery() {
  recordQuery.operator = undefined
  recordQuery.printTimeRange = null
  handleRecordQuery()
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
  await Promise.all([loadCurrentJobs(), loadJobs(), loadRecords()])
  if (bluetoothSupported) {
    restoreLastPrinter().then((device) => {
      thermalDevice.value = device
    }).catch(() => {})
  }
})
</script>

<style scoped>
.label-print-page { padding: 12px; }
.query-form { margin-bottom: 8px; }
.batch-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.form-edit-stage { display: flex; flex-direction: column; gap: 12px; max-height: 65vh; overflow: auto; padding: 4px; background: var(--el-fill-color-lighter); }
.form-edit-card :deep(.el-card__header) { padding: 8px 12px; }
.form-edit-card :deep(.el-card__body) { padding: 12px; }
.form-edit-card-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; }
.preview-stage { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 16px; padding: 16px; max-height: 65vh; overflow: auto; background: var(--el-fill-color-lighter); }
.preview-card { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.preview-card-title { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--el-text-color-regular); }
.preview-copies { display: inline-flex; align-items: center; gap: 4px; }
.preview-copies :deep(.el-input-number) { width: 100px; }
.label-canvas { position: relative; background: #fff; border: 1px solid #909399; flex-shrink: 0; }
.canvas-element { position: absolute; box-sizing: border-box; overflow: visible; border: 1px solid transparent; }
.el-form-field { width: 100%; height: 100%; display: flex; align-items: center; white-space: nowrap; color: #000; overflow: hidden; }
.el-form-label, .el-form-colon { flex-shrink: 0; }
.el-form-input { flex: 1; min-width: 0; }
.el-form-input :deep(.el-input__wrapper) { box-shadow: none !important; background: transparent !important; padding: 0 2px !important; border-radius: 0; }
.el-form-input :deep(.el-input__inner) { color: #000; padding: 0 !important; height: 22px; text-align: inherit; }
.el-form-input:hover :deep(.el-input__wrapper), .el-form-input:focus-within :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset !important;
}
.code-edit-input { flex: none; width: 100%; height: 16px; line-height: 16px; }
.code-edit-input :deep(.el-input__wrapper) { box-shadow: none !important; background: rgba(255, 255, 255, 0.85) !important; padding: 0 2px !important; }
.code-edit-input :deep(.el-input__inner) { color: #000; font-size: 8px; padding: 0 !important; height: 16px; }
.code-edit-input:hover :deep(.el-input__wrapper), .code-edit-input:focus-within :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset !important;
}
.el-image { width: 100%; height: 100%; object-fit: contain; }
.el-barcode, .el-qrcode { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #333; }
.barcode-bars { flex: 1; width: 80%; background: repeating-linear-gradient(90deg, #000 0 2px, #fff 2px 4px, #000 4px 5px, #fff 5px 8px); }
.qrcode-grid { flex: 1; width: 70%; margin: 2px; background: repeating-conic-gradient(#000 0 25%, #fff 0 50%) 50% / 6px 6px; }
.barcode-text { font-size: 9px; line-height: 12px; }
.el-line-hit { width: 100%; height: 100%; display: flex; align-items: center; }
.el-line { width: 100%; }
.el-rect, .el-ellipse { width: 100%; height: 100%; box-sizing: border-box; }
.el-ellipse { border-radius: 50%; }
</style>

<style>
@media print {
  body * { visibility: hidden !important; }
  .el-overlay, .el-dialog, .el-dialog__body, .preview-stage, .preview-card {
    position: static !important; display: block !important; overflow: visible !important;
    max-height: none !important; height: auto !important; width: auto !important;
    padding: 0 !important; margin: 0 !important; background: none !important;
  }
  .el-dialog__header, .el-dialog__footer, .preview-card-title { display: none !important; }
  .label-canvas.print-target, .label-canvas.print-target * { visibility: visible !important; }
  .label-canvas.print-target {
    position: relative !important; left: auto !important; top: auto !important;
    border: none; break-after: page; page-break-after: always;
  }
}
</style>

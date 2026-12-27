<!--
  Word 单据报告：客户对账表 / 出货单 / 检验报告 / 报价单
  前两类读取业务数据汇总生成 .docx；检验报告支持自有 .docx 模板占位符填充；
  报价单按录入内容生成 .docx（系统暂无报价单数据表）。
-->
<template>
  <div class="word-report-page">
    <el-tabs v-model="pageMode" class="mb-12px">
      <el-tab-pane label="生成报告" name="create" />
      <el-tab-pane label="生成记录" name="records" />
    </el-tabs>

    <template v-if="pageMode === 'create'">
    <el-alert
      v-if="previewRecordInfo"
      :title="`正在预览历史生成记录：${previewRecordInfo}（数据为生成时快照，非实时业务数据）`"
      type="info"
      show-icon
      class="mb-12px"
    >
      <template #default>
        <el-button link type="primary" @click="backToRecordList">返回生成记录列表</el-button>
      </template>
    </el-alert>
    <el-card shadow="never" class="mb-12px">
      <template #header>
        <div class="flex items-center justify-between">
          <span>Word 单据报告</span>
          <span class="text-12px text-#909399">选择报告类型，预览后生成并下载 .docx</span>
        </div>
      </template>
      <el-radio-group v-model="reportType" size="large" class="report-type-group">
        <el-radio-button v-for="t in REPORT_TYPES" :key="t.value" :value="t.value">
          <Icon :icon="t.icon" class="mr-4px" />{{ t.label }}
        </el-radio-button>
      </el-radio-group>
    </el-card>

    <!-- 1. 客户对账表 -->
    <el-card v-if="reportType === 'statement'" shadow="never" class="mb-12px">
      <template #header>客户对账表 · 条件</template>
      <el-form label-width="100px" class="report-form">
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12" :md="8">
            <el-form-item label="客户" required>
              <el-select
                v-model="statementReq.customerId"
                filterable
                clearable
                placeholder="请选择客户"
                class="!w-full"
                @change="statementData = null"
              >
                <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12" :md="10">
            <el-form-item label="对账期间" required>
              <el-date-picker
                v-model="statementRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                class="!w-full"
                @change="statementData = null"
              />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="24" :md="8">
            <el-form-item label="显示明细">
              <el-select
                v-model="statementSections"
                multiple
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择要显示的明细"
                class="!w-full"
              >
                <el-option label="一、本期发货明细" value="delivery" />
                <el-option label="二、退货 / 折让明细" value="adjustment" />
                <el-option label="三、收款明细" value="payment" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="24" :md="8">
            <el-form-item label="显示汇总">
              <el-select
                v-model="statementSummaryItems"
                multiple
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择要显示的汇总项"
                class="!w-full"
              >
                <el-option label="期初应收" value="opening" />
                <el-option label="本期发货" value="delivery" />
                <el-option label="退货 / 折让" value="adjustment" />
                <el-option label="已付（核销）" value="paid" />
                <el-option label="期末欠款" value="closing" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="24" :md="6">
            <el-form-item label-width="0">
              <el-button type="primary" :loading="loading" @click="loadStatement">查询预览</el-button>
              <el-button type="success" :loading="generating" @click="downloadStatement">
                <Icon icon="ep:download" /> 生成 Word
              </el-button>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </el-card>

    <el-card v-if="reportType === 'statement' && statementData" shadow="never" class="report-preview print-target" :class="{ 'is-landscape': printOrientation === 'landscape' }">
      <template #header>
        <div class="flex justify-between items-center">
          <span>客户对账表（预览）</span>
          <div class="flex items-center gap-2">
            <el-radio-group v-model="printOrientation" size="small">
              <el-radio-button value="portrait">纵向</el-radio-button>
              <el-radio-button value="landscape">横向</el-radio-button>
            </el-radio-group>
            <el-button size="small" @click="handlePrint">打印 / PDF</el-button>
          </div>
        </div>
      </template>
      <h2 class="report-title">客户对账表</h2>
      <p class="report-meta">
        客户名称：{{ statementData.customerName }}　　对账期间：{{ statementData.startDate }} 至 {{ statementData.endDate }}
      </p>
      <p class="report-meta">
        联系人：{{ statementData.contactName || '-' }}　电话：{{ statementData.contactMobile || '-' }}
        　客户地址：{{ statementData.address || '-' }}
      </p>
      <div v-if="statementSummaryItems.length" class="summary-grid">
        <div v-if="statementSummaryItems.includes('opening')" class="summary-item">
          <span>期初应收</span><b>{{ fmt(statementData.openingBalance) }}</b>
        </div>
        <div v-if="statementSummaryItems.includes('delivery')" class="summary-item">
          <span>本期发货</span><b>{{ fmt(statementData.deliveryAmount) }}</b>
        </div>
        <div v-if="statementSummaryItems.includes('adjustment')" class="summary-item">
          <span>退货 / 折让</span><b>- {{ fmt(adjTotal) }}</b>
        </div>
        <div v-if="statementSummaryItems.includes('paid')" class="summary-item">
          <span>已付（核销）</span><b>- {{ fmt(statementData.paidAmount) }}</b>
        </div>
        <div v-if="statementSummaryItems.includes('closing')" class="summary-item highlight">
          <span>期末欠款</span><b>{{ fmt(statementData.closingBalance) }}</b>
        </div>
      </div>
      <template v-if="statementSections.includes('delivery')">
        <h3 class="section-title">一、本期发货明细（总数量 {{ fmt(statementData.totalWeight) }}）</h3>
        <el-table
          :data="statementDeliveryRows"
          border
          size="small"
          class="report-table"
          :row-class-name="({ row }: any) => (row.__summary ? 'report-summary-row' : '')"
        >
          <el-table-column label="日期" width="96" align="center">
            <template #default="{ row }">{{ row.__summary ? '合计' : row.deliveryDate }}</template>
          </el-table-column>
          <el-table-column prop="deliveryNo" label="发货单号" min-width="120" align="center" />
          <el-table-column prop="orderNo" label="订单号" min-width="120" align="center" />
          <el-table-column prop="productName" label="产品名称" min-width="110" />
          <el-table-column prop="spec" label="规格" min-width="90" />
          <el-table-column label="数量/重量" width="110" align="right">
            <template #default="{ row }">{{ row.__summary ? fmt(statementData.totalWeight) : `${row.quantity} ${row.unit || ''}` }}</template>
          </el-table-column>
          <el-table-column prop="unitPrice" label="单价(元)" width="85" align="right" />
          <el-table-column label="金额(元)" width="95" align="right">
            <template #default="{ row }">{{ fmt(row.__summary ? statementData.deliveryAmount : row.amount) }}</template>
          </el-table-column>
          <el-table-column label="已付(元)" width="95" align="right">
            <template #default="{ row }">{{ fmt(row.__summary ? statementData.totalPaidAmount : row.paidAmount) }}</template>
          </el-table-column>
          <el-table-column label="欠款(元)" width="95" align="right">
            <template #default="{ row }">{{ fmt(row.__summary ? statementData.totalUnpaidAmount : row.unpaidAmount) }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="90" />
        </el-table>
      </template>
      <template v-if="statementSections.includes('adjustment')">
        <h3 class="section-title">二、退货 / 折让明细</h3>
        <el-table :data="statementData.adjustmentLines || []" border size="small" class="report-table">
          <el-table-column prop="bizDate" label="日期" width="110" align="center" />
          <el-table-column prop="bizNo" label="单据号" min-width="150" align="center" />
          <el-table-column prop="type" label="类型" width="80" align="center" />
          <el-table-column prop="reason" label="原因 / 备注" min-width="160" />
          <el-table-column prop="amount" label="冲减金额(元)" width="120" align="right" />
        </el-table>
      </template>
      <template v-if="statementSections.includes('payment')">
        <h3 class="section-title">三、收款明细</h3>
        <el-table :data="statementData.paymentLines || []" border size="small" class="report-table">
          <el-table-column prop="receiptDate" label="收款日期" width="110" align="center" />
          <el-table-column prop="receiptNo" label="收款单号" min-width="150" align="center" />
          <el-table-column prop="receiptAmount" label="收款金额(元)" width="120" align="right" />
          <el-table-column prop="allocatedAmount" label="已核销(元)" width="120" align="right" />
          <el-table-column prop="remark" label="备注" min-width="140" />
        </el-table>
      </template>
      <div class="report-footer">
        <div class="signature-party">
          <div>供货方（盖章）：____________________</div>
          <div>经办人：________________　日期：____________</div>
        </div>
        <div class="signature-party">
          <div>客户方（盖章）：____________________</div>
          <div>确认人：________________　日期：____________</div>
        </div>
      </div>
    </el-card>

    <!-- 2. 出货单 -->
    <el-card v-if="reportType === 'delivery'" shadow="never" class="mb-12px">
      <template #header>出货单 · 选择发货单</template>
      <el-form label-width="100px" class="report-form">
        <el-row :gutter="12">
          <el-col :xs="24" :sm="16" :md="14">
            <el-form-item label="发货单" required>
              <el-select
                v-model="deliveryReq.deliveryId"
                filterable
                clearable
                placeholder="请选择发货单"
                class="!w-full"
                @change="onDeliveryChange"
              >
                <el-option
                  v-for="d in deliveryOptions"
                  :key="d.id"
                  :label="`${d.deliveryNo} · ${d.customerName || '-'} · ${formatTime(d.deliveryTime)}`"
                  :value="d.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="8" :md="10">
            <el-form-item label-width="0">
              <el-button type="primary" :loading="loading" @click="loadDeliveryNote">查询预览</el-button>
              <el-button type="success" :loading="generating" @click="downloadDeliveryNote">
                <Icon icon="ep:download" /> 生成 Word
              </el-button>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </el-card>

    <el-card v-if="reportType === 'delivery' && deliveryData" shadow="never" class="report-preview print-target" :class="{ 'is-landscape': printOrientation === 'landscape' }">
      <template #header>
        <div class="flex justify-between items-center">
          <span>出货单（预览）</span>
          <div class="flex items-center gap-2">
            <el-radio-group v-model="printOrientation" size="small">
              <el-radio-button value="portrait">纵向</el-radio-button>
              <el-radio-button value="landscape">横向</el-radio-button>
            </el-radio-group>
            <el-button size="small" @click="handlePrint">打印 / PDF</el-button>
          </div>
        </div>
      </template>
      <h2 class="report-title">出货单</h2>
      <p class="report-meta">
        出货单号：{{ deliveryData.deliveryNo }}　　出货日期：{{ formatTime(deliveryData.deliveryTime) }}
        　关联订单：{{ deliveryData.orderNo || '-' }}
      </p>
      <p class="report-meta">
        客户名称：{{ deliveryData.customerName }}　联系人：{{ deliveryData.contactName || '-' }}
        　电话：{{ deliveryData.contactMobile || '-' }}
      </p>
      <p class="report-meta">收货地址：{{ deliveryData.address || '-' }}</p>
      <p class="report-meta">
        司机姓名：________________　　司机电话：________________　　车牌号：________________
      </p>
      <el-table :data="deliveryData.lines || []" border size="small" class="report-table">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="productCode" label="产品编码" min-width="110" align="center" />
        <el-table-column prop="productName" label="产品名称" min-width="130" />
        <el-table-column prop="spec" label="规格" min-width="100" />
        <el-table-column prop="batchNo" label="批次" min-width="120" align="center" />
        <el-table-column label="数量" width="120" align="right">
          <template #default="{ row }">{{ fmtQty(row.packCount) }} {{ row.unitName || '' }}</template>
        </el-table-column>
        <el-table-column label="重量" width="110" align="right">
          <template #default="{ row }">{{ fmtQty(row.quantity) }} kg</template>
        </el-table-column>
      </el-table>
      <p class="report-total">
        合计数量：{{ fmtQty(deliveryData.totalQuantity) }}　合计重量：{{ fmtQty(deliveryData.totalWeight) }} kg
      </p>
      <p v-if="deliveryData.remark" class="report-meta">备注：{{ deliveryData.remark }}</p>
      <div class="report-footer">
        <div class="signature-party">
          <div>发货方（盖章）：____________________</div>
          <div>制单人：________________　发货日期：____________</div>
        </div>
        <div class="signature-party">
          <div>收货方签收（盖章）：____________________</div>
          <div>签收人：________________　签收日期：____________</div>
        </div>
      </div>
    </el-card>

    <!-- 3. 检验报告 -->
    <el-card v-if="reportType === 'inspection'" shadow="never" class="mb-12px">
      <template #header>检验报告 · 字段填充</template>
      <el-form label-width="120px">
        <el-row :gutter="12">
          <el-col v-for="field in fields" :key="field" :span="8">
            <el-form-item :label="FIELD_LABELS[field] || field">
              <el-input
                v-model="formData[field]"
                :placeholder="field === 'amount' ? '无金额权限时自动留空' : `请输入 ${FIELD_LABELS[field] || field}`"
                clearable
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="自有 Word 模板">
          <div class="flex items-center gap-12px flex-wrap">
            <el-upload
              ref="templateUploadRef"
              :auto-upload="false"
              :limit="1"
              accept=".docx"
              :on-change="onTemplateChange"
              :on-exceed="() => ElMessage.warning('仅支持上传一个 .docx 模板')"
            >
              <el-button size="small"><Icon icon="ep:upload" /> 选择 .docx 模板（可选）</el-button>
              <template #tip>
                <div class="text-12px text-#909399">
                  模板内使用 {{ placeholderHint }} 占位符；未上传时使用系统内置检验报告模板。金额字段按权限自动剥离。
                </div>
              </template>
            </el-upload>
          </div>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="generating" @click="handleGenerateInspection">
            <Icon icon="ep:download" /> 生成并下载 .docx
          </el-button>
          <el-button @click="showPreview">预览 / 打印</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card v-if="reportType === 'inspection' && previewVisible" shadow="never" class="report-preview print-target" :class="{ 'is-landscape': printOrientation === 'landscape' }">
      <template #header>
        <div class="flex justify-between items-center">
          <span>成品检验报告（预览）</span>
          <div class="flex items-center gap-2">
            <el-radio-group v-model="printOrientation" size="small">
              <el-radio-button value="portrait">纵向</el-radio-button>
              <el-radio-button value="landscape">横向</el-radio-button>
            </el-radio-group>
            <el-button size="small" @click="handlePrint">打印 / PDF</el-button>
          </div>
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

    <!-- 4. 报价单 -->
    <el-card v-if="reportType === 'quotation'" shadow="never" class="mb-12px">
      <template #header>报价单 · 基本信息</template>
      <el-form label-width="100px" class="report-form">
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12" :md="8">
            <el-form-item label="客户">
              <el-select
                v-model="quotation.customerId"
                filterable
                clearable
                placeholder="选择客户自动带出信息"
                class="!w-full"
                @change="onQuotationCustomerChange"
              >
                <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="客户名称"><el-input v-model="quotation.customerName" clearable /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="联系人"><el-input v-model="quotation.contactName" clearable /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="联系电话"><el-input v-model="quotation.contactMobile" clearable /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="报价单号"><el-input v-model="quotation.quotationNo" placeholder="留空自动生成" clearable /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="报价日期"><el-date-picker v-model="quotation.quotationDate" type="date" value-format="YYYY-MM-DD" class="!w-full" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="有效期至"><el-date-picker v-model="quotation.validUntil" type="date" value-format="YYYY-MM-DD" class="!w-full" /></el-form-item></el-col>
          <el-col :xs="24" :sm="12" :md="8"><el-form-item label="报价人"><el-input v-model="quotation.quoter" clearable /></el-form-item></el-col>
          <el-col :xs="24" :sm="24" :md="16"><el-form-item label="客户地址"><el-input v-model="quotation.address" clearable /></el-form-item></el-col>
        </el-row>
      </el-form>
    </el-card>

    <el-card v-if="reportType === 'quotation'" shadow="never" class="mb-12px">
      <template #header>
        <div class="flex justify-between items-center">
          <span>报价明细</span>
          <el-button size="small" type="primary" plain @click="addQuotationItem">
            <Icon icon="ep:plus" /> 添加一行
          </el-button>
        </div>
      </template>
      <el-table :data="quotation.items" border size="small" class="quotation-edit-table">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column label="产品" min-width="190">
          <template #default="{ row }">
            <el-select
              v-model="row.productId"
              filterable
              placeholder="选择产品"
              size="small"
              class="!w-full"
              @change="onQuotationProductChange(row)"
            >
              <el-option v-for="p in quotationProductOptions" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="规格" min-width="130">
          <template #default="{ row }">{{ row.spec || '-' }}</template>
        </el-table-column>
        <el-table-column label="单位" width="95">
          <template #default="{ row }">{{ row.unit || '-' }}</template>
        </el-table-column>
        <el-table-column label="数量" width="110">
          <template #default="{ row }">
            <el-input-number
              v-model="row.quantity"
              :min="0"
              :controls="false"
              size="small"
              class="!w-full"
              @change="syncQuotationQtyWeight(row, 'quantity')"
            />
          </template>
        </el-table-column>
        <el-table-column label="重量(kg)" width="120">
          <template #default="{ row }">
            <el-input-number
              v-model="row.weight"
              :min="0"
              :controls="false"
              size="small"
              class="!w-full"
              @change="syncQuotationQtyWeight(row, 'weight')"
            />
          </template>
        </el-table-column>
        <el-table-column label="单价(元/kg)" width="115">
          <template #default="{ row }">
            <el-input-number v-model="row.unitPrice" :min="0" :controls="false" size="small" class="!w-full" @change="calcQuotationAmount(row)" />
          </template>
        </el-table-column>
        <el-table-column label="金额(元)" width="115">
          <template #default="{ row }">
            <el-input-number v-model="row.amount" :min="0" :controls="false" size="small" class="!w-full" />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="110">
          <template #default="{ row }"><el-input v-model="row.remark" size="small" placeholder="备注" /></template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" :disabled="quotation.items.length <= 1" @click="quotation.items.splice($index, 1)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="flex justify-between items-center mt-12px">
        <el-form-item label="报价说明与条款" class="!mb-0 flex-1">
          <el-input v-model="quotation.terms" type="textarea" :rows="3" placeholder="留空使用默认条款" />
        </el-form-item>
        <div class="ml-16px text-right">
          <div class="text-13px text-#606266">报价总额：<b class="text-18px text-#f56c6c">¥ {{ fmt(quotationTotal) }} 元</b></div>
          <div class="mt-8px">
            <el-button @click="showQuotationPreview">预览 / 打印</el-button>
            <el-button type="primary" :loading="generating" @click="downloadQuotation">
              <Icon icon="ep:download" /> 生成 Word
            </el-button>
          </div>
        </div>
      </div>
    </el-card>

    <el-card v-if="reportType === 'quotation' && quotationPreview" shadow="never" class="report-preview print-target" :class="{ 'is-landscape': printOrientation === 'landscape' }">
      <template #header>
        <div class="flex justify-between items-center">
          <span>报价单（预览）</span>
          <div class="flex items-center gap-2">
            <el-radio-group v-model="printOrientation" size="small">
              <el-radio-button value="portrait">纵向</el-radio-button>
              <el-radio-button value="landscape">横向</el-radio-button>
            </el-radio-group>
            <el-button size="small" @click="handlePrint">打印 / PDF</el-button>
          </div>
        </div>
      </template>
      <h2 class="report-title">报价单</h2>
      <p class="report-meta">
        报价单号：{{ quotation.quotationNo || '生成时自动编号' }}　　报价日期：{{ quotation.quotationDate || today }}
        　有效期至：{{ quotation.validUntil || '-' }}　报价人：{{ quotation.quoter || '-' }}
      </p>
      <p class="report-meta">
        客户名称：{{ quotation.customerName || '-' }}　联系人：{{ quotation.contactName || '-' }}
        　电话：{{ quotation.contactMobile || '-' }}
      </p>
      <p class="report-meta">客户地址：{{ quotation.address || '-' }}</p>
      <el-table :data="quotation.items" border size="small" class="report-table">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="productName" label="产品名称" min-width="130" />
        <el-table-column prop="spec" label="规格" min-width="100" />
        <el-table-column prop="unit" label="单位" width="90" align="center" />
        <el-table-column label="数量" width="90" align="right">
          <template #default="{ row }">{{ fmtQty(row.quantity) }}</template>
        </el-table-column>
        <el-table-column label="重量(kg)" width="95" align="right">
          <template #default="{ row }">{{ fmtQty(row.weight) }}</template>
        </el-table-column>
        <el-table-column prop="unitPrice" label="单价(元/kg)" width="105" align="right" />
        <el-table-column prop="amount" label="金额(元)" width="105" align="right" />
        <el-table-column prop="remark" label="备注" min-width="90" />
      </el-table>
      <p class="report-total text-right">报价总金额（小写）：¥ {{ fmt(quotationTotal) }} 元</p>
      <p class="report-terms">报价说明与条款：{{ quotation.terms || '1. 本报价在有效期内有效，价格以实际发货规格与重量为准；2. 最终以双方确认的订单为准。' }}</p>
      <div class="report-footer">
        <div class="signature-party">
          <div>报价方（盖章）：____________________</div>
          <div>报价人：________________　日期：____________</div>
        </div>
        <div class="signature-party">
          <div>客户确认（盖章）：____________________</div>
          <div>经办人：________________　日期：____________</div>
        </div>
      </div>
    </el-card>
    </template>

    <template v-else>
      <el-card shadow="never" class="mb-12px">
        <template #header>
          <div class="flex justify-between items-center">
            <span>Word 报告生成记录</span>
            <span class="text-12px text-#909399">按生成时的数据结构快照预览或重新下载，不存 .docx 文件</span>
          </div>
        </template>
        <el-form :inline="true" class="report-form">
          <el-form-item label="报告类型">
            <el-select v-model="recordQuery.reportType" clearable placeholder="全部" class="!w-150px">
              <el-option label="客户对账表" value="STATEMENT" />
              <el-option label="出货单" value="DELIVERY" />
              <el-option label="检验报告" value="INSPECTION" />
              <el-option label="报价单" value="QUOTATION" />
            </el-select>
          </el-form-item>
          <el-form-item label="单号/客户">
            <el-input v-model="recordQuery.keyword" clearable placeholder="单号或客户名称" class="!w-220px" @keyup.enter="loadRecords" />
          </el-form-item>
          <el-form-item label="生成时间">
            <el-date-picker
              v-model="recordQuery.timeRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              class="!w-260px"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="recordLoading" @click="loadRecords">查询</el-button>
            <el-button @click="resetRecordQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </el-card>
      <el-card shadow="never">
        <el-table v-loading="recordLoading" :data="recordList" border size="small">
          <el-table-column prop="id" label="ID" width="80" align="center" />
          <el-table-column label="报告类型" width="125" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ reportTypeLabel(row.reportType) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="bizNo" label="业务单号" min-width="160" />
          <el-table-column prop="title" label="标题" min-width="160" />
          <el-table-column prop="customerName" label="客户" min-width="130" />
          <el-table-column prop="creator" label="生成人" width="110" align="center" />
          <el-table-column prop="createTime" label="生成时间" width="165" align="center" />
          <el-table-column label="操作" width="215" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="previewRecord(row)">预览</el-button>
              <el-button link type="success" @click="downloadRecord(row)">下载 Word</el-button>
              <el-button link type="danger" @click="deleteRecord(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="flex justify-end mt-12px">
          <el-pagination
            v-model:current-page="recordQuery.pageNo"
            v-model:page-size="recordQuery.pageSize"
            :total="recordTotal"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next"
            @size-change="loadRecords"
            @current-change="loadRecords"
          />
        </div>
      </el-card>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { ElMessage, ElMessageBox, type UploadFile, type UploadInstance } from 'element-plus'
import download from '@/utils/download'
import { CustomerApi } from '@/api/fruit/customer'
import { DeliveryOrderApi } from '@/api/fruit/delivery-order'
import {
  WordReportApi,
  type CustomerStatementData,
  type CustomerStatementReq,
  type DeliveryNoteData,
  type QuotationItem,
  type QuotationProductOption,
  type QuotationReq,
  type WordReportRecord,
  type WordReportRecordSubmitReq
} from '@/api/fruit/wordReport'

defineOptions({ name: 'FruitWordReport' })

type ReportType = 'statement' | 'delivery' | 'inspection' | 'quotation'
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const REPORT_TYPES: Array<{ value: ReportType; label: string; icon: string }> = [
  { value: 'statement', label: '客户对账表', icon: 'ep:document' },
  { value: 'delivery', label: '出货单', icon: 'ep:van' },
  { value: 'inspection', label: '检验报告', icon: 'ep:checked' },
  { value: 'quotation', label: '报价单', icon: 'ep:price-tag' }
]

const FIELD_LABELS: Record<string, string> = {
  reportNo: '报告编号', reportDate: '检验日期', companyName: '企业名称',
  productName: '产品名称', productSku: '产品编码', batchNo: '生产批次',
  productionDate: '生产日期', expiryDate: '保质期至', sampleWeight: '抽样重量(kg)',
  inspectionResult: '检验结论', inspector: '检验员', reviewer: '审核人',
  remark: '备注', amount: '金额(内部)', unitPrice: '单价', totalAmount: '总金额'
}

const today = new Date().toLocaleDateString('sv-SE')
const placeholderHint = '{{field}}'
const reportType = ref<ReportType>('statement')
const generating = ref(false)
const loading = ref(false)

const saveDocx = (res: any, filename: string) => {
  const blob = res instanceof Blob ? res : res?.data
  download.file(blob, filename, DOCX_MIME)
}

// 产品单位换算（与后端 UnitConvertUtil 口径一致）
const UNIT_FACTOR_MAP: Record<string, number> = {
  kg: 1, jin: 0.5, ton: 1000, box_12_5: 12.5, box_10: 10, bag_20: 20
}
const COUNT_UNITS = ['piece', 'basket']
const UNIT_LABEL_MAP: Record<string, string> = {
  kg: 'kg', jin: '斤', ton: '吨', box_12_5: '箱(12.5kg)', box_10: '箱(10kg)',
  bag_20: '袋(20kg)', piece: '件', basket: '筐'
}
const unitLabelOf = (unit?: string) => (unit ? UNIT_LABEL_MAP[unit] || unit : '-')

// ========== 客户 / 发货单下拉 ==========
const customerOptions = ref<Array<{ id: number; name?: string; contactName?: string; contactMobile?: string; address?: string }>>([])
const deliveryOptions = ref<any[]>([])

async function loadOptions() {
  try {
    customerOptions.value = (await CustomerApi.getCustomerSimpleList()) || []
  } catch {
    customerOptions.value = []
  }
  try {
    const page = await DeliveryOrderApi.getDeliveryOrderPage({ pageNo: 1, pageSize: 200, status: 'CONFIRMED' })
    deliveryOptions.value = page?.list || []
  } catch {
    deliveryOptions.value = []
  }
  loadProductOptions()
}

// 报价单产品下拉（成品，后端按 word-report 权限返回规格/单位，避免额外开放产品权限）
const quotationProductOptions = ref<QuotationProductOption[]>([])
async function loadProductOptions() {
  try {
    quotationProductOptions.value = (await WordReportApi.getQuotationProductOptions()) || []
  } catch {
    quotationProductOptions.value = []
  }
}

// ========== 1. 客户对账表 ==========
const statementRange = ref<string[]>([])
const statementSections = ref<string[]>(['delivery', 'adjustment', 'payment'])
const statementSummaryItems = ref<string[]>(['opening', 'delivery', 'adjustment', 'paid', 'closing'])
const statementReq = reactive<CustomerStatementReq>({ customerId: undefined as any, startDate: '', endDate: '' })
const statementData = ref<CustomerStatementData | null>(null)
const adjTotal = computed(() =>
  (Number(statementData.value?.returnAmount || 0) + Number(statementData.value?.discountAmount || 0)).toFixed(2)
)
const statementDeliveryRows = computed(() => {
  const lines = statementData.value?.deliveryLines || []
  return lines.length ? [...lines, { __summary: true }] : []
})

function syncStatementReq() {
  statementReq.startDate = statementRange.value?.[0] || ''
  statementReq.endDate = statementRange.value?.[1] || ''
}

function validateStatement(): boolean {
  syncStatementReq()
  if (!statementReq.customerId || !statementReq.startDate || !statementReq.endDate) {
    ElMessage.warning('请选择客户和对账期间')
    return false
  }
  return true
}

async function loadStatement() {
  if (!validateStatement()) return
  loading.value = true
  try {
    statementData.value = await WordReportApi.getCustomerStatementData({ ...statementReq })
  } finally {
    loading.value = false
  }
}

async function downloadStatement() {
  if (!validateStatement()) return
  generating.value = true
  try {
    const res = await WordReportApi.generateCustomerStatement({
      ...statementReq,
      sections: [...statementSections.value],
      summaryItems: [...statementSummaryItems.value]
    })
    saveDocx(res, `客户对账表_${statementReq.startDate}-${statementReq.endDate}.docx`)
    ElMessage.success('客户对账表已生成并下载')
  } finally {
    generating.value = false
  }
}

// ========== 2. 出货单 ==========
const deliveryReq = reactive({
  deliveryId: undefined as any
})
const deliveryData = ref<DeliveryNoteData | null>(null)

function onDeliveryChange() {
  deliveryData.value = null
}

async function loadDeliveryNote() {
  if (!deliveryReq.deliveryId) {
    ElMessage.warning('请选择发货单')
    return
  }
  loading.value = true
  try {
    deliveryData.value = await WordReportApi.getDeliveryNoteData({ deliveryId: deliveryReq.deliveryId })
  } finally {
    loading.value = false
  }
}

async function downloadDeliveryNote() {
  if (!deliveryReq.deliveryId) {
    ElMessage.warning('请选择发货单')
    return
  }
  generating.value = true
  try {
    const res = await WordReportApi.generateDeliveryNote({ deliveryId: deliveryReq.deliveryId })
    saveDocx(res, `出货单_${deliveryData.value?.deliveryNo || deliveryReq.deliveryId}.docx`)
    ElMessage.success('出货单已生成并下载')
  } finally {
    generating.value = false
  }
}

// ========== 3. 检验报告 ==========
const fields = ref<string[]>([])
const formData = reactive<Record<string, string>>({})
const previewVisible = ref(false)
const templateUploadRef = ref<UploadInstance>()
const templateFile = ref<File | null>(null)

const previewRows = computed(() =>
  fields.value.map((f) => ({ label: FIELD_LABELS[f] || f, value: formData[f] || '-' }))
)

async function loadFields() {
  fields.value = (await WordReportApi.getTemplateFields()) || []
  fields.value.forEach((f) => {
    if (formData[f] === undefined) formData[f] = ''
  })
}

function onTemplateChange(file: UploadFile) {
  templateFile.value = file.raw || null
  if (file.name && !file.name.toLowerCase().endsWith('.docx')) {
    templateFile.value = null
    ElMessage.warning('检验报告模板仅支持 .docx 格式')
  }
}

async function handleGenerateInspection() {
  generating.value = true
  try {
    const payload: Record<string, any> = {}
    Object.entries(formData).forEach(([k, v]) => {
      if (v !== '' && v !== undefined && v !== null) payload[k] = v
    })
    const res = templateFile.value
      ? await WordReportApi.generateInspectionReportWithTemplate(templateFile.value, payload)
      : await WordReportApi.generateReport(payload)
    saveDocx(res, '成品检验报告.docx')
    ElMessage.success('检验报告已生成并下载')
  } finally {
    generating.value = false
  }
}

function showPreview() {
  previewVisible.value = true
}

// ========== 4. 报价单 ==========
const createQuotationItem = (): QuotationItem => ({
  productId: undefined, productName: '', spec: '', unit: '', unitCode: 'kg',
  quantity: undefined, weight: undefined, unitPrice: undefined, amount: undefined, remark: ''
})
const quotation = reactive<QuotationReq>({
  quotationNo: '', quotationDate: today, validUntil: '', customerId: undefined,
  customerName: '', contactName: '', contactMobile: '', address: '', quoter: '',
  items: [createQuotationItem()], terms: ''
})
const quotationPreview = ref(false)
const quotationTotal = computed(() =>
  quotation.items.reduce((sum, item) => sum + Number(item.amount || 0), 0)
)

function addQuotationItem() {
  quotation.items.push(createQuotationItem())
}
function onQuotationProductChange(row: QuotationItem) {
  const product = quotationProductOptions.value.find((p) => p.id === row.productId)
  if (!product) return
  row.productName = product.name || ''
  row.spec = product.spec || ''
  row.unitCode = product.unit || 'kg'
  row.unit = unitLabelOf(product.unit)
  row.quantity = undefined
  row.weight = undefined
  row.amount = undefined
}
function syncQuotationQtyWeight(row: QuotationItem, changed: 'quantity' | 'weight') {
  const unitCode = row.unitCode || 'kg'
  const factor = UNIT_FACTOR_MAP[unitCode]
  const convertible = factor != null && !COUNT_UNITS.includes(unitCode)
  if (changed === 'quantity') {
    if (convertible && row.quantity !== undefined && row.quantity !== null && row.quantity !== '') {
      row.weight = Number((Number(row.quantity) * factor).toFixed(3))
    } else if (COUNT_UNITS.includes(unitCode)) {
      row.weight = row.quantity
    }
  } else if (changed === 'weight') {
    if (convertible && row.weight !== undefined && row.weight !== null && row.weight !== '') {
      row.quantity = Number((Number(row.weight) / factor).toFixed(3))
    } else if (COUNT_UNITS.includes(unitCode)) {
      row.quantity = row.weight
    }
  }
  calcQuotationAmount(row)
}
function calcQuotationAmount(row: QuotationItem) {
  if (
    row.weight !== undefined && row.weight !== null && row.weight !== '' &&
    row.unitPrice !== undefined && row.unitPrice !== null && row.unitPrice !== ''
  ) {
    row.amount = Number((Number(row.weight) * Number(row.unitPrice)).toFixed(2))
  } else {
    row.amount = undefined
  }
}
function onQuotationCustomerChange(id?: number) {
  const customer = customerOptions.value.find((c) => c.id === id)
  if (customer) {
    quotation.customerName = customer.name || ''
    quotation.contactName = customer.contactName || ''
    quotation.contactMobile = customer.contactMobile || ''
    quotation.address = customer.address || ''
  }
}
function showQuotationPreview() {
  quotationPreview.value = true
}
async function downloadQuotation() {
  if (!quotation.items.some((i) => i.productName)) {
    ElMessage.warning('请至少选择一行报价产品')
    return
  }
  generating.value = true
  try {
    const payload: QuotationReq = {
      ...quotation,
      items: quotation.items.map((i) => ({
        productName: i.productName,
        spec: i.spec,
        unit: i.unit,
        quantity: i.quantity,
        weight: i.weight,
        unitPrice: i.unitPrice,
        amount: i.amount,
        remark: i.remark
      }))
    }
    const res = await WordReportApi.generateQuotation(payload)
    saveDocx(res, `报价单_${quotation.quotationDate || today}.docx`)
    ElMessage.success('报价单已生成并下载')
  } finally {
    generating.value = false
  }
}

// ========== 通用 ==========
function fmt(value?: string | number) {
  const n = Number(value || 0)
  return Number.isFinite(n) ? n.toFixed(2) : '0.00'
}
function fmtQty(value?: string | number | null) {
  if (value === undefined || value === null || value === '') return '-'
  const n = Number(value)
  return Number.isFinite(n) ? String(Number(n.toFixed(3))) : String(value)
}
function formatTime(value?: string | number) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'number') {
    return new Date(value).toLocaleString('sv-SE').slice(0, 16)
  }
  return value.replace('T', ' ').slice(0, 16)
}
/** 将 Element Plus 表格转为单张原生表格：避免 overflow 裁切、行跨页被切、表头不重复 */
function normalizePrintTables(root: HTMLElement) {
  root.querySelectorAll('.el-table').forEach((elTable) => {
    const headerTable = elTable.querySelector('.el-table__header') as HTMLTableElement | null
    const bodyTable = elTable.querySelector('.el-table__body') as HTMLTableElement | null
    if (!headerTable || !bodyTable) return
    const headerRow = headerTable.querySelector('thead tr') as HTMLTableRowElement | null
    if (!headerRow) return
    const headerCells = Array.from(headerRow.children) as HTMLTableCellElement[]
    const keepIndexes = headerCells
      .map((cell, index) => (cell.classList.contains('gutter') ? -1 : index))
      .filter((index) => index >= 0)
    const sourceCols = Array.from(headerTable.querySelectorAll('colgroup col')) as HTMLColElement[]
    const sourceWidths = keepIndexes.map((index) => Number(sourceCols[index]?.getAttribute('width') || 0))
    const totalWidth = sourceWidths.reduce((sum, w) => sum + w, 0) || 1

    const table = document.createElement('table')
    table.className = 'report-print-table'
    const colgroup = document.createElement('colgroup')
    sourceWidths.forEach((w) => {
      const col = document.createElement('col')
      col.style.width = `${((w || 1) / totalWidth * 100).toFixed(2)}%`
      colgroup.appendChild(col)
    })
    table.appendChild(colgroup)

    const cleanCell = (cell: HTMLTableCellElement) => {
      const align = ['is-center', 'is-right', 'is-left'].find((cls) => cell.classList.contains(cls))
      cell.className = `report-print-cell${align ? ' ' + align : ''}`
      cell.removeAttribute('style')
      const inner = cell.querySelector('.cell') as HTMLElement | null
      if (inner) inner.removeAttribute('style')
    }

    const thead = headerTable.querySelector('thead') as HTMLTableSectionElement | null
    if (thead) {
      const cloned = thead.cloneNode(true) as HTMLTableSectionElement
      cloned.querySelectorAll('tr').forEach((tr) => {
        Array.from(tr.children).forEach((cell, index) => {
          if (!keepIndexes.includes(index)) {
            cell.remove()
          } else {
            cleanCell(cell as HTMLTableCellElement)
          }
        })
      })
      table.appendChild(cloned)
    }
    const tbody = bodyTable.querySelector('tbody') as HTMLTableSectionElement | null
    if (tbody) {
      const cloned = tbody.cloneNode(true) as HTMLTableSectionElement
      cloned.querySelectorAll('tr').forEach((tr) => {
        tr.classList.remove('hover-row', 'current-row')
        Array.from(tr.children).forEach((cell, index) => {
          if (!keepIndexes.includes(index)) {
            cell.remove()
          } else {
            cleanCell(cell as HTMLTableCellElement)
          }
        })
      })
      table.appendChild(cloned)
    }
    elTable.replaceWith(table)
  })
}

// 打印方向：切换纵向/横向后，预览宽度与 @page 纸张方向同步变化
const printOrientation = ref<'portrait' | 'landscape'>('portrait')
const printPageRule = computed(() =>
  printOrientation.value === 'landscape' ? 'size: A4 landscape; margin: 12mm;' : 'size: A4 portrait; margin: 12mm;'
)
let orientationStyleEl: HTMLStyleElement | null = null
function syncOrientationPageStyle() {
  if (!orientationStyleEl) {
    orientationStyleEl = document.createElement('style')
    orientationStyleEl.id = 'word-report-orientation-page'
    document.head.appendChild(orientationStyleEl)
  }
  orientationStyleEl.textContent = `@media print { @page { ${printPageRule.value} } }`
}
watch(printOrientation, syncOrientationPageStyle)

/** 打印 / PDF 提交：按业务键幂等落一条数据快照，同一单据只记一次 */
async function submitCurrentRecordOnce(): Promise<boolean> {
  let payload: WordReportRecordSubmitReq
  if (reportType.value === 'statement' && statementData.value) {
    const d = statementData.value
    const bizNo = `${d.customerName || statementReq.customerId}_${statementReq.startDate}~${statementReq.endDate}`
    payload = {
      reportType: 'STATEMENT', bizNo, title: '客户对账表',
      customerId: statementReq.customerId, customerName: d.customerName,
      paramsJson: JSON.stringify({ ...statementReq, sections: statementSections.value, summaryItems: statementSummaryItems.value }),
      dataJson: JSON.stringify(d)
    }
  } else if (reportType.value === 'delivery' && deliveryData.value) {
    const d = deliveryData.value
    payload = {
      reportType: 'DELIVERY', bizNo: d.deliveryNo || String(deliveryReq.deliveryId), title: '出货单',
      customerName: d.customerName,
      paramsJson: JSON.stringify(deliveryReq), dataJson: JSON.stringify(d)
    }
  } else if (reportType.value === 'quotation') {
    payload = {
      reportType: 'QUOTATION', bizNo: quotation.quotationNo || `QUOTATION_${quotation.quotationDate || today}`,
      title: '报价单', customerId: quotation.customerId, customerName: quotation.customerName,
      paramsJson: JSON.stringify(quotation), dataJson: JSON.stringify(quotation)
    }
  } else if (reportType.value === 'inspection') {
    payload = {
      reportType: 'INSPECTION', bizNo: formData.reportNo || `INSPECTION_${formData.reportDate || today}`,
      title: '成品检验报告', customerName: formData.companyName,
      paramsJson: JSON.stringify(formData), dataJson: JSON.stringify(formData)
    }
  } else {
    throw new Error('无可提交的报告数据')
  }
  return await WordReportApi.submitRecord(payload)
}

/** 渲染打印内容到已打开的打印窗口并调起打印 / 另存 PDF */
function renderPrintWindow(printWin: Window, target: HTMLElement) {
  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .filter((node) => node.id !== 'word-report-orientation-page')
    .map((node) => node.outerHTML)
    .join('\n')
  const content = target.cloneNode(true) as HTMLElement
  content.querySelectorAll('.el-card__header').forEach((header) => header.remove())
  normalizePrintTables(content)
  printWin.document.open()
  printWin.document.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<base href="${window.location.origin}/" />
<title>打印报告</title>
${styles}
<style>
  html, body { margin: 0; padding: 0; background: #fff; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .report-preview { max-width: none !important; margin: 0 !important; border: none !important; box-shadow: none !important; }
  .report-preview .el-card__body { padding: 0 !important; }
  .report-title, .section-title, .report-meta, .report-total { color: var(--el-text-color-primary); }
  .report-meta { font-size: 14px; line-height: 1.7; margin: 6px 0; }
  .report-terms { font-size: 12px; color: var(--el-text-color-regular); line-height: 1.6; margin: 8px 0; }
  .report-footer {
    display: grid; grid-template-columns: 1fr 1fr; gap: 48px;
    font-size: 14px; color: var(--el-text-color-primary); line-height: 2.2;
    margin-top: 64px; padding-top: 16px; border-top: 1px solid var(--el-border-color-lighter);
  }
  .signature-party > div { margin-bottom: 16px; }
  .report-title, .section-title, .report-meta, .report-total { break-after: avoid; page-break-after: avoid; }
  .report-print-table { width: 100% !important; border-collapse: collapse; table-layout: fixed; font-size: 11px; color: #303133; }
  .report-print-table thead { display: table-header-group; }
  .report-print-table tfoot { display: table-footer-group; }
  .report-print-table tr { break-inside: avoid; page-break-inside: avoid; }
  .report-print-table th, .report-print-table td { border: 1px solid #dcdfe6; padding: 4px 6px; vertical-align: middle; word-break: break-word; overflow-wrap: anywhere; background: #fff; }
  .report-print-table th { font-weight: 600; background: #f5f7fa !important; text-align: left; }
  .report-print-table .cell { padding: 0; overflow: visible; line-height: 1.4; text-align: inherit; white-space: normal; }
  .report-print-table .is-center { text-align: center; }
  .report-print-table .is-right { text-align: right; }
  .report-print-table .is-left { text-align: left; }
  .report-print-table .report-summary-row td { font-weight: 600; background: #f5f7fa !important; }
  .report-footer { break-inside: avoid; page-break-inside: avoid; }
  @page { ${printPageRule.value} }
</style>
</head>
<body>${content.outerHTML}</body>
</html>`)
  printWin.document.close()
  printWin.focus()
  printWin.onafterprint = () => printWin.close()
  setTimeout(() => printWin.print(), 300)
}

/** 严格串行：先确认提交 → 再打开打印/PDF 窗口；历史快照预览直接打印 */
function handlePrint() {
  const target = document.querySelector('.report-preview') as HTMLElement | null
  if (!target) {
    window.print()
    return
  }
  if (previewRecordInfo.value) {
    const printWin = window.open('', '_blank', 'width=1024,height=900')
    if (!printWin) {
      ElMessage.warning('请允许浏览器弹出打印窗口')
      return
    }
    renderPrintWindow(printWin, target)
    return
  }
  ElMessageBox.confirm(
    '确认生成正式单据并打印 / 另存为 PDF 吗？\n确认后将保留一份数据快照记录，同一单据只记录一次。',
    '提交确认',
    { type: 'info', confirmButtonText: '确认生成', cancelButtonText: '取消' }
  ).then(() => {
    // 确认按钮点击的同步用户手势内打开窗口，避免被浏览器拦截
    const printWin = window.open('', '_blank', 'width=1024,height=900')
    if (!printWin) {
      ElMessage.warning('请允许浏览器弹出打印窗口')
      return
    }
    submitCurrentRecordOnce().then((created) => {
      if (!created) {
        ElMessage.info('该单据已有生成记录，本次沿用首次快照，不再重复记录')
      }
      renderPrintWindow(printWin, target)
    }).catch((e: any) => {
      ElMessage.error(e?.message || '提交记录失败，已取消打印')
      printWin.close()
    })
  }).catch(() => {})
}

// ========== 生成记录（数据结构快照，可预览 / 重新下载 / 删除） ==========
const pageMode = ref<'create' | 'records'>('create')
const previewRecordInfo = ref('')
const recordLoading = ref(false)
const recordList = ref<WordReportRecord[]>([])
const recordTotal = ref(0)
const recordQuery = reactive({
  pageNo: 1,
  pageSize: 10,
  reportType: '',
  keyword: '',
  timeRange: [] as string[]
})

const RECORD_TYPE_LABELS: Record<string, string> = {
  STATEMENT: '客户对账表',
  DELIVERY: '出货单',
  INSPECTION: '检验报告',
  QUOTATION: '报价单'
}
const reportTypeLabel = (type: string) => RECORD_TYPE_LABELS[type] || type

async function loadRecords() {
  recordLoading.value = true
  try {
    const res = await WordReportApi.getRecordPage({
      pageNo: recordQuery.pageNo,
      pageSize: recordQuery.pageSize,
      reportType: recordQuery.reportType || undefined,
      keyword: recordQuery.keyword || undefined,
      createTimeStart: recordQuery.timeRange?.[0] ? `${recordQuery.timeRange[0]} 00:00:00` : undefined,
      createTimeEnd: recordQuery.timeRange?.[1] ? `${recordQuery.timeRange[1]} 23:59:59` : undefined
    })
    recordList.value = res?.list || []
    recordTotal.value = res?.total || 0
  } finally {
    recordLoading.value = false
  }
}

function resetRecordQuery() {
  recordQuery.reportType = ''
  recordQuery.keyword = ''
  recordQuery.timeRange = []
  recordQuery.pageNo = 1
  loadRecords()
}

function backToRecordList() {
  previewRecordInfo.value = ''
  pageMode.value = 'records'
  loadRecords()
}

const parseJson = (json?: string): any => {
  if (!json) return null
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

async function previewRecord(row: WordReportRecord) {
  const detail = await WordReportApi.getRecord(row.id)
  const data = parseJson(detail.dataJson)
  const params = parseJson(detail.paramsJson)
  if (!data) {
    ElMessage.warning('该记录缺少数据快照')
    return
  }
  if (detail.reportType === 'STATEMENT') {
    statementData.value = data as CustomerStatementData
    if (Array.isArray(params?.sections)) statementSections.value = params.sections
    if (Array.isArray(params?.summaryItems)) statementSummaryItems.value = params.summaryItems
    reportType.value = 'statement'
  } else if (detail.reportType === 'DELIVERY') {
    deliveryData.value = data as DeliveryNoteData
    reportType.value = 'delivery'
  } else if (detail.reportType === 'QUOTATION') {
    Object.assign(quotation, data as QuotationReq)
    quotationPreview.value = true
    reportType.value = 'quotation'
  } else if (detail.reportType === 'INSPECTION') {
    Object.keys(formData).forEach((key) => delete formData[key])
    Object.assign(formData, data)
    previewVisible.value = true
    reportType.value = 'inspection'
  } else {
    ElMessage.warning('未知报告类型')
    return
  }
  previewRecordInfo.value = `${row.title || reportTypeLabel(row.reportType)} · ${row.bizNo || ''} · ${formatTime(row.createTime)}`
  pageMode.value = 'create'
}

async function downloadRecord(row: WordReportRecord) {
  const res = await WordReportApi.downloadFromRecord(row.id)
  const name = `${row.title || 'Word报告'}${row.bizNo ? '_' + row.bizNo : ''}.docx`
  saveDocx(res, name)
  ElMessage.success('已按数据快照重新生成并下载')
}

async function deleteRecord(row: WordReportRecord) {
  try {
    await ElMessageBox.confirm(`确认删除该生成记录（ID: ${row.id}）吗？删除后不可恢复。`, '提示', {
      type: 'warning'
    })
    await WordReportApi.deleteRecord(row.id)
    ElMessage.success('已删除')
    await loadRecords()
  } catch (e: any) {
    if (e !== 'cancel' && e?.message !== 'cancel') ElMessage.error('删除失败')
  }
}

watch(pageMode, (mode) => {
  if (mode === 'records') loadRecords()
})

onMounted(() => {
  loadOptions()
  loadFields()
  syncOrientationPageStyle()
})
onUnmounted(() => {
  orientationStyleEl?.remove()
  orientationStyleEl = null
})
</script>

<style scoped>
.word-report-page { padding: 12px; }
.report-type-group :deep(.el-radio-button__inner) { padding: 10px 18px; }
.report-form :deep(.el-form-item) { margin-bottom: 12px; }
.report-preview { max-width: 960px; margin: 0 auto; }
.report-preview.is-landscape { max-width: 1180px; }
.report-title { text-align: center; font-size: 20px; font-weight: 600; margin: 8px 0 12px; color: var(--el-text-color-primary); }
.report-meta { font-size: 14px; color: var(--el-text-color-primary); line-height: 1.7; margin: 6px 0; }
.report-terms { font-size: 12px; color: var(--el-text-color-regular); line-height: 1.6; margin: 8px 0; }
.section-title { font-size: 14px; font-weight: 600; margin: 14px 0 6px; color: var(--el-text-color-primary); }
.report-table { margin-bottom: 12px; }
.report-table :deep(.report-summary-row) { font-weight: 600; background: var(--el-fill-color-light); }
.report-total { font-size: 14px; font-weight: 600; margin: 8px 0; color: var(--el-text-color-primary); }
.report-footer {
  display: grid; grid-template-columns: 1fr 1fr; gap: 48px;
  font-size: 14px; color: var(--el-text-color-primary); line-height: 2.2;
  margin-top: 64px; padding-top: 16px; border-top: 1px solid var(--el-border-color-lighter);
  break-inside: avoid; page-break-inside: avoid;
}
.signature-party > div { margin-bottom: 16px; }
.summary-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
.summary-item {
  flex: 1 1 130px; padding: 10px 12px; border: 1px solid var(--el-border-color-lighter); border-radius: 4px;
  background: var(--el-fill-color-lighter); display: flex; flex-direction: column; gap: 4px;
  font-size: 12px; color: var(--el-text-color-regular);
}
.summary-item b { font-size: 16px; color: var(--el-text-color-primary); }
.summary-item.highlight { background: var(--el-color-danger-light-9); border-color: var(--el-color-danger-light-7); }
.summary-item.highlight b { color: var(--el-color-danger); }
@media print {
  .word-report-page > .el-card:not(.report-preview) { display: none !important; }
  .report-preview { border: none; box-shadow: none; max-width: none; }
  .report-preview :deep(.el-card__header) { display: none !important; }
  .report-preview :deep(.el-table),
  .report-preview :deep(.el-table__inner-wrapper),
  .report-preview :deep(.el-table__header-wrapper),
  .report-preview :deep(.el-table__body-wrapper),
  .report-preview :deep(.el-scrollbar__wrap) { overflow: visible !important; height: auto !important; }
  .report-preview :deep(.el-table__header),
  .report-preview :deep(.el-table__body) { border-collapse: collapse; }
  .report-preview :deep(.el-table thead) { display: table-header-group; }
  .report-preview :deep(.el-table tr),
  .report-preview :deep(.report-footer) { break-inside: avoid; page-break-inside: avoid; }
  .report-preview :deep(.report-title),
  .report-preview :deep(.section-title),
  .report-preview :deep(.report-meta),
  .report-preview :deep(.report-total) { break-after: avoid; page-break-after: avoid; }
}
</style>
